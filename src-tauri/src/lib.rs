mod bridge;
mod history;
mod live_runs;
mod tail;
mod update;
mod window;

use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // Muss als erstes Plugin registriert werden: Ein zweiter Start holt das vorhandene Fenster nach vorn.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| window::show_main(app)))
    // Position und Größe werden gespeichert, die Sichtbarkeit nicht: Sonst startet die App nach
    // einem Beenden aus dem Tray mit verstecktem Fenster.
    .plugin(
      tauri_plugin_window_state::Builder::default()
        .with_state_flags(StateFlags::all() & !StateFlags::VISIBLE)
        .build(),
    )
    .plugin(tauri_plugin_global_shortcut::Builder::new().build())
    // Autostart ist standardmäßig aus und wird nur über das Tray-Menü geschaltet.
    .plugin(tauri_plugin_autostart::init(
      tauri_plugin_autostart::MacosLauncher::LaunchAgent,
      None,
    ))
    .plugin(tauri_plugin_updater::Builder::new().build())
    .manage(tail::TailState::default())
    .invoke_handler(tauri::generate_handler![
      tail::player_log_path,
      tail::start_tail,
      tail::stop_tail,
      history::history_latest_snapshot,
      history::history_add_snapshot,
      history::history_add_run,
      history::history_list_snapshots,
      history::history_list_runs,
      history::history_clear,
      live_runs::live_run_save,
      live_runs::live_run_list,
      live_runs::live_run_delete
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      // Ohne Datenbank startet die App trotzdem; der Verlauf liegt dann nur im Arbeitsspeicher.
      let db = match app.path().app_data_dir() {
        Ok(dir) => history::HistoryDb::open_at(&dir.join("history.sqlite3")),
        Err(e) => history::HistoryDb::unavailable(format!("App-Datenordner nicht gefunden: {e}")),
      };
      if let Some(reason) = db.error() {
        log::warn!("{reason}");
      }
      app.manage(db);

      window::setup_tray(app.handle())?;
      window::register_shortcut(app.handle());

      bridge::start(app.handle().clone());

      // Nur im Release-Programm: Debug-Builds sollen sich nicht durch eine installierte Version ersetzen.
      if !cfg!(debug_assertions) {
        let handle = app.handle().clone();
        tauri::async_runtime::spawn(async move {
          if let Err(e) = update::check_and_install(handle).await {
            log::warn!("Update-Prüfung fehlgeschlagen: {e}");
          }
        });
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}