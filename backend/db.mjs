import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT NOT NULL, display_name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','teacher')), password_hash TEXT, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS platform_tokens(user_id TEXT PRIMARY KEY REFERENCES users(id), sealed TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS logins(id INTEGER PRIMARY KEY, user_id TEXT REFERENCES users(id), at INTEGER NOT NULL, method TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), started_at INTEGER NOT NULL, active_step TEXT, last_tick INTEGER, PRIMARY KEY(id,user_id));
    CREATE TABLE IF NOT EXISTS learning_steps(attempt_id TEXT NOT NULL, user_id TEXT NOT NULL, step_id TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, elapsed_ms INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(attempt_id,user_id,step_id));
    CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), attempt_id TEXT NOT NULL, kind TEXT NOT NULL, step_id TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), attempt_id TEXT NOT NULL, snapshot TEXT NOT NULL, submitted_at INTEGER NOT NULL, UNIQUE(user_id,attempt_id));
    CREATE TABLE IF NOT EXISTS grades(id INTEGER PRIMARY KEY, submission_id TEXT NOT NULL UNIQUE REFERENCES submissions(id), teacher_id TEXT NOT NULL REFERENCES users(id), data TEXT NOT NULL, graded_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox(submission_id TEXT PRIMARY KEY REFERENCES submissions(id), state TEXT NOT NULL, payload TEXT NOT NULL, result_receipt TEXT, report_receipt TEXT, last_error TEXT, updated_at INTEGER NOT NULL, lease_until INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, subject_id TEXT NOT NULL, at INTEGER NOT NULL);
    PRAGMA user_version=1;`);
  return {
    raw: db,
    get: (sql, ...args) => db.prepare(sql).get(...args),
    all: (sql, ...args) => db.prepare(sql).all(...args),
    run: (sql, ...args) => db.prepare(sql).run(...args),
    transaction(fn) { db.exec('BEGIN IMMEDIATE'); try { const result = fn(); db.exec('COMMIT'); return result; } catch (error) { db.exec('ROLLBACK'); throw error; } },
    close: () => db.close()
  };
}
