const path = require('path');
const Database = require('better-sqlite3');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'exams.sqlite');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      duration_minutes INTEGER NOT NULL DEFAULT 40,
      max_violations INTEGER NOT NULL DEFAULT 1,
      is_open INTEGER NOT NULL DEFAULT 1,
      sections_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      section_id TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 0,
      question_type TEXT NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL DEFAULT '',
      code_snippet TEXT DEFAULT '',
      points REAL NOT NULL DEFAULT 0,
      student_config_json TEXT NOT NULL DEFAULT '{}',
      grading_config_json TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      session_id INTEGER DEFAULT NULL,
      exam_version INTEGER NOT NULL DEFAULT 1,
      student_name TEXT NOT NULL,
      student_id_number TEXT NOT NULL,
      student_email TEXT DEFAULT '',
      attempt_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'active',
      started_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      submitted_at INTEGER,
      violations_count INTEGER NOT NULL DEFAULT 0,
      disqualification_reason TEXT DEFAULT '',
      answers_json TEXT NOT NULL DEFAULT '{}',
      grading_details_json TEXT DEFAULT '{}',
      section_scores_json TEXT DEFAULT '{}',
      auto_score REAL NOT NULL DEFAULT 0,
      manual_score_adjust REAL NOT NULL DEFAULT 0,
      total_score REAL NOT NULL DEFAULT 0,
      needs_manual_review INTEGER NOT NULL DEFAULT 0,
      extension_requested INTEGER NOT NULL DEFAULT 0,
      extension_granted_minutes INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS violations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL,
      violation_type TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_attempts_exam ON attempts(exam_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_exam_student ON attempts(exam_id, student_id_number);
  `);

  // Safe migration for existing DBs created before removing sessions
  const examCols = db.prepare("PRAGMA table_info('exams')").all().map((c) => c.name);
  if (!examCols.includes('is_open')) {
    db.exec('ALTER TABLE exams ADD COLUMN is_open INTEGER NOT NULL DEFAULT 1;');
  }

  const attemptCols = db.prepare("PRAGMA table_info('attempts')").all();
  if (!attemptCols.some((c) => c.name === 'student_email')) {
    db.exec("ALTER TABLE attempts ADD COLUMN student_email TEXT DEFAULT '';");
  }
  if (!attemptCols.some((c) => c.name === 'exam_version')) {
    db.exec('ALTER TABLE attempts ADD COLUMN exam_version INTEGER NOT NULL DEFAULT 1;');
  }
  if (!attemptCols.some((c) => c.name === 'extension_requested')) {
    db.exec('ALTER TABLE attempts ADD COLUMN extension_requested INTEGER NOT NULL DEFAULT 0;');
  }
  if (!attemptCols.some((c) => c.name === 'extension_granted_minutes')) {
    db.exec('ALTER TABLE attempts ADD COLUMN extension_granted_minutes INTEGER NOT NULL DEFAULT 0;');
  }
  const sessionCol = attemptCols.find((c) => c.name === 'session_id');
  if (sessionCol && sessionCol.notnull === 1) {
    // Migrate attempts table so session_id is nullable and has no foreign key requirement on class_sessions
    db.pragma('foreign_keys = OFF');
    db.exec(`
      CREATE TABLE attempts_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        session_id INTEGER DEFAULT NULL,
        student_name TEXT NOT NULL,
        student_id_number TEXT NOT NULL,
        attempt_token TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'active',
        started_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        submitted_at INTEGER,
        violations_count INTEGER NOT NULL DEFAULT 0,
        disqualification_reason TEXT DEFAULT '',
        answers_json TEXT NOT NULL DEFAULT '{}',
        grading_details_json TEXT DEFAULT '{}',
        section_scores_json TEXT DEFAULT '{}',
        auto_score REAL NOT NULL DEFAULT 0,
        manual_score_adjust REAL NOT NULL DEFAULT 0,
        total_score REAL NOT NULL DEFAULT 0,
        needs_manual_review INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
      );
      INSERT INTO attempts_new (
        id, exam_id, session_id, student_name, student_id_number, attempt_token,
        status, started_at, expires_at, submitted_at, violations_count,
        disqualification_reason, answers_json, grading_details_json,
        section_scores_json, auto_score, manual_score_adjust, total_score, needs_manual_review
      )
      SELECT
        id, exam_id, session_id, student_name, student_id_number, attempt_token,
        status, started_at, expires_at, submitted_at, violations_count,
        disqualification_reason, answers_json, grading_details_json,
        section_scores_json, auto_score, manual_score_adjust, total_score, needs_manual_review
      FROM attempts;
      DROP TABLE attempts;
      ALTER TABLE attempts_new RENAME TO attempts;
      CREATE INDEX IF NOT EXISTS idx_attempts_exam ON attempts(exam_id);
      CREATE INDEX IF NOT EXISTS idx_attempts_exam_student ON attempts(exam_id, student_id_number);
    `);
    db.pragma('foreign_keys = ON');
  }
}

initDb();

module.exports = {
  db,
  initDb
};
