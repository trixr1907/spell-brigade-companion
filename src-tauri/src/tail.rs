//! Liest Player.log laufend mit und schickt neue Zeilen über einen Tauri-Channel an die Oberfläche.

use std::fs::{self, File};
use std::io::{self, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::State;

/// Abstand zwischen zwei Prüfungen der Datei.
const POLL_INTERVAL: Duration = Duration::from_millis(500);
/// Größe eines Lesevorgangs. Große Logs werden in mehreren Nachrichten übertragen.
const CHUNK_SIZE: usize = 1 << 20;

/// Nachricht an die Oberfläche. Entspricht `TailEvent` in `src/platform/tauriLogSource.ts`.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum TailEvent {
  /// Das Log beginnt (neu). Danach folgen Zeilen ab Dateianfang.
  Reset,
  /// Vollständige neue Zeilen ohne Zeilenende.
  #[serde(rename_all = "camelCase")]
  Lines {
    lines: Vec<String>,
    file_name: String,
    /// Änderungszeit der Datei in Millisekunden seit 1970.
    file_modified: u64,
  },
}

/// Pfad zu Player.log von The Spell Brigade unter Windows.
pub fn detect_player_log() -> Option<PathBuf> {
  let profile = std::env::var_os("USERPROFILE")?;
  Some(
    PathBuf::from(profile)
      .join("AppData")
      .join("LocalLow")
      .join("BoltBlasterGames")
      .join("TheSpellBrigade")
      .join("Player.log"),
  )
}

/// Lesestand einer Log-Datei zwischen zwei Prüfungen.
#[derive(Default)]
struct Tail {
  started: bool,
  offset: u64,
  created: Option<SystemTime>,
  /// Bytes nach dem letzten Zeilenende, die noch auf ihr Zeilenende warten.
  pending: Vec<u8>,
}

impl Tail {
  /// Liest alles Neue seit der letzten Prüfung.
  /// Gibt `Ok(false)` zurück, wenn `emit` das Weiterlesen abbricht.
  fn poll(&mut self, path: &Path, file_name: &str, emit: &mut dyn FnMut(TailEvent) -> bool) -> io::Result<bool> {
    let meta = fs::metadata(path)?;
    let len = meta.len();
    let created = meta.created().ok();

    // Unity verschiebt Player.log beim Spielstart nach Player-prev.log und legt die Datei neu an.
    // NTFS kann dabei das alte Erstellungsdatum übernehmen. Deshalb zählt auch eine kürzere Datei als Neubeginn.
    if !self.started || len < self.offset || created != self.created {
      self.started = true;
      self.offset = 0;
      self.created = created;
      self.pending.clear();
      if !emit(TailEvent::Reset) {
        return Ok(false);
      }
    }
    if len == self.offset {
      return Ok(true);
    }

    let file_modified = meta
      .modified()
      .ok()
      .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
      .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX));

    let mut file = File::open(path)?;
    file.seek(SeekFrom::Start(self.offset))?;
    let mut buf = vec![0u8; CHUNK_SIZE];
    loop {
      let n = file.read(&mut buf)?;
      if n == 0 {
        break;
      }
      self.offset += n as u64;
      self.pending.extend_from_slice(&buf[..n]);
      let lines = self.take_lines();
      if !lines.is_empty()
        && !emit(TailEvent::Lines { lines, file_name: file_name.to_owned(), file_modified })
      {
        return Ok(false);
      }
    }
    Ok(true)
  }

  /// Entnimmt alle vollständigen Zeilen (LF oder CRLF) und behält den Rest.
  fn take_lines(&mut self) -> Vec<String> {
    let Some(last) = self.pending.iter().rposition(|&b| b == b'\n') else {
      return Vec::new();
    };
    let rest = self.pending.split_off(last + 1);
    let complete = std::mem::replace(&mut self.pending, rest);
    complete[..complete.len() - 1]
      .split(|&b| b == b'\n')
      .map(|line| {
        let line = line.strip_suffix(b"\r").unwrap_or(line);
        String::from_utf8_lossy(line).into_owned()
      })
      .collect()
  }
}

fn run_tail(path: &Path, channel: &Channel<TailEvent>, stop: &AtomicBool) {
  let file_name = path
    .file_name()
    .map(|n| n.to_string_lossy().into_owned())
    .unwrap_or_default();
  let mut tail = Tail::default();
  while !stop.load(Ordering::Relaxed) {
    let mut emit = |event: TailEvent| !stop.load(Ordering::Relaxed) && channel.send(event).is_ok();
    // Fehlt die Datei noch oder ist sie kurz gesperrt, wird es bei der nächsten Prüfung erneut versucht.
    if let Ok(false) = tail.poll(path, &file_name, &mut emit) {
      return;
    }
    thread::sleep(POLL_INTERVAL);
  }
}

/// Es läuft höchstens ein Mitlesen gleichzeitig.
#[derive(Default)]
pub struct TailState {
  active: Mutex<Option<(u32, Arc<AtomicBool>)>>,
  next_id: AtomicU32,
}

#[tauri::command]
pub fn player_log_path() -> Option<String> {
  detect_player_log().map(|p| p.to_string_lossy().into_owned())
}

/// Startet das Mitlesen und beendet ein bereits laufendes. Gibt die ID für `stop_tail` zurück.
#[tauri::command]
pub fn start_tail(state: State<'_, TailState>, on_event: Channel<TailEvent>) -> Result<u32, String> {
  let path = detect_player_log().ok_or_else(|| "Pfad zu Player.log nicht gefunden: USERPROFILE ist nicht gesetzt.".to_string())?;
  let id = state.next_id.fetch_add(1, Ordering::Relaxed).wrapping_add(1);
  let stop = Arc::new(AtomicBool::new(false));
  let thread_stop = Arc::clone(&stop);
  thread::Builder::new()
    .name("player-log-tail".into())
    .spawn(move || run_tail(&path, &on_event, &thread_stop))
    .map_err(|e| format!("Mitlesen konnte nicht starten: {e}"))?;

  let previous = state
    .active
    .lock()
    .unwrap_or_else(|e| e.into_inner())
    .replace((id, stop));
  if let Some((_, old)) = previous {
    old.store(true, Ordering::Relaxed);
  }
  Ok(id)
}

/// Beendet das Mitlesen, wenn `id` das aktuell laufende ist.
#[tauri::command]
pub fn stop_tail(state: State<'_, TailState>, id: u32) {
  let mut active = state.active.lock().unwrap_or_else(|e| e.into_inner());
  if matches!(active.as_ref(), Some((current, _)) if *current == id)
    && let Some((_, stop)) = active.take()
  {
    stop.store(true, Ordering::Relaxed);
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::io::Write;

  fn temp_log(name: &str) -> PathBuf {
    std::env::temp_dir().join(format!("spellsight-tail-{}-{name}.log", std::process::id()))
  }

  fn append(path: &Path, text: &str) {
    let mut f = fs::OpenOptions::new().append(true).create(true).open(path).unwrap();
    f.write_all(text.as_bytes()).unwrap();
  }

  /// Führt eine Prüfung aus und beschreibt die Nachrichten als Text, z. B. "reset" oder "a|b".
  fn poll(tail: &mut Tail, path: &Path) -> Vec<String> {
    let mut out = Vec::new();
    let ok = tail
      .poll(path, "Player.log", &mut |event| {
        out.push(match event {
          TailEvent::Reset => "reset".to_string(),
          TailEvent::Lines { lines, .. } => lines.join("|"),
        });
        true
      })
      .unwrap();
    assert!(ok);
    out
  }

  #[test]
  fn liest_nur_neue_vollstaendige_zeilen() {
    let path = temp_log("append");
    fs::write(&path, "a\nb\r\n").unwrap();
    let mut tail = Tail::default();
    assert_eq!(poll(&mut tail, &path), ["reset", "a|b"]);
    assert!(poll(&mut tail, &path).is_empty());

    append(&path, "c\nd");
    assert_eq!(poll(&mut tail, &path), ["c"]);
    append(&path, "e\n\n");
    assert_eq!(poll(&mut tail, &path), ["de|"]);
    fs::remove_file(&path).unwrap();
  }

  #[test]
  fn kuerzere_datei_beginnt_von_vorn() {
    let path = temp_log("shrink");
    fs::write(&path, "alt 1\nalt 2\n").unwrap();
    let mut tail = Tail::default();
    assert_eq!(poll(&mut tail, &path), ["reset", "alt 1|alt 2"]);

    fs::write(&path, "neu\n").unwrap();
    assert_eq!(poll(&mut tail, &path), ["reset", "neu"]);
    fs::remove_file(&path).unwrap();
  }

  #[test]
  fn fehlende_datei_ist_ein_fehler_ohne_nachricht() {
    let path = temp_log("missing");
    let mut tail = Tail::default();
    let mut count = 0;
    assert!(tail.poll(&path, "Player.log", &mut |_| { count += 1; true }).is_err());
    assert_eq!(count, 0);
  }

  #[test]
  fn abbruch_durch_emit_beendet_poll() {
    let path = temp_log("abort");
    fs::write(&path, "x\n").unwrap();
    let mut tail = Tail::default();
    assert!(!tail.poll(&path, "Player.log", &mut |_| false).unwrap());
    fs::remove_file(&path).unwrap();
  }
}