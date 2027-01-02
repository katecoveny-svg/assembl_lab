-- The D1 database "assembl-enquiries" behind agency-home/worker.js. Run once (2 January 2027).
CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, at TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, sent_at TEXT, tries INTEGER NOT NULL DEFAULT 0, problem TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS enquiries_at ON enquiries (at);
CREATE TABLE IF NOT EXISTS state (k TEXT PRIMARY KEY, v TEXT NOT NULL);
