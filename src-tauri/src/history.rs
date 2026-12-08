//! Verlauf im Desktop-Programm: Rang-Stände und Runs in SQLite.
//! Die Felder entsprechen `RankSnapshotRecord` und `RunRecord` in `src/store/history.ts`.
//! Einträge, Shops und Zuwächse werden als JSON gespeichert und von der Oberfläche beim Lesen geprüft.

use std::fs;
use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::State;

use crate::live_runs;

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewSnapshot {
  at: f64,
  game_version: String,
  entries: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotRow {
  id: i64,
  at: f64,
  game_version: String,
  entries: Value,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewRun {
  ended_at: f64,
  game_version: String,
  stores: Value,
  snapshot_id: i64,
  gains: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunRow {
  id: i64,
  ended_at: f64,
  game_version: String,
  stores: Value,
  snapshot_id: i64,
  gains: Value,
}

/// Legt die Tabellen an. `user_version` zählt den Stand des Schemas für spätere Änderungen.
fn migrate(conn: &Connection) -> rusqlite::Result<()> {
  let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0))?;
  if version < 1 {
    conn.execute_batch(
      "BEGIN;
       CREATE TABLE IF NOT EXISTS snapshots (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         at REAL NOT NULL,
         game_version TEXT NOT NULL,
         entries TEXT NOT NULL
       );
       CREATE TABLE IF NOT EXISTS runs (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         ended_at REAL NOT NULL,
         game_version TEXT NOT NULL,
         stores TEXT NOT NULL,
         snapshot_id INTEGER NOT NULL,
         gains TEXT NOT NULL
       );
       PRAGMA user_version = 1;
       COMMIT;",
    )?;
  }
  // Migration 2: live_runs-Tabelle (idempotent, CREATE TABLE IF NOT EXISTS)
  live_runs::migrate(conn)?;
  Ok(())
}

fn open(path: &Path) -> Result<Connection, String> {
  if let Some(dir) = path.parent() {
    fs::create_dir_all(dir).map_err(|e| format!("Ordner für den Verlauf konnte nicht angelegt werden: {e}"))?;
  }
  let conn = Connection::open(path).map_err(db_err)?;
  migrate(&conn).map_err(db_err)?;
  Ok(conn)
}

fn db_err(e: rusqlite::Error) -> String {
  format!("Verlauf-Datenbank: {e}")
}

/// Unlesbares JSON wird zu `null`; die Oberfläche macht daraus eine leere Liste.
fn parse_json(text: &str) -> Value {
  serde_json::from_str(text).unwrap_or(Value::Null)
}

fn snapshot_row(row: &Row<'_>) -> rusqlite::Result<SnapshotRow> {
  let entries: String = row.get(3)?;
  Ok(SnapshotRow { id: row.get(0)?, at: row.get(1)?, game_version: row.get(2)?, entries: parse_json(&entries) })
}

fn run_row(row: &Row<'_>) -> rusqlite::Result<RunRow> {
  let stores: String = row.get(3)?;
  let gains: String = row.get(5)?;
  Ok(RunRow {
    id: row.get(0)?,
    ended_at: row.get(1)?,
    game_version: row.get(2)?,
    stores: parse_json(&stores),
    snapshot_id: row.get(4)?,
    gains: parse_json(&gains),
  })
}

fn latest_snapshot(conn: &Connection) -> rusqlite::Result<Option<SnapshotRow>> {
  conn
    .query_row(
      "SELECT id, at, game_version, entries FROM snapshots ORDER BY id DESC LIMIT 1",
      [],
      snapshot_row,
    )
    .optional()
}

fn add_snapshot(conn: &Connection, s: NewSnapshot) -> rusqlite::Result<SnapshotRow> {
  conn.execute(
    "INSERT INTO snapshots (at, game_version, entries) VALUES (?1, ?2, ?3)",
    params![s.at, s.game_version, s.entries.to_string()],
  )?;
  Ok(SnapshotRow { id: conn.last_insert_rowid(), at: s.at, game_version: s.game_version, entries: s.entries })
}

fn add_run(conn: &Connection, r: NewRun) -> rusqlite::Result<RunRow> {
  conn.execute(
    "INSERT INTO runs (ended_at, game_version, stores, snapshot_id, gains) VALUES (?1, ?2, ?3, ?4, ?5)",
    params![r.ended_at, r.game_version, r.stores.to_string(), r.snapshot_id, r.gains.to_string()],
  )?;
  Ok(RunRow {
    id: conn.last_insert_rowid(),
    ended_at: r.ended_at,
    game_version: r.game_version,
    stores: r.stores,
    snapshot_id: r.snapshot_id,
    gains: r.gains,
  })
}

fn list_snapshots(conn: &Connection) -> rusqlite::Result<Vec<SnapshotRow>> {
  let mut stmt = conn.prepare("SELECT id, at, game_version, entries FROM snapshots ORDER BY id")?;
  stmt.query_map([], snapshot_row)?.collect::<rusqlite::Result<Vec<_>>>()
}

fn list_runs(conn: &Connection) -> rusqlite::Result<Vec<RunRow>> {
  let mut stmt =
    conn.prepare("SELECT id, ended_at, game_version, stores, snapshot_id, gains FROM runs ORDER BY id")?;
  stmt.query_map([], run_row)?.collect::<rusqlite::Result<Vec<_>>>()
}

fn clear(conn: &Connection) -> rusqlite::Result<()> {
  conn.execute_batch("BEGIN; DELETE FROM runs; DELETE FROM snapshots; COMMIT;")
}

/// Verbindung zur Verlauf-Datenbank. Schlug das Öffnen fehl, liefert jeder Befehl diesen Fehler,
/// und die Oberfläche hält den Verlauf ersatzweise im Arbeitsspeicher.
pub struct HistoryDb(Result<Mutex<Connection>, String>);

impl HistoryDb {
  pub fn open_at(path: &Path) -> Self {
    Self(open(path).map(Mutex::new))
  }

  pub fn unavailable(reason: String) -> Self {
    Self(Err(reason))
  }

  pub fn error(&self) -> Option<&str> {
    self.0.as_ref().err().map(String::as_str)
  }

  pub fn conn(&self) -> Result<MutexGuard<'_, Connection>, String> {
    match &self.0 {
      Ok(m) => Ok(m.lock().unwrap_or_else(|e| e.into_inner())),
      Err(e) => Err(e.clone()),
    }
  }
}

#[tauri::command]
pub fn history_latest_snapshot(db: State<'_, HistoryDb>) -> Result<Option<SnapshotRow>, String> {
  let conn = db.conn()?;
  latest_snapshot(&conn).map_err(db_err)
}

#[tauri::command]
pub fn history_add_snapshot(db: State<'_, HistoryDb>, snapshot: NewSnapshot) -> Result<SnapshotRow, String> {
  if !snapshot.at.is_finite() || !snapshot.entries.is_array() {
    return Err("Ungültiger Rang-Stand.".into());
  }
  let conn = db.conn()?;
  add_snapshot(&conn, snapshot).map_err(db_err)
}

#[tauri::command]
pub fn history_add_run(db: State<'_, HistoryDb>, run: NewRun) -> Result<RunRow, String> {
  if !run.ended_at.is_finite() || !run.stores.is_object() || !run.gains.is_array() {
    return Err("Ungültiger Run.".into());
  }
  let conn = db.conn()?;
  add_run(&conn, run).map_err(db_err)
}

#[tauri::command]
pub fn history_list_snapshots(db: State<'_, HistoryDb>) -> Result<Vec<SnapshotRow>, String> {
  let conn = db.conn()?;
  list_snapshots(&conn).map_err(db_err)
}

#[tauri::command]
pub fn history_list_runs(db: State<'_, HistoryDb>) -> Result<Vec<RunRow>, String> {
  let conn = db.conn()?;
  list_runs(&conn).map_err(db_err)
}

#[tauri::command]
pub fn history_clear(db: State<'_, HistoryDb>) -> Result<(), String> {
  let conn = db.conn()?;
  clear(&conn).map_err(db_err)
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;

  fn memory() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    migrate(&conn).unwrap();
    conn
  }

  fn snapshot(at: f64) -> NewSnapshot {
    NewSnapshot {
      at,
      game_version: "1.0".into(),
      entries: json!([{ "wizardId": "fire", "rank": 3, "progress": 42.5 }]),
    }
  }

  #[test]
  fn rang_staende_aelteste_zuerst_neuester_zuletzt() {
    let conn = memory();
    assert_eq!(latest_snapshot(&conn).unwrap(), None);
    let a = add_snapshot(&conn, snapshot(1000.0)).unwrap();
    let b = add_snapshot(&conn, snapshot(2000.0)).unwrap();
    assert!(b.id > a.id);
    assert_eq!(latest_snapshot(&conn).unwrap(), Some(b.clone()));
    assert_eq!(list_snapshots(&conn).unwrap(), vec![a, b]);
  }

  #[test]
  fn runs_behalten_shops_und_zuwachs() {
    let conn = memory();
    let s = add_snapshot(&conn, snapshot(1000.0)).unwrap();
    let run = add_run(
      &conn,
      NewRun {
        ended_at: 1500.0,
        game_version: "1.0".into(),
        stores: json!({ "LevelUp": 4, "NewSpell": 2 }),
        snapshot_id: s.id,
        gains: json!([{ "wizardId": "fire", "gain": 11.75 }]),
      },
    )
    .unwrap();
    assert_eq!(list_runs(&conn).unwrap(), vec![run]);
  }

  #[test]
  fn clear_leert_beide_tabellen() {
    let conn = memory();
    let s = add_snapshot(&conn, snapshot(1000.0)).unwrap();
    add_run(
      &conn,
      NewRun { ended_at: 1.0, game_version: "1.0".into(), stores: json!({}), snapshot_id: s.id, gains: json!([]) },
    )
    .unwrap();
    clear(&conn).unwrap();
    assert!(list_snapshots(&conn).unwrap().is_empty());
    assert!(list_runs(&conn).unwrap().is_empty());
  }

  #[test]
  fn kaputtes_json_wird_null() {
    let conn = memory();
    conn
      .execute("INSERT INTO snapshots (at, game_version, entries) VALUES (1, '1.0', 'kein json')", [])
      .unwrap();
    assert_eq!(latest_snapshot(&conn).unwrap().unwrap().entries, Value::Null);
  }

  #[test]
  fn datei_bleibt_nach_neuem_oeffnen_erhalten() {
    let dir = std::env::temp_dir().join(format!("spellsight-history-{}", std::process::id()));
    let path = dir.join("history.sqlite3");
    {
      let conn = open(&path).unwrap();
      add_snapshot(&conn, snapshot(1000.0)).unwrap();
    }
    {
      let conn = open(&path).unwrap();
      migrate(&conn).unwrap();
      assert_eq!(list_snapshots(&conn).unwrap().len(), 1);
    }
    fs::remove_dir_all(&dir).unwrap();
  }
}