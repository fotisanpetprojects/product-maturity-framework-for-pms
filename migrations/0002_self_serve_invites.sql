PRAGMA foreign_keys=OFF;

CREATE TABLE IF NOT EXISTS invites_new (
  id TEXT PRIMARY KEY,
  team_id TEXT,
  year INTEGER NOT NULL,
  quarter TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  token_version INTEGER NOT NULL DEFAULT 1,
  allow_resubmit INTEGER NOT NULL DEFAULT 0,
  recipient_name TEXT NOT NULL DEFAULT '',
  recipient_email TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  prefill_team_name TEXT NOT NULL DEFAULT '',
  prefill_cluster TEXT NOT NULL DEFAULT '',
  prefill_owner TEXT NOT NULL DEFAULT '',
  self_serve INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_at TEXT,
  last_opened_at TEXT,
  assessment_id TEXT,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL
);

INSERT INTO invites_new (
  id,
  team_id,
  year,
  quarter,
  status,
  token_version,
  allow_resubmit,
  recipient_name,
  recipient_email,
  note,
  prefill_team_name,
  prefill_cluster,
  prefill_owner,
  self_serve,
  created_at,
  updated_at,
  submitted_at,
  last_opened_at,
  assessment_id
)
SELECT
  id,
  team_id,
  year,
  quarter,
  status,
  token_version,
  allow_resubmit,
  recipient_name,
  recipient_email,
  note,
  '',
  '',
  '',
  0,
  created_at,
  updated_at,
  submitted_at,
  last_opened_at,
  assessment_id
FROM invites;

DROP TABLE invites;
ALTER TABLE invites_new RENAME TO invites;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_team_period
ON invites(team_id, year, quarter)
WHERE team_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_invites_status ON invites(status, year, quarter);

PRAGMA foreign_keys=ON;
