use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

/// Sucht beim Start nach einer neuen Version auf GitHub Releases (latest.json).
/// Gibt es eine, wird sie heruntergeladen, installiert (installMode "passive" zeigt nur den
/// Fortschritt) und die App neu gestartet. Ohne Update oder ohne Netz passiert nichts.
pub async fn check_and_install(app: AppHandle) -> tauri_plugin_updater::Result<()> {
  let Some(update) = app.updater()?.check().await? else {
    log::info!("Kein Update verfügbar");
    return Ok(());
  };
  log::info!(
    "Update {} gefunden (installiert: {}), wird installiert",
    update.version,
    update.current_version
  );
  update.download_and_install(|_chunk, _total| {}, || {}).await?;
  app.restart();
}