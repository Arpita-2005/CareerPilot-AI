import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Single-file SQLite persistence.
 *
 * The platform is a self-contained hackathon MVP: no external database service is
 * required, and the whole data model is created + seeded on first boot.
 * `DATA_DIR` can point at a mounted volume when one is available.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  education_level TEXT NOT NULL DEFAULT 'B.Tech',
  degree TEXT NOT NULL DEFAULT '',
  field_of_study TEXT NOT NULL DEFAULT '',
  year_of_study INTEGER NOT NULL DEFAULT 2,
  weekly_hours INTEGER NOT NULL DEFAULT 10,
  timeline_weeks INTEGER NOT NULL DEFAULT 12,
  target_role_id TEXT,
  goal_status TEXT NOT NULL DEFAULT 'unsure',
  onboarded INTEGER NOT NULL DEFAULT 0,
  public_slug TEXT UNIQUE,
  passport_public INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile_interests (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, interest)
);

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS skill_prereqs (
  skill_id TEXT NOT NULL,
  prereq_id TEXT NOT NULL,
  PRIMARY KEY (skill_id, prereq_id)
);

CREATE TABLE IF NOT EXISTS profile_skills (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  self_rating REAL NOT NULL DEFAULT 0,
  assessed_level REAL,
  evidence REAL NOT NULL DEFAULT 0,
  effective_level REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, skill_id)
);

CREATE TABLE IF NOT EXISTS career_roles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  day_in_life TEXT NOT NULL,
  salary_band TEXT NOT NULL,
  demand TEXT NOT NULL,
  interests TEXT NOT NULL,
  entry_note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS role_skills (
  role_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  importance REAL NOT NULL DEFAULT 3,
  required_level REAL NOT NULL DEFAULT 3,
  is_core INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (role_id, skill_id)
);

CREATE TABLE IF NOT EXISTS assessment_items (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL,
  prompt TEXT NOT NULL,
  options TEXT NOT NULL,
  answer_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  difficulty INTEGER NOT NULL DEFAULT 2
);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  level_estimate REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gap_analyses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  readiness REAL NOT NULL,
  existing TEXT NOT NULL,
  gaps TEXT NOT NULL,
  identified_gap TEXT NOT NULL,
  next_step TEXT NOT NULL,
  narrative TEXT NOT NULL DEFAULT '',
  generated_by TEXT NOT NULL DEFAULT 'rules',
  model TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roadmaps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  gap_id TEXT,
  weekly_hours INTEGER NOT NULL,
  timeline_weeks INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  generated_by TEXT NOT NULL DEFAULT 'rules',
  model TEXT NOT NULL DEFAULT '',
  rationale TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS phases (
  id TEXT PRIMARY KEY,
  roadmap_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  title TEXT NOT NULL,
  week_start INTEGER NOT NULL,
  week_end INTEGER NOT NULL,
  focus TEXT NOT NULL,
  objective TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  roadmap_id TEXT NOT NULL,
  phase_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  skill_id TEXT,
  est_hours REAL NOT NULL DEFAULT 2,
  resource_title TEXT NOT NULL DEFAULT '',
  resource_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo',
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY,
  roadmap_id TEXT NOT NULL,
  phase_id TEXT NOT NULL,
  title TEXT NOT NULL,
  criteria TEXT NOT NULL,
  achieved_at TEXT
);

CREATE TABLE IF NOT EXISTS roadmap_revisions (
  id TEXT PRIMARY KEY,
  roadmap_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  diff TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 2,
  skills TEXT NOT NULL,
  deliverables TEXT NOT NULL,
  rubric TEXT NOT NULL,
  est_hours INTEGER NOT NULL DEFAULT 10,
  portfolio_blurb TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS project_recs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  rationale TEXT NOT NULL,
  gap_skills TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'suggested',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 2,
  is_free INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS progress_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  label TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coach_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  citations TEXT NOT NULL DEFAULT '[]',
  generated_by TEXT NOT NULL DEFAULT 'rules',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS interview_questions (
  id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  type TEXT NOT NULL,
  prompt TEXT NOT NULL,
  rubric TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 2
);

CREATE TABLE IF NOT EXISTS interview_practice (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  answer TEXT NOT NULL,
  feedback TEXT NOT NULL,
  score REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  feature TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  why TEXT NOT NULL DEFAULT '',
  proof TEXT NOT NULL DEFAULT '',
  generated_by TEXT NOT NULL DEFAULT 'rules',
  model TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profile_skills_user ON profile_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_role_skills_role ON role_skills(role_id);
CREATE INDEX IF NOT EXISTS idx_assessment_skill ON assessment_items(skill_id);
CREATE INDEX IF NOT EXISTS idx_resources_skill ON resources(skill_id);
CREATE INDEX IF NOT EXISTS idx_phases_roadmap ON phases(roadmap_id);
CREATE INDEX IF NOT EXISTS idx_tasks_roadmap ON tasks(roadmap_id);
CREATE INDEX IF NOT EXISTS idx_tasks_phase ON tasks(phase_id);
CREATE INDEX IF NOT EXISTS idx_milestones_roadmap ON milestones(roadmap_id);
CREATE INDEX IF NOT EXISTS idx_project_recs_user ON project_recs(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress_events(user_id);
CREATE INDEX IF NOT EXISTS idx_gap_user ON gap_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON roadmaps(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_coach_user ON coach_messages(user_id);
`;

declare global {
  // eslint-disable-next-line no-var
  var __careerpilotDb: Database.Database | undefined;
}

function resolveDataDir(): string {
  const candidates = [
    process.env.DATA_DIR,
    path.join(process.cwd(), ".data"),
    path.join("/tmp", "careerpilot"),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      continue;
    }
  }
  return "/tmp";
}

function openDatabase(): Database.Database {
  const dir = resolveDataDir();
  const database = new Database(path.join(dir, "careerpilot.db"));
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(SCHEMA);
  return database;
}

export const db: Database.Database = globalThis.__careerpilotDb ?? (globalThis.__careerpilotDb = openDatabase());

export type Row = Record<string, unknown>;

export function all<T = Row>(sql: string, params: unknown[] = []): T[] {
  return db.prepare(sql).all(...(params as never[])) as T[];
}

export function one<T = Row>(sql: string, params: unknown[] = []): T | undefined {
  return db.prepare(sql).get(...(params as never[])) as T | undefined;
}

export function run(sql: string, params: unknown[] = []): Database.RunResult {
  return db.prepare(sql).run(...(params as never[]));
}

export function tx<T>(fn: () => T): T {
  return db.transaction(fn)();
}

export const uid = (prefix: string) => `${prefix}_${crypto.randomBytes(9).toString("hex")}`;
export const nowIso = () => new Date().toISOString();

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
