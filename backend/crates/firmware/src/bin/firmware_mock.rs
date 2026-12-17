use firmware::config::Config;
use firmware::{parse_initial_command, ExponentialBackoff, FirmwareClient, SseParser};
use futures::StreamExt as _;

use tracing::{info, warn};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,firmware=debug".into()),
        )
        .init();

    let config = match Config::from_env() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("config error: {e}");
            std::process::exit(2);
        }
    };
    info!(base_url = %config.base_url, role = ?config.role, session_id = ?config.session_id, "firmware mock starting");

    let mut client = match FirmwareClient::new(config.clone()) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("client init error: {e}");
            std::process::exit(2);
        }
    };

    let session_id = match client.ensure_session().await {
        Ok(id) => id,
        Err(e) => {
            eprintln!("session error: {e}");
            std::process::exit(2);
        }
    };
    info!(%session_id, "session ready");

    // Optionally send initial command after subscribing setup.
    // Role-gate is enforced inside `send_command` (single source of truth).
    if let Some(raw) = &config.initial_command {
        if let Some(cmd) = parse_initial_command(raw) {
            match client.send_command(cmd).await {
                Ok(ev) => info!(?ev, "initial command sent"),
                Err(e) => warn!(error = %e, "initial command send failed"),
            }
        } else {
            warn!(raw = %raw, "unknown CORSIM_COMMAND format (use setEnergy:<J> or setRhythm:<Rhythm>)");
        }
    }

    // Subscribe loop with reconnect.
    let mut backoff = ExponentialBackoff::default_firmware();
    loop {
        match client.open_stream().await {
            Ok(mut stream) => {
                backoff.reset();
                info!("sse connected");
                let mut parser = SseParser::new();
                while let Some(chunk) = stream.next().await {
                    match chunk {
                        Ok(bytes) => {
                            for ev in parser.feed(&bytes) {
                                info!(event = %ev.event, data = %ev.data, "sse event");
                            }
                        }
                        Err(e) => {
                            warn!(error = %e, "stream read error");
                            break;
                        }
                    }
                }
                // Flush any trailing frame at EOF.
                for ev in parser.finish() {
                    info!(event = %ev.event, data = %ev.data, "sse event (eof flush)");
                }
                warn!("stream ended");
            }
            Err(e) => {
                if e.is_permanent() {
                    eprintln!("permanent error, exiting: {e}");
                    std::process::exit(1);
                }
                warn!(error = %e, "connect failed");
            }
        }
        let delay = backoff.next_delay();
        info!(?delay, "reconnecting");
        tokio::time::sleep(delay).await;
    }
}
