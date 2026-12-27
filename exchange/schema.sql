-- What the Exchange remembers. No names, addresses or passwords of people: a maker is a key.
CREATE TABLE IF NOT EXISTS makers (
  id TEXT PRIMARY KEY,           -- the first half of the hash of the public key
  key TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  blocked INTEGER NOT NULL DEFAULT 0,
  made INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  maker TEXT NOT NULL REFERENCES makers(id),
  uid TEXT NOT NULL,             -- the mark that the thing has in every library
  kind TEXT NOT NULL,
  kinds TEXT NOT NULL,           -- every kind that is in it, " world shader "
  name TEXT NOT NULL,
  by TEXT NOT NULL,
  licence TEXT NOT NULL,
  credit TEXT NOT NULL,
  about TEXT NOT NULL,
  how TEXT NOT NULL,
  tags TEXT NOT NULL,            -- " dark slow "
  version TEXT NOT NULL,
  revision INTEGER NOT NULL,     -- goes up by one with each version
  bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  detail TEXT NOT NULL,          -- JSON: what it needs, what is in it, what has code
  origin TEXT,                   -- the entry here that it was made from
  origins TEXT NOT NULL,         -- JSON: who else is in it
  seek TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open',  -- open, held, withdrawn or removed
  why TEXT NOT NULL DEFAULT '',
  made INTEGER NOT NULL,
  changed INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS entries_own ON entries(maker, uid);
CREATE INDEX IF NOT EXISTS entries_new ON entries(state, changed DESC);
CREATE TABLE IF NOT EXISTS versions (
  entry TEXT NOT NULL REFERENCES entries(id),
  revision INTEGER NOT NULL,
  version TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  licence TEXT NOT NULL,
  made INTEGER NOT NULL,
  PRIMARY KEY (entry, revision)
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  entry TEXT NOT NULL REFERENCES entries(id),
  reason TEXT NOT NULL,
  words TEXT NOT NULL,
  who TEXT NOT NULL,             -- a salted hash, only to count one person once
  made INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS reports_once ON reports(entry, who);
CREATE TABLE IF NOT EXISTS acts (
  -- What a key or an address has done lately, so that nobody can fill the place, and so that a signed request works once.
  what TEXT NOT NULL,
  who TEXT NOT NULL,
  made INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS acts_who ON acts(what, who, made);
CREATE TABLE IF NOT EXISTS log (
  made INTEGER NOT NULL,
  who TEXT NOT NULL,
  did TEXT NOT NULL,
  entry TEXT NOT NULL,
  why TEXT NOT NULL
);
