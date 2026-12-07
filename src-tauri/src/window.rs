//! Fenstersteuerung: Tray-Symbol, „Immer im Vordergrund“ und globales Tastenkürzel.

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Runtime};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Label des Hauptfensters aus `tauri.conf.json` (Standardwert von Tauri).
pub const MAIN_WINDOW: &str = "main";
/// Blendet das Hauptfenster ein oder aus.
pub const TOGGLE_SHORTCUT: &str = "CommandOrControl+Alt+S";
/// Ereignis an die Oberfläche: zwischen HUD und Kompaktmodus wechseln.
pub const TOGGLE_COMPACT_EVENT: &str = "toggle-compact";

/// Holt das Hauptfenster nach vorn, auch wenn es minimiert oder versteckt ist.
pub fn show_main<R: Runtime>(app: &AppHandle<R>) {
  let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
    return;
  };
  if let Err(e) = window.unminimize().and_then(|()| window.show()).and_then(|()| window.set_focus()) {
    log::warn!("Fenster konnte nicht angezeigt werden: {e}");
  }
}

/// Versteckt ein sichtbares Hauptfenster, sonst wird es angezeigt.
pub fn toggle_main<R: Runtime>(app: &AppHandle<R>) {
  let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
    return;
  };
  let visible = window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
  if visible {
    if let Err(e) = window.hide() {
      log::warn!("Fenster konnte nicht ausgeblendet werden: {e}");
    }
  } else {
    show_main(app);
  }
}

fn set_always_on_top<R: Runtime>(app: &AppHandle<R>, on_top: bool) {
  if let Some(window) = app.get_webview_window(MAIN_WINDOW)
    && let Err(e) = window.set_always_on_top(on_top)
  {
    log::warn!("„Immer im Vordergrund“ konnte nicht gesetzt werden: {e}");
  }
}

/// Legt das Tray-Symbol mit Menü an.
pub fn setup_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
  let toggle = MenuItem::with_id(app, "toggle", "Anzeigen/Ausblenden", true, None::<&str>)?;
  let compact = MenuItem::with_id(app, "compact", "Kompaktmodus umschalten", true, None::<&str>)?;
  let on_top = CheckMenuItem::with_id(app, "on_top", "Immer im Vordergrund", true, false, None::<&str>)?;
  let autostart_enabled = app.autolaunch().is_enabled().unwrap_or_else(|e| {
    log::warn!("Autostart-Status konnte nicht gelesen werden: {e}");
    false
  });
  let autostart = CheckMenuItem::with_id(app, "autostart", "Mit Windows starten", true, autostart_enabled, None::<&str>)?;
  let separator = PredefinedMenuItem::separator(app)?;
  let quit = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;
  let menu = Menu::with_items(app, &[&toggle, &compact, &on_top, &autostart, &separator, &quit])?;

  let on_top_item = on_top.clone();
  let autostart_item = autostart.clone();
  let mut builder = TrayIconBuilder::with_id("main")
    .tooltip("Spellsight")
    .menu(&menu)
    .show_menu_on_left_click(false)
    .on_menu_event(move |app, event| match event.id.as_ref() {
      "toggle" => toggle_main(app),
      "compact" => {
        show_main(app);
        if let Err(e) = app.emit(TOGGLE_COMPACT_EVENT, ()) {
          log::warn!("Kompaktmodus konnte nicht umgeschaltet werden: {e}");
        }
      }
      // Das Häkchen wechselt beim Klick von selbst; hier wird nur das Fenster angepasst.
      "on_top" => set_always_on_top(app, on_top_item.is_checked().unwrap_or(false)),
      "autostart" => set_autostart(app, &autostart_item),
      "quit" => app.exit(0),
      _ => {}
    })
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
        toggle_main(tray.app_handle());
      }
    });
  if let Some(icon) = app.default_window_icon() {
    builder = builder.icon(icon.clone());
  }
  builder.build(app)?;
  Ok(())
}

/// Schaltet den Autostart passend zum Häkchen. Bei einem Fehler wird das Häkchen zurückgesetzt.
fn set_autostart<R: Runtime>(app: &AppHandle<R>, item: &CheckMenuItem<R>) {
  let enable = item.is_checked().unwrap_or(false);
  let autolaunch = app.autolaunch();
  let result = if enable { autolaunch.enable() } else { autolaunch.disable() };
  if let Err(e) = result {
    log::warn!("Autostart konnte nicht geändert werden: {e}");
    if let Err(e) = item.set_checked(!enable) {
      log::warn!("Autostart-Häkchen konnte nicht zurückgesetzt werden: {e}");
    }
  }
}

/// Registriert das globale Tastenkürzel. Ist es belegt, läuft die App ohne Kürzel weiter.
pub fn register_shortcut<R: Runtime>(app: &AppHandle<R>) {
  let result = app.global_shortcut().on_shortcut(TOGGLE_SHORTCUT, |app, _shortcut, event| {
    if event.state == ShortcutState::Pressed {
      toggle_main(app);
    }
  });
  if let Err(e) = result {
    log::warn!("Tastenkürzel {TOGGLE_SHORTCUT} konnte nicht registriert werden: {e}");
  }
}