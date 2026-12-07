//! WebSocket-Bridge: Empfängt Live-Spieldaten vom BepInEx-Plugin auf 127.0.0.1:19789.

use futures_util::StreamExt;
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tokio::net::TcpListener;
use tokio_tungstenite::tungstenite::Message;

const PORT: u16 = 19789;

#[derive(Clone, Debug, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum BridgeEvent {
    Connected,
    Disconnected,
    State { data: serde_json::Value },
}

pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        if let Err(e) = serve(app).await {
            log::error!("Bridge-Server beendet: {e}");
        }
    });
}

async fn serve(app: AppHandle) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let listener = TcpListener::bind(format!("127.0.0.1:{PORT}")).await?;
    log::info!("Bridge: lauscht auf 127.0.0.1:{PORT}");

    loop {
        match listener.accept().await {
            Ok((stream, addr)) => {
                log::info!("Bridge: Plugin verbunden ({addr})");
                let _ = app.emit("bridge-event", BridgeEvent::Connected);

                let handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = handle_connection(stream, &handle).await {
                        log::warn!("Bridge: Verbindungsfehler: {e}");
                    }
                    log::info!("Bridge: Plugin getrennt ({addr})");
                    let _ = handle.emit("bridge-event", BridgeEvent::Disconnected);
                });
            }
            Err(e) => log::error!("Bridge: Accept fehlgeschlagen: {e}"),
        }
    }
}

async fn handle_connection(
    stream: tokio::net::TcpStream,
    app: &AppHandle,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let ws = tokio_tungstenite::accept_async(stream).await?;
    let (_write, mut read) = ws.split();

    while let Some(msg) = read.next().await {
        let msg = msg?;
        if let Message::Text(text) = msg {
            match serde_json::from_str::<serde_json::Value>(&text) {
                Ok(data) => {
                    let _ = app.emit("bridge-event", BridgeEvent::State { data });
                }
                Err(e) => log::warn!("Bridge: ungueltiges JSON: {e}"),
            }
        }
    }

    Ok(())
}