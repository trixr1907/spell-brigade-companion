//! WebSocket-Bridge (Client): Das Cockpit verbindet sich mit dem Read-Only-Sensor
//! (BepInEx-Plugin oder Mock-Server), der auf ws://127.0.0.1:19420/ws lauscht.
//! Bei Verbindungsverlust oder wenn das Spiel noch nicht läuft, wird mit
//! exponentiellem Backoff neu verbunden.

use futures_util::{Stream, StreamExt};
use serde::Serialize;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::{Error as WsError, Message};

const URL: &str = "ws://127.0.0.1:19420/ws";
const BACKOFF_BASE_MS: u64 = 500;
const BACKOFF_MAX_MS: u64 = 10_000;

type BoxError = Box<dyn std::error::Error + Send + Sync>;

#[derive(Clone, Debug, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum BridgeEvent {
    Connected,
    Disconnected,
    State { data: serde_json::Value },
}

pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(run(app));
}

/// Wartezeit vor dem nächsten Verbindungsversuch: 0,5 s, 1 s, 2 s, 4 s, 8 s, danach 10 s.
fn backoff_delay(attempt: u32) -> Duration {
    let factor = 1u64 << attempt.min(5);
    Duration::from_millis(BACKOFF_BASE_MS.saturating_mul(factor).min(BACKOFF_MAX_MS))
}

async fn run(app: AppHandle) {
    let mut attempt: u32 = 0;
    loop {
        match connect_async(URL).await {
            Ok((ws, _response)) => {
                log::info!("Bridge: verbunden mit {URL}");
                attempt = 0;
                let _ = app.emit("bridge-event", BridgeEvent::Connected);
                if let Err(e) = read_loop(ws, &app).await {
                    log::warn!("Bridge: Verbindungsfehler: {e}");
                }
                log::info!("Bridge: Verbindung getrennt");
                let _ = app.emit("bridge-event", BridgeEvent::Disconnected);
            }
            Err(e) => {
                // Nur der erste Fehlschlag einer Serie wird als Warnung geloggt, sonst wäre
                // das Log voll, solange das Spiel nicht läuft.
                if attempt == 0 {
                    log::warn!("Bridge: {URL} nicht erreichbar ({e}); versuche es erneut");
                } else {
                    log::debug!("Bridge: Versuch {attempt} fehlgeschlagen: {e}");
                }
            }
        }
        tokio::time::sleep(backoff_delay(attempt)).await;
        attempt = attempt.saturating_add(1);
    }
}

async fn read_loop<S>(mut ws: S, app: &AppHandle) -> Result<(), BoxError>
where
    S: Stream<Item = Result<Message, WsError>> + Unpin,
{
    while let Some(msg) = ws.next().await {
        match msg? {
            Message::Text(text) => match serde_json::from_str::<serde_json::Value>(&text) {
                Ok(data) => {
                    let _ = app.emit("bridge-event", BridgeEvent::State { data });
                }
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

    #[test]
    fn backoff_waechst_und_ist_begrenzt() {
        let ms: Vec<u128> = (0..8).map(|a| backoff_delay(a).as_millis()).collect();
        assert_eq!(ms, vec![500, 1000, 2000, 4000, 8000, 10_000, 10_000, 10_000]);
    }

    #[test]
    fn backoff_ueberlaeuft_nicht() {
        assert_eq!(backoff_delay(u32::MAX).as_millis(), 10_000);
    }
}