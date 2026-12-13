use std::time::Duration;

use futures::StreamExt as _;
use serde_json::Value;
use server::AppState;

async fn spawn_server() -> (String, AppState) {
    let pool = store::connect_memory().await.expect("pool");
    store::run_migrations(&pool).await.expect("migrations");
    let state = AppState::new(pool);
    let app = server::app(state.clone());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .expect("bind");
    let addr = listener.local_addr().expect("addr");
    tokio::spawn(async move {
        axum::serve(listener, app).await.expect("serve");
    });
    (format!("http://{addr}"), state)
}

async fn create_session(base: &str, client: &reqwest::Client) -> String {
    let resp = client
        .post(format!("{base}/api/sessions"))
        .send()
        .await
        .expect("create session");
    assert!(resp.status().is_success());
    let body: Value = resp.json().await.expect("json");
    body["id"].as_str().expect("id").to_string()
}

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
        let item = tokio::time::timeout(Duration::from_secs(3), stream.next())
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

async fn next_state_with_rhythm<S>(stream: &mut S, rhythm: &str) -> Value
where
    S: futures::Stream<Item = Result<bytes::Bytes, reqwest::Error>> + Unpin,
{
    loop {
        let (name, value) = next_event(stream, "state").await;
        assert_eq!(name, "state");
        if value["state"]["rhythm"] == rhythm {
            return value;
        }
    }
}

async fn next_event_any<S>(stream: &mut S) -> (String, Value)
where
    S: futures::Stream<Item = Result<bytes::Bytes, reqwest::Error>> + Unpin,
{
    let mut buf = String::new();
    loop {
        let item = tokio::time::timeout(Duration::from_secs(3), stream.next())
            .await
            .expect("timeout waiting for sse chunk")
            .expect("stream ended")
            .expect("chunk");
        buf.push_str(&String::from_utf8_lossy(&item));
        while let Some(pos) = buf.find("\n\n") {
            let block: String = buf.drain(..pos + 2).collect();
            if let Some(parsed) = parse_sse_event(&block) {
                return parsed;
            }
        }
    }
}

#[tokio::test]
async fn late_subscriber_receives_alarm_limits_before_state() {
    let (base, _state) = spawn_server().await;
    let client = reqwest::Client::new();
    let session_id = create_session(&base, &client).await;

    // First subscriber: let the room tick at least once (the old code sent
    // AlarmLimits only globally on that first tick).
    let resp1 = client
        .get(format!(
            "{base}/api/session/{session_id}/stream?role=monitor"
        ))
        .send()
        .await
        .expect("stream1");
    let mut s1 = resp1.bytes_stream();
    let _ = next_event(&mut s1, "state").await;

    // Late subscriber joins after the room is already running.
    let resp2 = client
        .get(format!(
            "{base}/api/session/{session_id}/stream?role=monitor"
        ))
        .send()
        .await
        .expect("stream2");
    assert!(resp2.status().is_success());
    let mut s2 = resp2.bytes_stream();

    let (name, value) = next_event_any(&mut s2).await;
    assert_eq!(
        name, "alarmLimits",
        "first event for a late subscriber must be AlarmLimits, payload: {value}"
    );
    assert_eq!(value["limits"]["hr"], serde_json::json!([120, 50]));
    assert_eq!(value["limits"]["spo2"], serde_json::json!([100, 90]));
    assert_eq!(value["limits"]["resp"], serde_json::json!([30, 8]));
}

#[tokio::test]
async fn sse_stream_is_named_and_shared_between_two_subscribers() {
    let (base, _state) = spawn_server().await;
    let client = reqwest::Client::new();
    let session_id = create_session(&base, &client).await;

    let resp1 = client
        .get(format!(
            "{base}/api/session/{session_id}/stream?role=monitor"
        ))
        .send()
        .await
        .expect("stream1");
    assert_eq!(
        resp1
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or(""),
        "text/event-stream"
    );
    let resp2 = client
        .get(format!(
            "{base}/api/session/{session_id}/stream?role=instructor"
        ))
        .send()
        .await
        .expect("stream2");
    assert!(resp2.status().is_success());

    let mut s1 = resp1.bytes_stream();
    let mut s2 = resp2.bytes_stream();

    // Wave + State named events flow on the monitor stream.
    let (wave_name, wave_value) = next_event(&mut s1, "wave").await;
    assert_eq!(wave_name, "wave");
    assert_eq!(wave_value["type"], "waveChunk");
    assert!(wave_value["ecg"].is_array());

    // A broadcast triggered after both subscribed reaches both identically.
    let post = client
        .post(format!("{base}/api/session/{session_id}/command"))
        .json(&serde_json::json!({
            "role": "instructor",
            "command": {"type": "setRhythm", "rhythm": "Fv"}
        }))
        .send()
        .await
        .expect("command");
    assert!(post.status().is_success());

    let state1 = next_state_with_rhythm(&mut s1, "Fv").await;
    let state2 = next_state_with_rhythm(&mut s2, "Fv").await;
    assert_eq!(state1["state"]["rhythm"], "Fv");
    assert_eq!(state1["state"], state2["state"]);
}
