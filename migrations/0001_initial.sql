CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cluster TEXT NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  year INTEGER NOT NULL,
  quarter TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  token_version INTEGER NOT NULL DEFAULT 1,
  allow_resubmit INTEGER NOT NULL DEFAULT 0,
  recipient_name TEXT NOT NULL DEFAULT '',
  recipient_email TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_at TEXT,
  last_opened_at TEXT,
  assessment_id TEXT,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  invite_id TEXT,
  team_id TEXT NOT NULL,
  cluster TEXT NOT NULL,
  year INTEGER NOT NULL,
  quarter TEXT NOT NULL,
  questionnaire_version TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  answers_json TEXT NOT NULL,
  guidance_json TEXT NOT NULL,
  submitted_by_name TEXT NOT NULL DEFAULT '',
  submitted_by_email TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (invite_id) REFERENCES invites(id) ON DELETE SET NULL,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_team_period ON invites(team_id, year, quarter);
CREATE UNIQUE INDEX IF NOT EXISTS idx_assessments_team_period ON assessments(team_id, year, quarter);
CREATE INDEX IF NOT EXISTS idx_assessments_period ON assessments(year, quarter);
CREATE INDEX IF NOT EXISTS idx_invites_status ON invites(status, year, quarter);
