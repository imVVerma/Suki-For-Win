use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;
use tauri::State;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DictationEntry {
    pub id: i64,
    pub timestamp: String,
    pub raw_text: String,
    pub polished_text: String,
    pub active_app: String,
    pub duration_sec: f64,
    pub word_count: i64,
}

pub fn init_db(db_path: &Path) -> Result<Connection> {
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS dictations (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
             raw_text TEXT NOT NULL,
             polished_text TEXT NOT NULL,
             active_app TEXT NOT NULL,
             duration_sec REAL DEFAULT 0.0,
             word_count INTEGER DEFAULT 0
         );",
    )?;
    Ok(conn)
}

#[tauri::command]
pub fn insert_dictation(
    db: State<'_, Mutex<Connection>>,
    raw_text: String,
    polished_text: String,
    active_app: String,
    duration_sec: f64,
) -> Result<(), String> {
    let word_count = polished_text.split_whitespace().count() as i64;
    let conn = db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO dictations (raw_text, polished_text, active_app, duration_sec, word_count)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![raw_text, polished_text, active_app, duration_sec, word_count],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_recent_dictations(
    db: State<'_, Mutex<Connection>>,
) -> Result<Vec<DictationEntry>, String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    query_recent_dictations(&conn)
}

pub fn query_recent_dictations(conn: &Connection) -> Result<Vec<DictationEntry>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, timestamp, raw_text, polished_text, active_app, duration_sec, word_count
             FROM dictations
             ORDER BY id DESC
             LIMIT 1000",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(DictationEntry {
                id: row.get(0)?,
                timestamp: row.get(1)?,
                raw_text: row.get(2)?,
                polished_text: row.get(3)?,
                active_app: row.get(4)?,
                duration_sec: row.get(5)?,
                word_count: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut entries = Vec::new();
    for row_res in rows {
        let entry = row_res.map_err(|e| e.to_string())?;
        entries.push(entry);
    }
    Ok(entries)
}

#[tauri::command]
pub fn get_all_dictations_for_analytics(
    db: State<'_, Mutex<Connection>>,
) -> Result<Vec<DictationEntry>, String> {
    get_recent_dictations(db)
}

#[tauri::command]
pub fn get_today_dictations(
    db: State<'_, Mutex<Connection>>,
) -> Result<Vec<DictationEntry>, String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    query_today_dictations(&conn)
}

pub fn query_today_dictations(conn: &Connection) -> Result<Vec<DictationEntry>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, timestamp, raw_text, polished_text, active_app, duration_sec, word_count
             FROM dictations
             WHERE date(timestamp, 'localtime') = date('now', 'localtime')
             ORDER BY id DESC
             LIMIT 500",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(DictationEntry {
                id: row.get(0)?,
                timestamp: row.get(1)?,
                raw_text: row.get(2)?,
                polished_text: row.get(3)?,
                active_app: row.get(4)?,
                duration_sec: row.get(5)?,
                word_count: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut entries = Vec::new();
    for row_res in rows {
        let entry = row_res.map_err(|e| e.to_string())?;
        entries.push(entry);
    }
    Ok(entries)
}

#[tauri::command]
pub fn delete_dictation(
    db: State<'_, Mutex<Connection>>,
    id: i64,
) -> Result<(), String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    delete_dictation_by_id(&conn, id)
}

pub fn delete_dictation_by_id(conn: &Connection, id: i64) -> Result<(), String> {
    conn.execute("DELETE FROM dictations WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn clear_all_dictations(
    db: State<'_, Mutex<Connection>>,
) -> Result<(), String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    clear_all_dictation_rows(&conn)
}

pub fn clear_all_dictation_rows(conn: &Connection) -> Result<(), String> {
    conn.execute("DELETE FROM dictations", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn clean_old_dictations(
    db: State<'_, Mutex<Connection>>,
    retention_days: i64,
) -> Result<usize, String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    clean_dictations_older_than(&conn, retention_days)
}

pub fn clean_dictations_older_than(conn: &Connection, retention_days: i64) -> Result<usize, String> {
    if retention_days <= 0 {
        return Ok(0); // 0 or negative means infinite retention (never delete)
    }
    let modifier = format!("-{} days", retention_days);
    let deleted = conn
        .execute(
            "DELETE FROM dictations WHERE datetime(timestamp, 'localtime') < datetime('now', 'localtime', ?1)",
            params![modifier],
        )
        .map_err(|e| e.to_string())?;
    Ok(deleted)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE dictations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                raw_text TEXT NOT NULL,
                polished_text TEXT NOT NULL,
                active_app TEXT NOT NULL,
                duration_sec REAL DEFAULT 0.0,
                word_count INTEGER DEFAULT 0
            );",
        )
        .unwrap();
        conn
    }

    #[test]
    fn test_today_dictations_near_local_midnight() {
        let conn = setup_test_db();

        // Calculate UTC timestamp just before local midnight today (23:59:59 localtime converted to UTC)
        // In SQLite: datetime('now', 'localtime', 'start of day', '+23 hours', '+59 minutes', '+59 seconds', 'utc')
        conn.execute(
            "INSERT INTO dictations (timestamp, raw_text, polished_text, active_app, duration_sec, word_count)
             VALUES (datetime('now', 'localtime', 'start of day', '+23 hours', '+59 minutes', '+59 seconds', 'utc'),
                     'Near midnight test', 'Near midnight test', 'TestApp', 2.0, 3)",
            [],
        )
        .unwrap();

        // Insert a record from yesterday in local time
        conn.execute(
            "INSERT INTO dictations (timestamp, raw_text, polished_text, active_app, duration_sec, word_count)
             VALUES (datetime('now', 'localtime', 'start of day', '-1 hour', 'utc'),
                     'Yesterday test', 'Yesterday test', 'TestApp', 2.0, 2)",
            [],
        )
        .unwrap();

        let today_entries = query_today_dictations(&conn).unwrap();
        assert_eq!(today_entries.len(), 1);
        assert_eq!(today_entries[0].raw_text, "Near midnight test");

        let all_entries = query_recent_dictations(&conn).unwrap();
        assert_eq!(all_entries.len(), 2);
    }

    #[test]
    fn test_delete_and_clear_dictations() {
        let conn = setup_test_db();
        conn.execute(
            "INSERT INTO dictations (raw_text, polished_text, active_app) VALUES ('one', 'one', 'app')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO dictations (raw_text, polished_text, active_app) VALUES ('two', 'two', 'app')",
            [],
        )
        .unwrap();

        let entries = query_recent_dictations(&conn).unwrap();
        assert_eq!(entries.len(), 2);

        // Delete first entry by id
        delete_dictation_by_id(&conn, entries[0].id).unwrap();
        let remaining = query_recent_dictations(&conn).unwrap();
        assert_eq!(remaining.len(), 1);
        assert_eq!(remaining[0].raw_text, "one");

        // Clear all entries
        clear_all_dictation_rows(&conn).unwrap();
        let empty = query_recent_dictations(&conn).unwrap();
        assert_eq!(empty.len(), 0);
    }

    #[test]
    fn test_retention_cleanup() {
        let conn = setup_test_db();
        // Insert 1 entry from 10 days ago and 1 entry from today
        conn.execute(
            "INSERT INTO dictations (timestamp, raw_text, polished_text, active_app)
             VALUES (datetime('now', 'localtime', '-10 days'), 'old', 'old', 'app')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO dictations (timestamp, raw_text, polished_text, active_app)
             VALUES (datetime('now', 'localtime'), 'recent', 'recent', 'app')",
            [],
        )
        .unwrap();

        // Retention of 7 days should purge the 10-day-old entry
        let deleted = clean_dictations_older_than(&conn, 7).unwrap();
        assert_eq!(deleted, 1);

        let entries = query_recent_dictations(&conn).unwrap();
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].raw_text, "recent");
    }
}

