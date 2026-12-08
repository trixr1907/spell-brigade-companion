//! SQLite-Persistenz für Live-Run-Autopsie-Daten (Meilenstein 5).
//!
//! Schema-Migration 2: Tabelle `live_runs` wird beim ersten Öffnen angelegt.
//! Die bestehenden Tabellen `snapshots` und `runs` bleiben unberührt.

use rusqlite::{params, Connection, Row};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::State;

use crate::history::HistoryDb;

/* ------------------------------------------------------------------ */
/* Typen                                                               */
/* ------------------------------------------------------------------ */

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewLiveRun {
  pub started_at: f64,
  pub ended_at: f64,
  pub game_version: String,
  pub map: Option<String>,
  pub wizard: Option<String>,
  pub waves_reached: Option<i64>,
  pub end_reason: Option<String>,
  pub run_state: Option<String>,
  pub party_dps: f64,
  pub total_damage: f64,
  /// JSON-Array von RunPlayer
  pub players: Value,
  /// JSON-Array von FriendlyFireEntry
  pub friendly_fire: Value,
  /// JSON-Array von DraftChoice
  pub draft_history: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveRunRecord {
  pub id: i64,
  pub started_at: f64,
  pub ended_at: f64,
  pub duration_sec: f64,
  pub game_version: String,
  pub map: Option<String>,
  pub wizard: Option<String>,
  pub waves_reached: Option<i64>,
  pub end_reason: Option<String>,
  pub run_state: Option<String>,
  pub party_dps: f64,
  pub total_damage: f64,
  pub players: Value,
  pub friendly_fire: Value,
  pub draft_history: Value,
}

/* ------------------------------------------------------------------ */
/* Schema-Migration (wird von history::migrate aufgerufen)            */
/* ------------------------------------------------------------------ */

/// Legt die `live_runs`-Tabelle an, falls sie noch nicht existiert.
pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
  conn.execute_batch(
    "CREATE TABLE IF NOT EXISTS live_runs (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at    REAL    NOT NULL,
      ended_at      REAL    NOT NULL,
      duration_sec  REAL    NOT NULL,
      game_version  TEXT    NOT NULL,
      map           TEXT,
      wizard        TEXT,
      waves_reached INTEGER,
      end_reason    TEXT,
      run_state     TEXT,
      party_dps     REAL    NOT NULL DEFAULT 0,
      total_damage  REAL    NOT NULL DEFAULT 0,
      players       TEXT    NOT NULL DEFAULT '[]',
      friendly_fire TEXT    NOT NULL DEFAULT '[]',
      draft_history TEXT    NOT NULL DEFAULT '[]'
    );
    CREATE INDEX IF NOT EXISTS live_runs_ended_at ON live_runs (ended_at DESC);",
  )
}

/* ------------------------------------------------------------------ */
/* Interne Hilfsfunktionen                                             */
/* ------------------------------------------------------------------ */

fn parse_json(raw: &str) -> Value {
  serde_json::from_str(raw).unwrap_or(Value::Array(vec![]))
}

fn live_run_row(row: &Row<'_>) -> rusqlite::Result<LiveRunRecord> {
  let players_raw: String = row.get(12)?;
  let ff_raw: String = row.get(13)?;
  let draft_raw: String = row.get(14)?;
  Ok(LiveRunRecord {
    id: row.get(0)?,
    started_at: row.get(1)?,
    ended_at: row.get(2)?,
    duration_sec: row.get(3)?,
    game_version: row.get(4)?,
    map: row.get(5)?,
    wizard: row.get(6)?,
    waves_reached: row.get(7)?,
    end_reason: row.get(8)?,
    run_state: row.get(9)?,
    party_dps: row.get(10)?,
    total_damage: row.get(11)?,
    players: parse_json(&players_raw),
    friendly_fire: parse_json(&ff_raw),
    draft_history: parse_json(&draft_raw),
  })
}

/* ------------------------------------------------------------------ */
/* Tauri-Commands                                                      */
/* ------------------------------------------------------------------ */

/// Speichert einen abgeschlossenen Run; gibt die neue ID zurück.
#[tauri::command]
pub fn live_run_save(db: State<'_, HistoryDb>, run: NewLiveRun) -> Result<i64, String> {
  let conn = db.conn()?;
  insert_run(&conn, &run)
}

/// Schreibt einen Run in `live_runs`; genutzt von `live_run_save` und den Tests.
fn insert_run(conn: &Connection, run: &NewLiveRun) -> Result<i64, String> {
  let duration = run.ended_at - run.started_at;
  conn
    .execute(
      "INSERT INTO live_runs
        (started_at, ended_at, duration_sec, game_version, map, wizard,
         waves_reached, end_reason, run_state, party_dps, total_damage,
         players, friendly_fire, draft_history)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)",
      params![
        run.started_at,
        run.ended_at,
        duration,
        run.game_version,
        run.map,
        run.wizard,
        run.waves_reached,
        run.end_reason,
        run.run_state,
        run.party_dps,
        run.total_damage,
        run.players.to_string(),
        run.friendly_fire.to_string(),
        run.draft_history.to_string(),
      ],
    )
    .map_err(|e| e.to_string())?;
  Ok(conn.last_insert_rowid())
}

/// Gibt die letzten `limit` Runs zurück (neueste zuerst).
#[tauri::command]
pub fn live_run_list(db: State<'_, HistoryDb>, limit: i64) -> Result<Vec<LiveRunRecord>, String> {
  let conn = db.conn()?;
  list_runs(&conn, limit)
}

/// Liest die letzten `limit` Runs (neueste zuerst, 1..=500); genutzt von `live_run_list` und den Tests.
fn list_runs(conn: &Connection, limit: i64) -> Result<Vec<LiveRunRecord>, String> {
  let mut stmt = conn
    .prepare(
      "SELECT id, started_at, ended_at, duration_sec, game_version, map, wizard,
              waves_reached, end_reason, run_state, party_dps, total_damage,
              players, friendly_fire, draft_history
       FROM live_runs ORDER BY ended_at DESC LIMIT ?1",
    )
    .map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map(params![limit.max(1).min(500)], live_run_row)
    .map_err(|e| e.to_string())?;
  let mut result = Vec::new();
  for row in rows {
    result.push(row.map_err(|e| e.to_string())?);
  }
  Ok(result)
}

/// Löscht einen Run nach ID.
#[tauri::command]
pub fn live_run_delete(db: State<'_, HistoryDb>, id: i64) -> Result<(), String> {
  let conn = db.conn()?;
  conn
    .execute("DELETE FROM live_runs WHERE id = ?1", params![id])
    .map_err(|e| e.to_string())?;
  Ok(())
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

  fn run(started_at: f64, ended_at: f64) -> NewLiveRun {
    NewLiveRun {
      started_at,
      ended_at,
      game_version: "1.0.2.16727".into(),
      map: Some("MockMap".into()),
      wizard: None,
      waves_reached: Some(7),
      end_reason: Some("victory".into()),
      run_state: None,
      party_dps: 412.5,
      total_damage: 24750.0,
      players: json!([{ "id": "1", "name": "Mock-Alpha", "status": "alive", "revivesPerformed": 0,
                        "spells": [], "totalDamage": 24750.0, "dps": 412.5 }]),
      friendly_fire: json!([{ "sourceId": "1", "targetId": "2", "amount": 30.0, "spellElement": "Fire" }]),
      draft_history: json!([{ "storeType": "Improvement", "chosenTitle": "t", "chosenElement": null }]),
    }
  }

  #[test]
  fn migration_ist_idempotent() {
    let conn = memory();
    migrate(&conn).unwrap();
    assert!(list_runs(&conn, 10).unwrap().is_empty());
  }

  #[test]
  fn run_roundtrip_behaelt_summen_und_json() {
    let conn = memory();
    let id = insert_run(&conn, &run(1000.0, 1060.0)).unwrap();
    let rows = list_runs(&conn, 10).unwrap();
    assert_eq!(rows.len(), 1);
    let r = &rows[0];
    assert_eq!(r.id, id);
    assert_eq!(r.duration_sec, 60.0);
    assert_eq!(r.party_dps, 412.5);
    assert_eq!(r.total_damage, 24750.0);
    assert_eq!(r.map.as_deref(), Some("MockMap"));
    assert_eq!(r.wizard, None);
    assert_eq!(r.waves_reached, Some(7));
    assert_eq!(r.players[0]["name"], "Mock-Alpha");
    assert_eq!(r.friendly_fire[0]["amount"], 30.0);
    assert_eq!(r.draft_history[0]["storeType"], "Improvement");
  }

  #[test]
  fn liste_neueste_zuerst_und_limit_begrenzt() {
    let conn = memory();
    let a = insert_run(&conn, &run(0.0, 100.0)).unwrap();
    let b = insert_run(&conn, &run(0.0, 300.0)).unwrap();
    let c = insert_run(&conn, &run(0.0, 200.0)).unwrap();
    let ids: Vec<i64> = list_runs(&conn, 10).unwrap().iter().map(|r| r.id).collect();
    assert_eq!(ids, vec![b, c, a]);
    // limit < 1 wird auf 1 angehoben
    assert_eq!(list_runs(&conn, 0).unwrap().len(), 1);
  }
}