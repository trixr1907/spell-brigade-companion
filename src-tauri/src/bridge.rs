//! WebSocket-Bridge (Server, Option B): Das Cockpit lauscht auf ws://127.0.0.1:19420/ws.
//! Der Read-Only-Sensor (BepInEx-Plugin) und der Mock-Feeder verbinden sich als Clients
//! und senden Protokoll-Nachrichten (Schema v1). Mehrere Clients gleichzeitig sind erlaubt.
//! Ist der Port belegt, wird mit exponentiellem Backoff neu gebunden.

use futures_util::{Stream, StreamExt};
use serde::Serialize;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::net::{TcpListener, TcpStream};
use tokio_tungstenite::accept_hdr_async;
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::{Response as HttpResponse, StatusCode};
use tokio_tungstenite::tungstenite::{Error as WsError, Message};

const BIND_ADDR: &str = "127.0.0.1:19420";
const PATH: &str = "/ws";
const BACKOFF_BASE_MS: u64 = 500;
const BACKOFF_MAX_MS: u64 = 10_000;
const ACCEPT_ERROR_PAUSE_MS: u64 = 100;

type BoxError = Box<dyn std::error::Error + Send + Sync>;

/// Empfänger für Bridge-Ereignisse. In der App sendet er an das Frontend, in Tests an einen Kanal.
pub type Sink = Arc<dyn Fn(BridgeEvent) + Send + Sync>;

#[derive(Clone, Debug, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum BridgeEvent {
    /// Mindestens ein Sensor oder Feeder ist verbunden.
    Connected,
    /// Der letzte Sensor oder Feeder hat die Verbindung beendet.
    Disconnected,
    /// Eine Protokoll-Nachricht (Envelope {v, type, seq, t, data}) als rohes JSON.
    State { data: serde_json::Value },
}

pub fn start(app: AppHandle) {
    let sink: Sink = Arc::new(move |event| {
        let _ = app.emit("bridge-event", event);
    });
    tauri::async_runtime::spawn(run(sink));
}

/// Wartezeit vor dem nächsten Bind-Versuch: 0,5 s, 1 s, 2 s, 4 s, 8 s, danach 10 s.
fn backoff_delay(attempt: u32) -> Duration {
    let factor = 1u64 << attempt.min(5);
    Duration::from_millis(BACKOFF_BASE_MS.saturating_mul(factor).min(BACKOFF_MAX_MS))
}

/// Akzeptiert nur Upgrades auf den Pfad /ws.
fn check_path(req: &Request, response: Response) -> Result<Response, ErrorResponse> {
    if req.uri().path() == PATH {
        Ok(response)
    } else {
        let mut rejected = HttpResponse::new(Some("Nur WebSocket auf /ws.".to_string()));
        *rejected.status_mut() = StatusCode::NOT_FOUND;
        Err(rejected)
    }
}

async fn run(sink: Sink) {
    let mut attempt: u32 = 0;
    let listener = loop {
        match TcpListener::bind(BIND_ADDR).await {
            Ok(listener) => break listener,
            Err(e) => {
                // Nur der erste Fehlschlag einer Serie wird als Warnung geloggt.
                if attempt == 0 {
                    log::warn!(
                        "Bridge: {BIND_ADDR} nicht bindbar ({e}); läuft dort noch ein Mock-Server im Server-Modus?"
                    );
                } else {
                    log::debug!("Bridge: Bind-Versuch {attempt} fehlgeschlagen: {e}");
                }
                tokio::time::sleep(backoff_delay(attempt)).await;
                attempt = attempt.saturating_add(1);
            }
        }
    };
    log::info!("Bridge: lauscht auf ws://{BIND_ADDR}{PATH}");
    serve(listener, sink).await;
}

/// Nimmt Verbindungen auf dem Listener an, bis der Listener einen dauerhaften Fehler liefert.
pub async fn serve(listener: TcpListener, sink: Sink) {
    let active = Arc::new(AtomicUsize::new(0));
    loop {
        match listener.accept().await {
            Ok((stream, peer)) => {
                log::debug!("Bridge: Verbindung von {peer}");
                tauri::async_runtime::spawn(handle_connection(stream, sink.clone(), active.clone()));
            }
            Err(e) => {
                log::warn!("Bridge: accept fehlgeschlagen: {e}");
                tokio::time::sleep(Duration::from_millis(ACCEPT_ERROR_PAUSE_MS)).await;
            }
        }
    }
}

async fn handle_connection(stream: TcpStream, sink: Sink, active: Arc<AtomicUsize>) {
    let ws = match accept_hdr_async(stream, check_path).await {
        Ok(ws) => ws,
        Err(e) => {
            log::debug!("Bridge: Handshake abgelehnt: {e}");
            return;
        }
    };

    if active.fetch_add(1, Ordering::SeqCst) == 0 {
        sink(BridgeEvent::Connected);
    }
    log::info!("Bridge: Sensor verbunden");

    if let Err(e) = read_loop(ws, &sink).await {
        log::warn!("Bridge: Verbindungsfehler: {e}");
    }

    log::info!("Bridge: Sensor getrennt");
    if active.fetch_sub(1, Ordering::SeqCst) == 1 {
        sink(BridgeEvent::Disconnected);
    }
}

async fn read_loop<S>(mut ws: S, sink: &Sink) -> Result<(), BoxError>
where
    S: Stream<Item = Result<Message, WsError>> + Unpin,
{
    while let Some(msg) = ws.next().await {
        match msg? {
            Message::Text(text) => match serde_json::from_str::<serde_json::Value>(&text) {
                Ok(data) => sink(BridgeEvent::State { data }),
                Err(e) => log::warn!("Bridge: ungültiges JSON: {e}"),
            },
            Message::Close(_) => break,
            // Ping/Pong beantwortet tungstenite selbst; Binärframes sieht das Protokoll nicht vor.
            _ => {}
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use futures_util::SinkExt;
    use std::sync::mpsc;
    use tokio_tungstenite::connect_async;

    #[test]
    fn backoff_waechst_und_ist_begrenzt() {
        let ms: Vec<u128> = (0..8).map(|a| backoff_delay(a).as_millis()).collect();
        assert_eq!(ms, vec![500, 1000, 2000, 4000, 8000, 10_000, 10_000, 10_000]);
    }

    #[test]
    fn backoff_ueberlaeuft_nicht() {
        assert_eq!(backoff_delay(u32::MAX).as_millis(), 10_000);
    }

    #[test]
    fn pfad_ws_wird_akzeptiert_und_anderes_abgelehnt() {
        let ok = Request::builder().uri("/ws").body(()).unwrap();
        let resp = Response::new(());
        assert!(check_path(&ok, resp).is_ok());

        let bad = Request::builder().uri("/other").body(()).unwrap();
        let resp = Response::new(());
        let err = check_path(&bad, resp).unwrap_err();
        assert_eq!(err.status(), StatusCode::NOT_FOUND);
    }

    #[test]
    fn echter_client_erzeugt_connected_und_state_ereignis() {
        tauri::async_runtime::block_on(async {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            let (tx, rx) = mpsc::channel::<BridgeEvent>();
            let sink: Sink = Arc::new(move |event| {
                let _ = tx.send(event);
            });
            tauri::async_runtime::spawn(serve(listener, sink));

            let (mut ws, _) = connect_async(format!("ws://{addr}/ws")).await.unwrap();
            let hello = r#"{"v":1,"type":"hello","seq":1,"t":0,"data":{}}"#;
            ws.send(Message::Text(hello.into())).await.unwrap();

            let first = rx.recv_timeout(Duration::from_secs(5)).unwrap();
            assert!(matches!(first, BridgeEvent::Connected));
            match rx.recv_timeout(Duration::from_secs(5)).unwrap() {
                BridgeEvent::State { data } => assert_eq!(data["type"], "hello"),
                other => panic!("unerwartetes Ereignis: {other:?}"),
            }
        });
    }

    #[test]
    fn feeder_szenario_kommt_auf_port_19420_an() {
        let script = concat!(env!("CARGO_MANIFEST_DIR"), "/../tools/mock-server/feeder.mjs");
        tauri::async_runtime::block_on(async {
            let listener = TcpListener::bind(BIND_ADDR)
                .await
                .expect("Port 19420 ist belegt; laeuft das Cockpit oder ein anderer Server?");
            let (tx, rx) = mpsc::channel::<BridgeEvent>();
            let sink: Sink = Arc::new(move |event| {
                let _ = tx.send(event);
            });
            tauri::async_runtime::spawn(serve(listener, sink));

            let status = std::process::Command::new("node")
                .args([script, "--scenario", "combat", "--speed", "10"])
                .status()
                .expect("node konnte nicht gestartet werden");
            assert!(status.success(), "Feeder endete mit Fehler");
            tokio::time::sleep(Duration::from_millis(500)).await;

            let events: Vec<BridgeEvent> = rx.try_iter().collect();
            assert!(
                matches!(events.first(), Some(BridgeEvent::Connected)),
                "erstes Ereignis muss Connected sein"
            );
            let states: Vec<&serde_json::Value> = events
                .iter()
                .filter_map(|e| match e {
                    BridgeEvent::State { data } => Some(data),
                    _ => None,
                })
                .collect();
            assert_eq!(states.len(), 485, "Anzahl der Szenario-Nachrichten");
            assert_eq!(states[0]["type"], "hello");
            assert!(states.iter().all(|d| d["v"] == 1), "Envelope-Version v muss 1 sein");
        });
    }
}