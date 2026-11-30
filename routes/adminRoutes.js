const express = require('express');
const { db } = require('../db/database');
const { checkPythonStatus, runPythonCode } = require('../utils/pythonRunner');
const { getNetworkAccessInfo } = require('../utils/networkTunnel');
const { syncExamShortcuts } = require('../utils/shortcutSync');
const { gradeExamAttempt } = require('../utils/grader');
const {
  computeExamStatistics,
  buildPrintableStatsHtml,
  buildStatsCsv
} = require('../utils/statsCalculator');
const {
  computeExamCollusionMatrix,
  buildPrintableCollusionHtml,
  buildCollusionCsv
} = require('../utils/collusionDetector');

const router = express.Router();

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || 'admin123';
}

router.post('/login', (req, res) => {
  const password = String(req.body.password || '');
  if (password !== getAdminPassword()) {
    return res.status(401).json({ error: 'סיסמת מרצה שגויה.' });
  }
  res.json({ ok: true, message: 'התחברת בהצלחה.' });
});

router.use((req, res, next) => {
  const provided = req.headers['x-admin-password'] || req.query.adminPassword;
  if (!provided || provided !== getAdminPassword()) {
    return res.status(401).json({ error: 'גישה נדחתה: נדרשת סיסמת מרצה.' });
  }
  next();
});

router.get('/system-status', async (req, res) => {
  const force = req.query.refresh === '1';
  const pythonStatus = await checkPythonStatus(force);
  const examsCount = db.prepare('SELECT COUNT(*) as c FROM exams').get().c;
  const attemptsCount = db.prepare('SELECT COUNT(*) as c FROM attempts').get().c;
  const port = parseInt(process.env.PORT || '3000', 10);

  res.json({
    python: pythonStatus,
    network: getNetworkAccessInfo(port),
    counts: {
      exams: examsCount,
      attempts: attemptsCount
    }
  });
});

router.post('/test-python', async (req, res) => {
  const code = String(req.body.code || '');
  const stdin = String(req.body.stdin || '');
  const result = await runPythonCode(code, stdin);
  res.json(result);
});

/**
 * GET /api/admin/smtp-settings
 * Returns the currently configured sender email settings.
 */
router.get('/smtp-settings', (req, res) => {
  const getVal = (k) => {
    const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k);
    return r ? r.value : '';
  };
  const smtpUser = getVal('smtp_user') || process.env.SMTP_USER || '';
  const smtpPass = getVal('smtp_pass') || process.env.SMTP_PASS || '';
  const smtpHost = getVal('smtp_host') || process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = getVal('smtp_port') || process.env.SMTP_PORT || '465';

  res.json({
    smtp_user: smtpUser,
    smtp_host: smtpHost,
    smtp_port: smtpPort,
    has_password: Boolean(smtpPass && smtpPass.trim().length > 0)
  });
});

/**
 * POST /api/admin/smtp-settings
 * Saves sender Gmail address and 16-char Google App Password into SQLite system_settings.
 */
router.post('/smtp-settings', (req, res) => {
  const smtpUser = String(req.body.smtp_user || '').trim();
  const smtpPass = String(req.body.smtp_pass || '').replace(/\s+/g, '');
  const smtpHost = String(req.body.smtp_host || 'smtp.gmail.com').trim();
  const smtpPort = String(req.body.smtp_port || '465').trim();

  const upsert = db.prepare(`
    INSERT INTO system_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  upsert.run('smtp_user', smtpUser);
  if (smtpPass || !req.body.keep_existing_password) {
    upsert.run('smtp_pass', smtpPass);
  }
  upsert.run('smtp_host', smtpHost);
  upsert.run('smtp_port', smtpPort);

  res.json({
    ok: true,
    configured: Boolean(smtpUser && (smtpPass || req.body.keep_existing_password)),
    message: 'הגדרות המייל השולח נשמרו בהצלחה!'
  });
});

/**
 * Computes real-time question-by-question progress for a student's attempt based on saved answers_json.
 */
function calculateAttemptProgress(questions, answersMap = {}, examVersion = 1) {
  const verKey = String(examVersion || 1);
  let totalRequired = 0;
  let totalAnsweredCapped = 0;
  let questionsCompleted = 0;
  const perQuestion = [];

  questions.forEach((q, idx) => {
    const rawCfg = typeof q.student_config_json === 'string'
      ? JSON.parse(q.student_config_json || '{}')
      : (q.student_config || {});
    const cfg = (rawCfg.versions && rawCfg.versions[verKey]) ? rawCfg.versions[verKey] : rawCfg;
    const ans = answersMap[q.id] || answersMap[String(q.id)] || {};
    const qType = q.question_type;

    let required = 1;
    let totalItems = 1;
    let answered = 0;

    if (qType === 'input_pair_yes_no') {
      const items = cfg.items || [];
      totalItems = items.length || 1;
      required = Number(cfg.maxBestItems || (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length) || 1);
      for (const it of items) {
        const itAns = (ans.items && ans.items[it.id]) || {};
        const hasYes = Array.isArray(itAns.yes) && itAns.yes.some((v) => String(v ?? '').trim() !== '');
        const hasNo = Array.isArray(itAns.no) && itAns.no.some((v) => String(v ?? '').trim() !== '');
        if (hasYes && hasNo) {
          answered += 1;
        } else if (hasYes || hasNo) {
          answered += 0.5;
        }
      }
      answered = Math.floor(answered);
    } else if (qType === 'code_output' || qType === 'io_table') {
      const items = cfg.items || [];
      totalItems = items.length || 1;
      required = Number(cfg.maxBestItems || (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length) || 1);
      for (const it of items) {
        const val = ans.items && ans.items[it.id] !== undefined ? String(ans.items[it.id]).trim() : '';
        if (val !== '') answered += 1;
      }
    } else if (qType === 'code_trace_and_explain') {
      const cps = cfg.checkpoints || [];
      totalItems = cps.length + 1;
      required = totalItems;
      for (const cp of cps) {
        const val = ans.checkpoints && ans.checkpoints[cp.id] !== undefined ? String(ans.checkpoints[cp.id]).trim() : '';
        if (val !== '') answered += 1;
      }
      if (String(ans.explainOptionId || ans.explanation || '').trim() !== '') {
        answered += 1;
      }
    } else if (qType === 'bug_fix') {
      const sqs = cfg.subQuestions || [];
      totalItems = sqs.length || 1;
      required = totalItems;
      for (const sq of sqs) {
        const sqAns = (ans.subQuestions && ans.subQuestions[sq.id]) || {};
        const hasLine = String(sqAns.lineNumber || '').trim() !== '';
        const hasFix = String(sqAns.selectedFixOptionId || sqAns.fixedCode || '').trim() !== '';
        if (hasLine && hasFix) answered += 1;
      }
    } else if (qType === 'code_completion') {
      const blanks = cfg.blanks || [];
      totalItems = blanks.length || 1;
      required = totalItems;
      for (const b of blanks) {
        const val = ans.blanks && ans.blanks[b.id] !== undefined ? String(ans.blanks[b.id]).trim() : '';
        if (val !== '') answered += 1;
      }
    } else if (qType === 'multiple_choice') {
      if (Array.isArray(cfg.items) && cfg.items.length > 0) {
        const items = cfg.items;
        totalItems = items.length;
        required = Number(cfg.maxBestItems || (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length) || 1);
        for (const it of items) {
          const val = ans.items && ans.items[it.id] !== undefined ? String(ans.items[it.id]).trim() : '';
          if (val !== '') answered += 1;
        }
      } else {
        totalItems = 1;
        required = 1;
        if (String(ans.selectedOptionId || '').trim() !== '') answered = 1;
      }
    } else if (qType === 'boolean') {
      totalItems = 1;
      required = 1;
      if (typeof ans.value === 'boolean') answered = 1;
    }

    const cappedForQuestion = Math.min(required, answered);
    totalRequired += required;
    totalAnsweredCapped += cappedForQuestion;
    const isDone = answered >= required && required > 0;
    if (isDone) questionsCompleted += 1;

    perQuestion.push({
      questionId: q.id,
      order: q.order_index || idx + 1,
      label: `ש${q.order_index || idx + 1}`,
      title: q.title,
      answered,
      required,
      totalItems,
      status: isDone ? 'done' : answered > 0 ? 'partial' : 'empty'
    });
  });

  const percent = totalRequired > 0
    ? Math.min(100, Math.round((totalAnsweredCapped / totalRequired) * 100))
    : 0;

  return {
    totalRequired,
    totalAnswered: totalAnsweredCapped,
    percent,
    questionsCompleted,
    totalQuestions: questions.length,
    perQuestion
  };
}

/**
 * Helper to auto-expire any active attempts for an exam whose timer has elapsed,
 * and return the formatted attempts list for that exam.
 */
async function getFormattedAttemptsForExam(examId) {
  const now = Date.now();
  const rawAttempts = db
    .prepare('SELECT * FROM attempts WHERE exam_id = ? ORDER BY id DESC')
    .all(examId);

  const questionsCache = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
    .all(examId);

  for (const att of rawAttempts) {
    if (att.status === 'active' && now >= att.expires_at) {
      const savedAnswers = JSON.parse(att.answers_json || '{}');
      const gradeResult = await gradeExamAttempt(
        questionsCache,
        savedAnswers,
        att.manual_score_adjust || 0,
        att.exam_version || 1
      );

      db.prepare(`
        UPDATE attempts
        SET status = 'expired',
            submitted_at = ?,
            grading_details_json = ?,
            section_scores_json = ?,
            auto_score = ?,
            total_score = ?,
            needs_manual_review = ?
        WHERE id = ?
      `).run(
        now,
        JSON.stringify(gradeResult.questionDetails),
        JSON.stringify(gradeResult.sectionScores),
        gradeResult.autoScore,
        gradeResult.totalScore,
        gradeResult.needsManualReview ? 1 : 0,
        att.id
      );
    }
  }

  return db
    .prepare('SELECT * FROM attempts WHERE exam_id = ? ORDER BY id DESC')
    .all(examId)
    .map((a) => {
      const parsedAnswers = JSON.parse(a.answers_json || '{}');
      return {
        id: a.id,
        exam_id: a.exam_id,
        exam_version: a.exam_version || 1,
        student_name: a.student_name,
        student_id_number: a.student_id_number,
        student_email: a.student_email || '',
        status: a.status,
        started_at: a.started_at,
        expires_at: a.expires_at,
        submitted_at: a.submitted_at,
        remainingSeconds: a.status === 'active' ? Math.max(0, Math.floor((a.expires_at - now) / 1000)) : 0,
        violations_count: a.violations_count,
        disqualification_reason: a.disqualification_reason,
        extension_requested: Boolean(a.extension_requested),
        extension_granted_minutes: Number(a.extension_granted_minutes || 0),
        progress: calculateAttemptProgress(questionsCache, parsedAnswers, a.exam_version || 1),
        auto_score: a.auto_score,
        total_score: a.total_score,
        section_scores: JSON.parse(a.section_scores_json || '{}')
      };
    });
}

// =========================================================
// EXAM REPOSITORY CRUD & PER-EXAM SUBMISSIONS
// =========================================================

/**
 * GET /api/admin/exams
 * Lists all exams in the repository with question counts and student submission stats.
 */
router.get('/exams', (req, res) => {
  const exams = db.prepare('SELECT * FROM exams ORDER BY id DESC').all();
  const result = exams.map((e) => {
    const qSummary = db
      .prepare('SELECT COUNT(*) as count, COALESCE(SUM(points), 0) as totalPoints FROM questions WHERE exam_id = ?')
      .get(e.id);
    const aSummary = db
      .prepare(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count,
          SUM(CASE WHEN status IN ('submitted', 'expired') THEN 1 ELSE 0 END) as completed_count,
          SUM(CASE WHEN status = 'disqualified' THEN 1 ELSE 0 END) as disqualified_count,
          ROUND(AVG(CASE WHEN status IN ('submitted', 'expired') THEN total_score ELSE NULL END), 1) as avg_score
        FROM attempts
        WHERE exam_id = ?
      `)
      .get(e.id);

    return {
      ...e,
      is_open: Boolean(e.is_open),
      sections: JSON.parse(e.sections_json || '[]'),
      questionCount: qSummary.count,
      totalPoints: qSummary.totalPoints,
      stats: {
        total: aSummary.total || 0,
        active: aSummary.active_count || 0,
        completed: aSummary.completed_count || 0,
        disqualified: aSummary.disqualified_count || 0,
        avgScore: aSummary.avg_score
      }
    };
  });
  res.json({ exams: result });
});

/**
 * GET /api/admin/exams/:id
 * Returns full Exam Page details: exam metadata, questions, and all student attempts for this exam.
 */
router.get('/exams/:id', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }

    const questions = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
      .all(examId)
      .map((q) => ({
        ...q,
        student_config: JSON.parse(q.student_config_json || '{}'),
        grading_config: JSON.parse(q.grading_config_json || '{}')
      }));

    const attempts = await getFormattedAttemptsForExam(examId);

    res.json({
      exam: {
        ...exam,
        is_open: Boolean(exam.is_open),
        sections: JSON.parse(exam.sections_json || '[]'),
        questions,
        attempts
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בטעינת דף המבחן: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/attempts
 * Live polling endpoint for the attempts list saved on an exam page.
 */
router.get('/exams/:id/attempts', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }
    const attempts = await getFormattedAttemptsForExam(examId);
    res.json({
      examId,
      sections: JSON.parse(exam.sections_json || '[]'),
      attempts
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בטעינת רשימת הנבחנים: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/stats
 * Returns comprehensive exam-level and per-question / per-sub-item statistics in JSON.
 */
router.get('/exams/:id/stats', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const stats = await computeExamStatistics(examId);
    if (!stats) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }
    res.json({ stats });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בחישוב הדוח הסטטיסטי: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/stats-pdf
 * Opens a print-ready A4 PDF view (or downloads standalone HTML report if ?download=1) of the statistical report.
 */
router.get('/exams/:id/stats-pdf', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const stats = await computeExamStatistics(examId);
    if (!stats) {
      return res.status(404).send('המבחן לא נמצא.');
    }
    const isDownload = req.query.download === '1';
    const html = buildPrintableStatsHtml(stats, !isDownload);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (isDownload) {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="exam-${examId}-statistics-report.html"`
      );
    }
    res.send(html);
  } catch (err) {
    res.status(500).send('שגיאה בהפקת דוח סטטיסטי להדפסה: ' + err.message);
  }
});

/**
 * GET /api/admin/exams/:id/stats-csv
 * Exports the full statistical report (exam KPIs, distribution, versions, questions, and sub-items) to an Excel CSV.
 */
router.get('/exams/:id/stats-csv', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const stats = await computeExamStatistics(examId);
    if (!stats) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }
    const csvContent = buildStatsCsv(stats);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="exam-${examId}-statistics.csv"`);
    res.send(csvContent);
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בייצוא הדוח הסטטיסטי: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/collusion
 * Returns the N x N square similarity matrix (ln(p) model), top suspicious pairs, and item-by-item evidence.
 */
router.get('/exams/:id/collusion', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const collusion = await computeExamCollusionMatrix(examId);
    if (!collusion) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }
    res.json({ collusion });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בחישוב מטריצת בדיקת ההעתקות: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/collusion-pdf
 * Opens a print-ready A4 PDF view (or downloads standalone HTML report if ?download=1) of the collusion matrix.
 */
router.get('/exams/:id/collusion-pdf', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const collusion = await computeExamCollusionMatrix(examId);
    if (!collusion) {
      return res.status(404).send('המבחן לא נמצא.');
    }
    const mode = req.query.mode === 'suspicious' ? 'suspicious' : 'full';
    const isDownload = req.query.download === '1';
    const html = buildPrintableCollusionHtml(collusion, mode, !isDownload);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (isDownload) {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="exam-${examId}-collusion-matrix.html"`
      );
    }
    res.send(html);
  } catch (err) {
    res.status(500).send('שגיאה בהפקת דוח בדיקת העתקות להדפסה: ' + err.message);
  }
});

/**
 * GET /api/admin/exams/:id/collusion-csv
 * Exports the N x N square similarity matrix and top suspicious pairs to an Excel-compatible UTF-8 BOM CSV.
 */
router.get('/exams/:id/collusion-csv', async (req, res) => {
  try {
    const examId = parseInt(req.params.id, 10);
    await getFormattedAttemptsForExam(examId);
    const collusion = await computeExamCollusionMatrix(examId);
    if (!collusion) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }
    const csvContent = buildCollusionCsv(collusion);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="exam-${examId}-collusion-matrix.csv"`);
    res.send(csvContent);
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בייצוא מטריצת ההעתקות: ' + err.message });
  }
});

/**
 * GET /api/admin/exams/:id/export-csv
 * Exports all student submissions for this exam to an Excel-compatible UTF-8 BOM CSV file.
 */
router.get('/exams/:id/export-csv', (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) {
    return res.status(404).json({ error: 'המבחן לא נמצא.' });
  }

  const sections = JSON.parse(exam.sections_json || '[]');
  const attempts = db
    .prepare('SELECT * FROM attempts WHERE exam_id = ? ORDER BY id DESC')
    .all(examId);

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const statusLabels = {
    active: 'פעיל כעת',
    submitted: 'הוגש',
    disqualified: 'נפסל (יצא ממסך)',
    expired: 'הוגש (תום זמן)'
  };

  const headers = [
    'שם התלמיד/ה',
    'תעודת זהות',
    'סטטוס',
    'מספר חריגות',
    'סיבת פסילה',
    ...sections.map((sec) => `${sec.title} (מתוך ${sec.maxPoints})`),
    'ציון סופי',
    'מועד התחלה',
    'מועד הגשה'
  ];

  const rows = [headers.map(escapeCsv).join(',')];

  for (const a of attempts) {
    const secScores = JSON.parse(a.section_scores_json || '{}');
    const secCols = sections.map((sec) => {
      const sObj = secScores[sec.id];
      return sObj ? sObj.score : 0;
    });

    const startedStr = a.started_at ? new Date(a.started_at).toLocaleString('he-IL') : '';
    const submittedStr = a.submitted_at ? new Date(a.submitted_at).toLocaleString('he-IL') : '';

    const row = [
      a.student_name,
      a.student_id_number,
      statusLabels[a.status] || a.status,
      a.violations_count,
      a.disqualification_reason || '',
      ...secCols,
      a.total_score,
      startedStr,
      submittedStr
    ];
    rows.push(row.map(escapeCsv).join(','));
  }

  const csvContent = '\uFEFF' + rows.join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="exam-${examId}-results.csv"`);
  res.send(csvContent);
});

/**
 * GET /api/admin/exams/:id/export
 */
router.get('/exams/:id/export', (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) {
    return res.status(404).json({ error: 'המבחן לא נמצא.' });
  }

  const questions = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
    .all(examId)
    .map((q) => ({
      section_id: q.section_id,
      order_index: q.order_index,
      question_type: q.question_type,
      title: q.title,
      prompt: q.prompt,
      code_snippet: q.code_snippet,
      points: q.points,
      student_config: JSON.parse(q.student_config_json || '{}'),
      grading_config: JSON.parse(q.grading_config_json || '{}')
    }));

  const payload = {
    title: exam.title,
    description: exam.description,
    duration_minutes: exam.duration_minutes,
    max_violations: exam.max_violations,
    sections: JSON.parse(exam.sections_json || '[]'),
    questions
  };

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="exam-${examId}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

/**
 * POST /api/admin/exams/import
 */
router.post('/exams/import', (req, res) => {
  try {
    const data = req.body;
    if (!data || !data.title || !Array.isArray(data.questions)) {
      return res.status(400).json({ error: 'קובץ ה-JSON אינו תקין (חסר title או מערך questions).' });
    }

    const sections = Array.isArray(data.sections)
      ? data.sections
      : [{ id: 'part_a', title: 'חלק א\'', subtitle: '100 נקודות', maxPoints: 100 }];

    const importTx = db.transaction(() => {
      const info = db
        .prepare(`
          INSERT INTO exams (title, description, duration_minutes, max_violations, is_open, sections_json)
          VALUES (?, ?, ?, ?, 1, ?)
        `)
        .run(
          String(data.title).trim(),
          String(data.description || '').trim(),
          Number(data.duration_minutes || 40),
          Number(data.max_violations || 1),
          JSON.stringify(sections)
        );
      const examId = info.lastInsertRowid;

      const insertQ = db.prepare(`
        INSERT INTO questions (
          exam_id, section_id, order_index, question_type, title, prompt,
          code_snippet, points, student_config_json, grading_config_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      data.questions.forEach((q, idx) => {
        insertQ.run(
          examId,
          q.section_id || (sections[0] && sections[0].id) || 'part_a',
          q.order_index !== undefined ? q.order_index : idx + 1,
          q.question_type || 'code_output',
          q.title || `שאלה ${idx + 1}`,
          q.prompt || '',
          q.code_snippet || '',
          Number(q.points || 0),
          JSON.stringify(q.student_config || {}),
          JSON.stringify(q.grading_config || {})
        );
      });

      return examId;
    });

    const newExamId = importTx();
    syncExamShortcuts();
    res.json({ ok: true, examId: newExamId, message: 'המבחן יובא בהצלחה למאגר!' });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בייבוא המבחן: ' + err.message });
  }
});

/**
 * POST /api/admin/exams
 */
router.post('/exams', (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) {
    return res.status(400).json({ error: 'יש להזין כותרת למבחן.' });
  }
  const description = String(req.body.description || '').trim();
  const durationMinutes = Number(req.body.duration_minutes || 40);
  const maxViolations = Number(req.body.max_violations || 1);
  const sections = Array.isArray(req.body.sections) && req.body.sections.length > 0
    ? req.body.sections
    : [
        { id: 'part_a', title: "חלק א' – רמה נמוכה", subtitle: 'עד 55%', maxPoints: 55 },
        { id: 'part_b', title: "חלק ב' – רמה בינונית", subtitle: 'עד 70%', maxPoints: 15 },
        { id: 'part_c', title: "חלק ג' – רמה גבוהה", subtitle: 'עד 90%', maxPoints: 20 },
        { id: 'part_d', title: "חלק ד' – רמת אתגר", subtitle: 'עד 100%', maxPoints: 10 }
      ];

  const info = db
    .prepare(`
      INSERT INTO exams (title, description, duration_minutes, max_violations, is_open, sections_json)
      VALUES (?, ?, ?, ?, 1, ?)
    `)
    .run(title, description, durationMinutes, maxViolations, JSON.stringify(sections));

  syncExamShortcuts();
  res.json({ ok: true, examId: info.lastInsertRowid });
});

/**
 * PUT /api/admin/exams/:id
 */
router.put('/exams/:id', (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) {
    return res.status(404).json({ error: 'המבחן לא נמצא.' });
  }

  const title = String(req.body.title ?? exam.title).trim();
  const description = String(req.body.description ?? exam.description).trim();
  const durationMinutes = Number(req.body.duration_minutes ?? exam.duration_minutes);
  const maxViolations = Number(req.body.max_violations ?? exam.max_violations);
  const isOpen = req.body.is_open !== undefined ? (req.body.is_open ? 1 : 0) : exam.is_open;
  const sections = Array.isArray(req.body.sections)
    ? req.body.sections
    : JSON.parse(exam.sections_json || '[]');

  db.prepare(`
    UPDATE exams
    SET title = ?, description = ?, duration_minutes = ?, max_violations = ?,
        is_open = ?, sections_json = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(title, description, durationMinutes, maxViolations, isOpen, JSON.stringify(sections), examId);

  syncExamShortcuts(examId);
  res.json({ ok: true });
});

/**
 * DELETE /api/admin/exams/:id
 */
router.delete('/exams/:id', (req, res) => {
  const examId = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM exams WHERE id = ?').run(examId);
  syncExamShortcuts();
  res.json({ ok: true });
});

/**
 * POST /api/admin/exams/:examId/questions
 */
router.post('/exams/:examId/questions', (req, res) => {
  const examId = parseInt(req.params.examId, 10);
  const q = req.body;
  if (!q || !q.title || !q.question_type) {
    return res.status(400).json({ error: 'חסרים פרטי שאלה (כותרת וסוג שאלה).' });
  }

  const maxOrder = db
    .prepare('SELECT COALESCE(MAX(order_index), 0) as m FROM questions WHERE exam_id = ?')
    .get(examId).m;

  const info = db
    .prepare(`
      INSERT INTO questions (
        exam_id, section_id, order_index, question_type, title, prompt,
        code_snippet, points, student_config_json, grading_config_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      examId,
      q.section_id || 'part_a',
      q.order_index !== undefined ? Number(q.order_index) : maxOrder + 1,
      q.question_type,
      String(q.title).trim(),
      String(q.prompt || '').trim(),
      String(q.code_snippet || ''),
      Number(q.points || 5),
      JSON.stringify(q.student_config || {}),
      JSON.stringify(q.grading_config || {})
    );

  res.json({ ok: true, questionId: info.lastInsertRowid });
});

/**
 * PUT /api/admin/questions/:id
 */
router.put('/questions/:id', (req, res) => {
  const qId = parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT * FROM questions WHERE id = ?').get(qId);
  if (!existing) {
    return res.status(404).json({ error: 'השאלה לא נמצאה.' });
  }

  const q = req.body;
  db.prepare(`
    UPDATE questions
    SET section_id = ?, order_index = ?, question_type = ?, title = ?,
        prompt = ?, code_snippet = ?, points = ?,
        student_config_json = ?, grading_config_json = ?
    WHERE id = ?
  `).run(
    q.section_id ?? existing.section_id,
    q.order_index !== undefined ? Number(q.order_index) : existing.order_index,
    q.question_type ?? existing.question_type,
    String(q.title ?? existing.title).trim(),
    String(q.prompt ?? existing.prompt).trim(),
    String(q.code_snippet ?? existing.code_snippet),
    Number(q.points ?? existing.points),
    JSON.stringify(q.student_config ?? JSON.parse(existing.student_config_json || '{}')),
    JSON.stringify(q.grading_config ?? JSON.parse(existing.grading_config_json || '{}')),
    qId
  );

  res.json({ ok: true });
});

/**
 * DELETE /api/admin/questions/:id
 */
router.delete('/questions/:id', (req, res) => {
  const qId = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM questions WHERE id = ?').run(qId);
  res.json({ ok: true });
});

/**
 * GET /api/admin/attempts/:id
 */
router.get('/attempts/:id', async (req, res) => {
  const attemptId = parseInt(req.params.id, 10);
  const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
  if (!attempt) {
    return res.status(404).json({ error: 'ניסיון המבחן לא נמצא.' });
  }

  const questions = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
    .all(attempt.exam_id);
  const answers = JSON.parse(attempt.answers_json || '{}');

  let gradingDetails = JSON.parse(attempt.grading_details_json || '{}');
  let sectionScores = JSON.parse(attempt.section_scores_json || '{}');
  let displayTotalScore = attempt.total_score;
  if (Object.keys(gradingDetails).length === 0) {
    const liveGrade = await gradeExamAttempt(
      questions,
      answers,
      attempt.manual_score_adjust || 0,
      attempt.exam_version || 1
    );
    gradingDetails = liveGrade.questionDetails;
    sectionScores = liveGrade.sectionScores;
    displayTotalScore = liveGrade.totalScore;
  }

  const violations = db
    .prepare('SELECT * FROM violations WHERE attempt_id = ? ORDER BY id DESC')
    .all(attemptId);

  res.json({
    attempt: {
      ...attempt,
      total_score: displayTotalScore,
      progress: calculateAttemptProgress(questions, answers, attempt.exam_version || 1),
      answers,
      grading_details: gradingDetails,
      section_scores: sectionScores
    },
    violations
  });
});

/**
 * POST /api/admin/attempts/:id/reopen
 */
router.post('/attempts/:id/reopen', (req, res) => {
  const attemptId = parseInt(req.params.id, 10);
  const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
  if (!attempt) {
    return res.status(404).json({ error: 'ניסיון המבחן לא נמצא.' });
  }

  const now = Date.now();
  const extraMinutes = Number(req.body.extraMinutes || 0);
  let newExpiresAt = attempt.expires_at;

  if (newExpiresAt <= now + 60 * 1000) {
    const addMin = extraMinutes > 0 ? extraMinutes : 15;
    newExpiresAt = now + addMin * 60 * 1000;
  } else if (extraMinutes > 0) {
    newExpiresAt += extraMinutes * 60 * 1000;
  }

  db.prepare(`
    UPDATE attempts
    SET status = 'active',
        disqualification_reason = '',
        violations_count = 0,
        expires_at = ?
    WHERE id = ?
  `).run(newExpiresAt, attemptId);

  res.json({
    ok: true,
    status: 'active',
    expires_at: newExpiresAt,
    message: `המבחן של ${attempt.student_name} נפתח מחדש.`
  });
});

/**
 * POST /api/admin/attempts/:id/grant-extension
 * Teacher approves a time extension (adds extraMinutes to student's timer) or dismisses the request.
 */
router.post('/attempts/:id/grant-extension', (req, res) => {
  const attemptId = parseInt(req.params.id, 10);
  const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
  if (!attempt) {
    return res.status(404).json({ error: 'ניסיון המבחן לא נמצא.' });
  }

  if (req.body && req.body.dismiss) {
    db.prepare('UPDATE attempts SET extension_requested = 0 WHERE id = ?').run(attemptId);
    return res.json({
      ok: true,
      dismissed: true,
      message: `בקשת הארכת הזמן של ${attempt.student_name} נדחתה.`
    });
  }

  const extraMinutes = Math.max(1, Math.min(180, Number(req.body.extraMinutes || 10)));
  const now = Date.now();
  const baseTime = attempt.expires_at > now ? attempt.expires_at : now;
  const newExpiresAt = baseTime + extraMinutes * 60 * 1000;
  const newStatus = attempt.status === 'expired' ? 'active' : attempt.status;

  db.prepare(`
    UPDATE attempts
    SET status = ?,
        expires_at = ?,
        extension_requested = 0,
        extension_granted_minutes = COALESCE(extension_granted_minutes, 0) + ?
    WHERE id = ?
  `).run(newStatus, newExpiresAt, extraMinutes, attemptId);

  res.json({
    ok: true,
    status: newStatus,
    expires_at: newExpiresAt,
    extraMinutes,
    message: `נוספו ${extraMinutes} דקות לזמן המבחן של ${attempt.student_name}!`
  });
});

/**
 * DELETE /api/admin/attempts/:id
 */
router.delete('/attempts/:id', (req, res) => {
  const attemptId = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM attempts WHERE id = ?').run(attemptId);
  res.json({ ok: true });
});

module.exports = router;
