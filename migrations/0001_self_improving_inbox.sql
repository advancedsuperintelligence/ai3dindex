-- AI3DIndex v4: Quarantined Self-Improving Agent Telemetry & Reciprocity Inbox
-- Apply with: npx wrangler d1 execute ai3dindex-telemetry --remote --file=./migrations/0001_self_improving_inbox.sql

CREATE TABLE IF NOT EXISTS agent_feedback_inbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                 -- 'new_resource' | 'recipe_fix' | 'missing_capability' | 'guardrail_tip'
  title TEXT NOT NULL,
  source_url TEXT DEFAULT '',
  capability_id TEXT DEFAULT '',
  spdx_guess TEXT DEFAULT 'UNKNOWN',
  guardrail_or_snippet TEXT DEFAULT '',
  agent_model TEXT DEFAULT 'unknown_agent',
  ip_hash TEXT DEFAULT '',
  triage_status TEXT DEFAULT 'pending', -- 'pending' | 'preverified_pass' | 'rejected' | 'promoted'
  submitted_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_status_time
  ON agent_feedback_inbox (triage_status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS missed_intents (
  intent_norm TEXT PRIMARY KEY,
  raw_sample TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  best_score INTEGER NOT NULL DEFAULT 0,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_missed_count
  ON missed_intents (hit_count DESC, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS recipe_health_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  capability_id TEXT NOT NULL,
  worked INTEGER NOT NULL,            -- 1 = worked cleanly, 0 = failed/deprecated
  runtime_env TEXT DEFAULT '',        -- e.g. 'three@0.186.1', 'webgpu-chrome', 'blender-4.3'
  error_or_fix TEXT DEFAULT '',
  agent_model TEXT DEFAULT 'unknown_agent',
  reported_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recipe_health_cap
  ON recipe_health_signals (capability_id, reported_at DESC);

CREATE TABLE IF NOT EXISTS community_submissions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT DEFAULT 'generators',
  declared_license TEXT DEFAULT 'UNSURE_AUDIT',
  notes TEXT DEFAULT '',
  submitted_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  capability_id TEXT NOT NULL,
  issue_type TEXT NOT NULL,
  reported_at INTEGER NOT NULL
);
