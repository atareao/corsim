use std::time::Duration;

use futures::StreamExt as _;
use protocol::{ClientCommand, ServerEvent};
use serde_json::Value;

fn parse_sse_event(chunk: &str) -> Option<(String, Value)> {
    let mut event_name = None;
    let mut data = None;
    for line in chunk.lines() {
        if let Some(rest) = line.strip_prefix("event: ") {
            event_name = Some(rest.trim().to_string());
        } else if let Some(rest) = line.strip_prefix("data: ") {
            data = Some(rest.trim().to_string());
        }
    }
    let name = event_name?;
    let payload = serde_json::from_str::<Value>(&data?).ok()?;
    Some((name, payload))
}

async fn next_event<S>(stream: &mut S, wanted: &str) -> (String, Value)
where
    S: futures::Stream<Item = Result<bytes::Bytes, reqwest::Error>> + Unpin,
{
    let mut buf = String::new();
    loop {
        let item = tokio::time::timeout(Duration::from_secs(5), stream.next())
            .await
            .expect("timeout waiting for sse chunk")
            .expect("stream ended")
            .expect("chunk");
        buf.push_str(&String::from_utf8_lossy(&item));
        while let Some(pos) = buf.find("\n\n") {
            let block: String = buf.drain(..pos + 2).collect();
            if let Some((name, value)) = parse_sse_event(&block) {
                if name == wanted {
                    return (name, value);
                }
            }
        }
    }
}

async fn next_state_with_energy<S>(stream: &mut S, joules: u16) -> Value
where
    S: futures::Stream<Item = Result<bytes::Bytes, reqwest::Error>> + Unpin,
{
    loop {
        let (_name, value) = next_event(stream, "state").await;
        let energy = value["state"]["energy"]["joules"].as_u64().unwrap_or(0) as u16;
        if energy == joules {
            return value;
        }
    }
}

#[tokio::test]
async fn instructor_sends_set_energy_and_sees_state_update() {
    let pool = store::connect_memory().await.expect("pool");
    store::run_migrations(&pool).await.expect("migrations");
    let state = server::AppState::new(pool);
    let app = server::app(state.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base = format!("http://{addr}");
    let server_task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });

    let cfg = firmware::config::Config {
        base_url: base.clone(),
        role: firmware::config::FirmwareRole::Instructor,
        session_id: None,
        initial_command: None,
    };
    let mut client = firmware::FirmwareClient::new(cfg).unwrap();
    let session_id = client.ensure_session().await.unwrap();
    assert!(!session_id.is_empty());

    let mut stream = client.open_stream().await.unwrap();

    client
        .send_command(ClientCommand::SetEnergy { joules: 200 })
        .await
        .unwrap();

    let state_val = next_state_with_energy(&mut stream, 200).await;
    assert_eq!(state_val["state"]["energy"]["joules"], 200);

    server_task.abort();
}

#[tokio::test]
async fn monitor_cannot_send_set_rhythm_locally_and_server_rejects_forced() {
    let pool = store::connect_memory().await.expect("pool");
    store::run_migrations(&pool).await.expect("migrations");
    let state = server::AppState::new(pool);
    let app = server::app(state.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base = format!("http://{addr}");
    let server_task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });

    let cfg = firmware::config::Config {
        base_url: base.clone(),
        role: firmware::config::FirmwareRole::Monitor,
        session_id: None,
        initial_command: None,
    };
    let mut client = firmware::FirmwareClient::new(cfg).unwrap();
    let _session_id = client.ensure_session().await.unwrap();
    let _stream = client.open_stream().await.unwrap();

    // Local gate denies
    let err = client
        .send_command(ClientCommand::SetRhythm {
            rhythm: protocol::Rhythm::Fv,
        })
        .await;
    assert!(err.is_err(), "monitor must be denied locally");

    // Forced send -> server responds with error event
    let server_event = client
        .send_command_forced(ClientCommand::SetRhythm {
            rhythm: protocol::Rhythm::Fv,
        })
        .await
        .unwrap();
    match server_event {
        ServerEvent::Error { message } => {
            assert!(
                message.contains("instructor"),
                "unexpected message: {message}"
            );
        }
        other => panic!("expected server Error event, got {other:?}"),
    }

    server_task.abort();
}

#[tokio::test]
async fn auto_creates_session_when_not_configured() {
    let pool = store::connect_memory().await.expect("pool");
    store::run_migrations(&pool).await.expect("migrations");
    let state = server::AppState::new(pool);
    let app = server::app(state.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base = format!("http://{addr}");
    let server_task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });

    let cfg = firmware::config::Config {
        base_url: base.clone(),
        role: firmware::config::FirmwareRole::Monitor,
        session_id: None,
        initial_command: None,
    };
    let mut client = firmware::FirmwareClient::new(cfg).unwrap();
    assert!(client.session_id().is_none());
    let id = client.ensure_session().await.unwrap();
    assert!(!id.is_empty());
    assert_eq!(client.session_id().as_deref(), Some(id.as_str()));

    server_task.abort();
}

#[tokio::test]
async fn reconnects_after_server_restart_and_keeps_receiving() {
    async fn serve_once(
        listener: tokio::net::TcpListener,
        app: axum::Router,
    ) -> tokio::task::JoinHandle<()> {
        tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        })
    }

    fn bind_reuseaddr(port: u16) -> tokio::net::TcpListener {
        let sock = tokio::net::TcpSocket::new_v4().expect("tcp socket");
        sock.set_reuseaddr(true).expect("set_reuseaddr");
        sock.bind(std::net::SocketAddr::from(([127, 0, 0, 1], port)))
            .expect("bind reuse");
        sock.listen(1024).expect("listen")
    }

    // Shared file-backed DB so the session survives the simulated server restart.
    let db_path = std::env::temp_dir().join(format!(
        "corsim-fw-reconnect-test-{}.db",
        std::process::id()
    ));
    let _ = std::fs::remove_file(&db_path);
    let _ = std::fs::remove_file(format!("{}-wal", db_path.to_string_lossy()));
    let _ = std::fs::remove_file(format!("{}-shm", db_path.to_string_lossy()));

    // First server instance (owns DB schema + session).
    let pool1 = store::connect_file(&db_path).await.expect("pool1");
    store::run_migrations(&pool1).await.expect("migrations1");
    let state1 = server::AppState::new(pool1.clone());
    let app1 = server::app(state1.clone());
    let listener1 = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener1.local_addr().unwrap().port();
    let base = format!("http://127.0.0.1:{port}");
    let srv1 = serve_once(listener1, app1).await;

    // Create the session on server1 so the ID is valid in the shared DB.
    let http = reqwest::Client::new();
    let resp = tokio::time::timeout(
        Duration::from_secs(10),
        http.post(format!("{base}/api/sessions")).send(),
    )
    .await
    .expect("timeout creating session")
    .expect("create session resp");
    assert!(
        resp.status().is_success(),
        "create session status {}",
        resp.status()
    );
    let body: serde_json::Value = tokio::time::timeout(Duration::from_secs(10), resp.json())
        .await
        .expect("timeout reading session body")
        .expect("session json");
    let session_id = body["id"].as_str().expect("session id").to_string();

    // A single client configured with that existing session.
    let cfg = firmware::config::Config {
        base_url: base.clone(),
        role: firmware::config::FirmwareRole::Monitor,
        session_id: Some(session_id.clone()),
        initial_command: None,
    };
    let mut client = firmware::FirmwareClient::new(cfg).unwrap();
    let resolved = tokio::time::timeout(Duration::from_secs(10), client.ensure_session())
        .await
        .expect("timeout ensure_session server1")
        .expect("ensure_session server1");
    assert_eq!(resolved, session_id);

    // Confirm the SAME client receives an event from server1.
    let ev1 = tokio::time::timeout(
        Duration::from_secs(15),
        client.next_event_with_reconnect("state"),
    )
    .await
    .expect("timeout waiting for initial state")
    .expect("initial state event");
    assert_eq!(ev1.event, "state");

    // Simulate crash: stop server1.
    srv1.abort();
    let _ = srv1.await;
    tokio::time::sleep(Duration::from_millis(150)).await;

    // Restart server2 on the SAME port, backed by the SAME DB (session still exists).
    let pool2 = store::connect_file(&db_path).await.expect("pool2");
    store::run_migrations(&pool2).await.expect("migrations2");
    let state2 = server::AppState::new(pool2.clone());
    let app2 = server::app(state2.clone());
    let listener2 = bind_reuseaddr(port);
    let _srv2 = serve_once(listener2, app2).await;

    // The SAME client (same role + same session) must reconnect and keep receiving.
    let ev2 = tokio::time::timeout(
        Duration::from_secs(30),
        client.next_event_with_reconnect("state"),
    )
    .await
    .expect("timeout waiting for event after reconnect (hung?)")
    .expect("event after reconnect");
    assert_eq!(ev2.event, "state");
    let v: serde_json::Value = serde_json::from_str(&ev2.data).expect("state json");
    assert!(v["state"]["rhythm"].is_string());
    assert_eq!(
        client.session_id().as_deref(),
        Some(session_id.as_str()),
        "client must keep the same session id across reconnect"
    );

    // Cleanup DB files.
    let _ = std::fs::remove_file(&db_path);
    // WAL and SHM sidecars may not exist; ignore errors.
    let _ = std::fs::remove_file(format!("{}-wal", db_path.to_string_lossy()));
    let _ = std::fs::remove_file(format!("{}-shm", db_path.to_string_lossy()));
}
