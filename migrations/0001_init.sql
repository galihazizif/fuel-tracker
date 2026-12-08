-- FuelTrack schema: users, sessions, and per-user tracking data.
-- All record ids are client-generated; (id, user_id) keeps users isolated
-- even if two clients ever pick the same id.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  initial_odo_km REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);

CREATE TABLE IF NOT EXISTS logs (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  vehicle_id TEXT NOT NULL,
  date TEXT NOT NULL,
  odo_km REAL NOT NULL,
  liters REAL NOT NULL,
  cost REAL NOT NULL,
  is_full_tank INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_logs_user_vehicle ON logs(user_id, vehicle_id);
CREATE INDEX IF NOT EXISTS idx_logs_user_updated ON logs(user_id, updated_at);

CREATE TABLE IF NOT EXISTS settings (
  user_id TEXT PRIMARY KEY,
  unit_system TEXT NOT NULL DEFAULT 'metric',
  currency TEXT NOT NULL DEFAULT 'IDR',
  updated_at TEXT NOT NULL
);
