CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY DEFAULT 1,
  password_hash TEXT NOT NULL,
  CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS roadshow (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS slot (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roadshow_id INTEGER NOT NULL REFERENCES roadshow(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 50,
  slot_order INTEGER NOT NULL,
  UNIQUE(roadshow_id, date, slot_order)
);

CREATE TABLE IF NOT EXISTS investor (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roadshow_id INTEGER NOT NULL REFERENCES roadshow(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  institution_name TEXT,
  email TEXT,
  num_attendees INTEGER,
  signed_up INTEGER NOT NULL DEFAULT 0,
  seen_by_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  signed_up_at TEXT
);

CREATE TABLE IF NOT EXISTS attendee (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  investor_id INTEGER NOT NULL REFERENCES investor(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT
);

CREATE TABLE IF NOT EXISTS preference (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  investor_id INTEGER NOT NULL REFERENCES investor(id) ON DELETE CASCADE,
  slot_id INTEGER NOT NULL REFERENCES slot(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 3),
  UNIQUE(investor_id, rank),
  UNIQUE(investor_id, slot_id)
);

CREATE TABLE IF NOT EXISTS assignment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  investor_id INTEGER NOT NULL REFERENCES investor(id) ON DELETE CASCADE,
  slot_id INTEGER NOT NULL REFERENCES slot(id) ON DELETE CASCADE,
  assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(investor_id)
);
