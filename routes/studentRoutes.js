const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { db } = require('../db/database');
const { gradeExamAttempt } = require('../utils/grader');
const { buildPrintableReportHtml, sendReportEmailIfConfigured } = require('../utils/reportGenerator');
const { getNetworkAccessInfo } = require('../utils/networkTunnel');

const router = express.Router();

function extractFullReportFromDetails(gradingDetailsJson) {
  try {
    const detailsObj = typeof gradingDetailsJson === 'string'
      ? JSON.parse(gradingDetailsJson || '{}')
      : (gradingDetailsJson || {});
    const list = [];
    for (const qDetail of Object.values(detailsObj)) {
      if (qDetail && qDetail.report) {
        list.push({
          ...qDetail.report,
          sectionId: qDetail.sectionId
        });
      }
    }
    return list;
  } catch (_) {
    return [];
  }
}

/**
 * Strips grading_config_json from question rows so correct answers NEVER leave the server during the exam.
 * Resolves the assigned examVersion (1..4) if the question defines multiple versions.
 */
function sanitizeQuestionsForStudent(questionRows, examVersion = 1) {
  const verKey = String(examVersion || 1);
  return questionRows.map((q) => {
    const rawCfg = JSON.parse(q.student_config_json || '{}');
    const versionCfg = (rawCfg.versions && rawCfg.versions[verKey]) ? rawCfg.versions[verKey] : rawCfg;
    const codeSnippet = (rawCfg.code_snippets_by_version && rawCfg.code_snippets_by_version[verKey])
      ? rawCfg.code_snippets_by_version[verKey]
      : q.code_snippet;
    const { versions, code_snippets_by_version, ...cleanConfig } = versionCfg;
    return {
      id: q.id,
      exam_id: q.exam_id,
      section_id: q.section_id,
      order_index: q.order_index,
      question_type: q.question_type,
      title: q.title,
      prompt: q.prompt,
      code_snippet: codeSnippet,
      points: q.points,
      student_config: cleanConfig
    };
  });
}

/**
 * Auto-expires an active attempt if server time >= expires_at.
 */
async function checkAndExpireAttemptIfNeeded(attempt) {
  if (!attempt || attempt.status !== 'active') {
    return attempt;
  }
  const now = Date.now();
  if (now >= attempt.expires_at) {
    const questions = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
      .all(attempt.exam_id);
    const savedAnswers = JSON.parse(attempt.answers_json || '{}');
    const gradeResult = await gradeExamAttempt(
      questions,
      savedAnswers,
      attempt.manual_score_adjust || 0,
      attempt.exam_version || 1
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
      attempt.id
    );

    return db.prepare('SELECT * FROM attempts WHERE id = ?').get(attempt.id);
  }
  return attempt;
}

/**
 * GET /api/public/exams
 * Returns basic public metadata of available exams (used when opening the root link or direct ?exam=ID link).
 */
router.get('/public/exams', (req, res) => {
  const exams = db
    .prepare('SELECT id, title, description, duration_minutes, is_open, sections_json FROM exams ORDER BY id ASC')
    .all()
    .map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      duration_minutes: e.duration_minutes,
      is_open: Boolean(e.is_open),
      sections: JSON.parse(e.sections_json || '[]')
    }));

  res.json({ exams });
});

/**
 * GET /api/public/exams/:examId
 * Returns public metadata for a specific exam by ID.
 */
router.get('/public/exams/:examId', (req, res) => {
  const examId = parseInt(req.params.examId, 10);
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) {
    return res.status(404).json({ error: 'המבחן המבוקש לא נמצא במערכת.' });
  }

  const port = parseInt(process.env.PORT || '3000', 10);
  const netInfo = getNetworkAccessInfo(port);
  res.json({
    exam: {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      duration_minutes: exam.duration_minutes,
      is_open: Boolean(exam.is_open),
      max_violations: exam.max_violations,
      sections: JSON.parse(exam.sections_json || '[]'),
      mobileUrl: `${netInfo.preferredOrigin}/?exam=${exam.id}&new=1`
    }
  });
});

/**
 * GET /api/public/qr
 * Generates a crisp SVG QR code for scanning with a mobile phone camera.
 */
router.get('/public/qr', async (req, res) => {
  try {
    const port = parseInt(process.env.PORT || '3000', 10);
    const netInfo = getNetworkAccessInfo(port);
    const examId = parseInt(req.query.examId || '2', 10) || 2;
    const targetUrl = String(req.query.url || `${netInfo.preferredOrigin}/?exam=${examId}&new=1`).trim();

    const svg = await QRCode.toString(targetUrl, {
      type: 'svg',
      margin: 1,
      width: 280,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(svg);
  } catch (err) {
    res.status(500).send('Error generating QR code');
  }
});

/**
 * POST /api/exams/:examId/start
 * Starts or resumes a student attempt directly on an exam using ONLY studentName and studentIdNumber (no entry code!).
 */
router.post('/exams/:examId/start', async (req, res) => {
  try {
    const examId = parseInt(req.params.examId, 10);
    const studentName = String(req.body.studentName || '').trim();
    const studentIdNumber = String(req.body.studentIdNumber || '').trim();
    const studentEmail = String(req.body.studentEmail || '').trim();
    const startFresh = Boolean(req.body.startFresh);

    if (!studentName || !studentIdNumber) {
      return res.status(400).json({ error: 'יש להזין שם מלא ותעודת זהות.' });
    }

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return res.status(404).json({ error: 'המבחן לא נמצא.' });
    }

    if (!exam.is_open) {
      return res.status(403).json({ error: 'המבחן סגור כעת להגשות חדשות.' });
    }

    // Check if this student already has an attempt for this exam (skip if startFresh is requested and previous attempt is not disqualified)
    let existing = db
      .prepare('SELECT * FROM attempts WHERE exam_id = ? AND student_id_number = ? ORDER BY id DESC LIMIT 1')
      .get(exam.id, studentIdNumber);

    if (existing && startFresh && existing.status !== 'disqualified') {
      existing = null;
    }

    if (existing) {
      existing = await checkAndExpireAttemptIfNeeded(existing);

      if (existing.status !== 'active') {
        const isFinalized = existing.status === 'submitted' || existing.status === 'expired';
        return res.json({
          attemptId: existing.id,
          attemptToken: existing.attempt_token,
          examId: exam.id,
          examVersion: existing.exam_version || 1,
          status: existing.status,
          locked: true,
          studentName: existing.student_name,
          studentIdNumber: existing.student_id_number,
          disqualification_reason: existing.disqualification_reason,
          violations_count: existing.violations_count,
          total_score: existing.total_score,
          section_scores: JSON.parse(existing.section_scores_json || '{}'),
          sections: JSON.parse(exam.sections_json || '[]'),
          full_report: isFinalized ? extractFullReportFromDetails(existing.grading_details_json) : [],
          message:
            existing.status === 'disqualified'
              ? 'המבחן שלך נפסל וננעל עקב יציאה ממסך המבחן. רק המרצה יכול לאפס את הפסילה.'
              : 'המבחן כבר הוגש.'
        });
      }

      // Resume active attempt
      const questions = db
        .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
        .all(exam.id);
      const now = Date.now();
      const remainingSeconds = Math.max(0, Math.floor((existing.expires_at - now) / 1000));
      const existingVersion = existing.exam_version || 1;

      return res.json({
        attemptId: existing.id,
        attemptToken: existing.attempt_token,
        examId: exam.id,
        examVersion: existingVersion,
        status: 'active',
        locked: false,
        studentName: existing.student_name,
        studentIdNumber: existing.student_id_number,
        startedAt: existing.started_at,
        expiresAt: existing.expires_at,
        remainingSeconds,
        extensionRequested: Boolean(existing.extension_requested),
        extensionGrantedMinutes: Number(existing.extension_granted_minutes || 0),
        answers: JSON.parse(existing.answers_json || '{}'),
        exam: {
          id: exam.id,
          title: exam.title,
          description: exam.description,
          duration_minutes: exam.duration_minutes,
          sections: JSON.parse(exam.sections_json || '[]')
        },
        questions: sanitizeQuestionsForStudent(questions, existingVersion)
      });
    }

    // Create new active attempt directly under exam_id
    const now = Date.now();
    const durationMs = Number(exam.duration_minutes || 40) * 60 * 1000;
    const expiresAt = now + durationMs;
    const token = crypto.randomUUID();

    const questions = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
      .all(exam.id);

    const hasMultiVersions = questions.some((q) => {
      try {
        const cfg = JSON.parse(q.student_config_json || '{}');
        return Boolean(cfg && cfg.versions);
      } catch (_) {
        return false;
      }
    });
    const forcedVer = Number(req.body.forceVersion);
    const assignedVersion = hasMultiVersions
      ? (forcedVer >= 1 && forcedVer <= 4 ? forcedVer : Math.floor(Math.random() * 4) + 1)
      : 1;

    const info = db
      .prepare(`
        INSERT INTO attempts (
          exam_id, session_id, student_name, student_id_number, student_email,
          exam_version, attempt_token, status, started_at, expires_at, answers_json
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'active', ?, ?, '{}')
      `)
      .run(exam.id, studentName, studentIdNumber, studentEmail, assignedVersion, token, now, expiresAt);

    const attemptId = info.lastInsertRowid;

    res.json({
      attemptId,
      attemptToken: token,
      examId: exam.id,
      examVersion: assignedVersion,
      status: 'active',
      locked: false,
      studentName,
      studentIdNumber,
      studentEmail,
      startedAt: now,
      expiresAt,
      remainingSeconds: Math.floor(durationMs / 1000),
      extensionRequested: false,
      extensionGrantedMinutes: 0,
      answers: {},
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        duration_minutes: exam.duration_minutes,
        sections: JSON.parse(exam.sections_json || '[]')
      },
      questions: sanitizeQuestionsForStudent(questions, assignedVersion)
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאת שרת בפתיחת המבחן: ' + err.message });
  }
});

/**
 * Middleware to load and authenticate a student attempt by ID and token.
 */
function loadStudentAttempt(req, res, next) {
  const attemptId = parseInt(req.params.id, 10);
  const token = req.headers['x-attempt-token'] || req.query.token || (req.body && req.body.attemptToken);

  if (Number.isNaN(attemptId) || !token) {
    return res.status(401).json({ error: 'חסר מזהה ניסיון או אסימון אימות.' });
  }

  const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attemptId);
  if (!attempt || attempt.attempt_token !== token) {
    return res.status(403).json({ error: 'גישה לא מורשית לניסיון המבחן.' });
  }

  req.attempt = attempt;
  next();
}

/**
 * GET /api/attempts/:id
 */
router.get('/attempts/:id', loadStudentAttempt, async (req, res) => {
  try {
    const attempt = await checkAndExpireAttemptIfNeeded(req.attempt);
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);

    if (attempt.status !== 'active') {
      const isFinalized = attempt.status === 'submitted' || attempt.status === 'expired';
      return res.json({
        attemptId: attempt.id,
        examId: attempt.exam_id,
        examVersion: attempt.exam_version || 1,
        status: attempt.status,
        locked: true,
        studentName: attempt.student_name,
        studentIdNumber: attempt.student_id_number,
        disqualification_reason: attempt.disqualification_reason,
        violations_count: attempt.violations_count,
        total_score: attempt.total_score,
        auto_score: attempt.auto_score,
        needs_manual_review: Boolean(attempt.needs_manual_review),
        section_scores: JSON.parse(attempt.section_scores_json || '{}'),
        full_report: isFinalized ? extractFullReportFromDetails(attempt.grading_details_json) : [],
        exam: exam
          ? {
              id: exam.id,
              title: exam.title,
              sections: JSON.parse(exam.sections_json || '[]')
            }
          : null
      });
    }

    const questions = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
      .all(attempt.exam_id);
    const now = Date.now();
    const remainingSeconds = Math.max(0, Math.floor((attempt.expires_at - now) / 1000));
    const currentVersion = attempt.exam_version || 1;

    res.json({
      attemptId: attempt.id,
      examId: attempt.exam_id,
      examVersion: currentVersion,
      status: 'active',
      locked: false,
      studentName: attempt.student_name,
      studentIdNumber: attempt.student_id_number,
      startedAt: attempt.started_at,
      expiresAt: attempt.expires_at,
      remainingSeconds,
      extensionRequested: Boolean(attempt.extension_requested),
      extensionGrantedMinutes: Number(attempt.extension_granted_minutes || 0),
      violations_count: attempt.violations_count,
      answers: JSON.parse(attempt.answers_json || '{}'),
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        duration_minutes: exam.duration_minutes,
        sections: JSON.parse(exam.sections_json || '[]')
      },
      questions: sanitizeQuestionsForStudent(questions, currentVersion)
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בטעינת מצב המבחן: ' + err.message });
  }
});

/**
 * POST /api/attempts/:id/save
 */
router.post('/attempts/:id/save', loadStudentAttempt, async (req, res) => {
  try {
    const attempt = await checkAndExpireAttemptIfNeeded(req.attempt);
    if (attempt.status !== 'active') {
      return res.status(403).json({
        error: 'המבחן אינו פעיל ולא ניתן לשמור שינויים.',
        status: attempt.status,
        locked: true
      });
    }

    const answers = req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    db.prepare('UPDATE attempts SET answers_json = ? WHERE id = ?').run(JSON.stringify(answers), attempt.id);

    const remainingSeconds = Math.max(0, Math.floor((attempt.expires_at - Date.now()) / 1000));
    res.json({
      saved: true,
      status: 'active',
      remainingSeconds,
      extensionRequested: Boolean(attempt.extension_requested),
      extensionGrantedMinutes: Number(attempt.extension_granted_minutes || 0)
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בשמירת התשובות: ' + err.message });
  }
});

/**
 * POST /api/attempts/:id/request-extension
 * Student requests a time extension from the examiner.
 */
router.post('/attempts/:id/request-extension', loadStudentAttempt, (req, res) => {
  try {
    const attempt = req.attempt;
    if (attempt.status === 'disqualified' || attempt.status === 'submitted') {
      return res.status(400).json({ error: 'לא ניתן לבקש הארכת זמן לאחר הגשה או פסילה.' });
    }
    db.prepare('UPDATE attempts SET extension_requested = 1 WHERE id = ?').run(attempt.id);
    res.json({
      ok: true,
      extensionRequested: true,
      message: 'בקשת הארכת הזמן נשלחה לבוחן.'
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בשליחת בקשת הארכת זמן: ' + err.message });
  }
});

/**
 * POST /api/attempts/:id/violation
 */
router.post('/attempts/:id/violation', loadStudentAttempt, async (req, res) => {
  try {
    const attempt = await checkAndExpireAttemptIfNeeded(req.attempt);
    if (attempt.status === 'submitted' || attempt.status === 'expired') {
      return res.json({ status: attempt.status, locked: true });
    }

    const violationType = String(req.body.violationType || 'fullscreen_exit').trim();
    const details = String(req.body.details || '').trim();
    const latestAnswers = req.body.answers && typeof req.body.answers === 'object'
      ? req.body.answers
      : JSON.parse(attempt.answers_json || '{}');

    db.prepare('UPDATE attempts SET answers_json = ? WHERE id = ?').run(
      JSON.stringify(latestAnswers),
      attempt.id
    );

    db.prepare(`
      INSERT INTO violations (attempt_id, violation_type, details)
      VALUES (?, ?, ?)
    `).run(attempt.id, violationType, details);

    const newViolationsCount = (attempt.violations_count || 0) + 1;
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);
    const maxAllowed = exam && exam.max_violations ? Number(exam.max_violations) : 1;
    const shouldDisqualify = newViolationsCount >= maxAllowed;

    const reasonMap = {
      fullscreen_exit: 'יציאה ממצב מסך מלא (Fullscreen Exit)',
      visibility_hidden: 'מעבר ללשונית או לחלון אחר (Tab Switch)',
      window_blur: 'איבוד פוקוס מחלון המבחן (Window Blur)',
      page_reload: 'רענון דף או יציאה מהמבחן'
    };
    const reasonText = details || reasonMap[violationType] || 'חריגת אבטחה ויציאה ממסך המבחן';

    if (shouldDisqualify) {
      const questions = db
        .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
        .all(attempt.exam_id);
      const gradeResult = await gradeExamAttempt(
        questions,
        latestAnswers,
        attempt.manual_score_adjust || 0,
        attempt.exam_version || 1
      );

      db.prepare(`
        UPDATE attempts
        SET status = 'disqualified',
            violations_count = ?,
            disqualification_reason = ?,
            grading_details_json = ?,
            section_scores_json = ?,
            auto_score = ?,
            total_score = ?,
            needs_manual_review = ?
        WHERE id = ?
      `).run(
        newViolationsCount,
        reasonText,
        JSON.stringify(gradeResult.questionDetails),
        JSON.stringify(gradeResult.sectionScores),
        gradeResult.autoScore,
        gradeResult.totalScore,
        gradeResult.needsManualReview ? 1 : 0,
        attempt.id
      );

      return res.json({
        status: 'disqualified',
        locked: true,
        violations_count: newViolationsCount,
        disqualification_reason: reasonText
      });
    }

    db.prepare('UPDATE attempts SET violations_count = ? WHERE id = ?').run(newViolationsCount, attempt.id);
    return res.json({
      status: 'active',
      locked: false,
      violations_count: newViolationsCount
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בדיווח חריגה: ' + err.message });
  }
});

/**
 * POST /api/attempts/:id/submit
 */
router.post('/attempts/:id/submit', loadStudentAttempt, async (req, res) => {
  try {
    const attempt = req.attempt;

    if (attempt.status === 'disqualified') {
      return res.status(403).json({
        error: 'המבחן נפסל וננעל ולכן לא ניתן להגישו ללא אישור מרצה.',
        status: 'disqualified',
        locked: true
      });
    }

    if (attempt.status === 'submitted' || attempt.status === 'expired') {
      const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);
      return res.json({
        status: attempt.status,
        locked: true,
        total_score: attempt.total_score,
        auto_score: attempt.auto_score,
        needs_manual_review: Boolean(attempt.needs_manual_review),
        section_scores: JSON.parse(attempt.section_scores_json || '{}'),
        sections: exam ? JSON.parse(exam.sections_json || '[]') : [],
        full_report: extractFullReportFromDetails(attempt.grading_details_json)
      });
    }

    const finalAnswers = req.body.answers && typeof req.body.answers === 'object'
      ? req.body.answers
      : JSON.parse(attempt.answers_json || '{}');

    const questions = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
      .all(attempt.exam_id);

    const gradeResult = await gradeExamAttempt(
      questions,
      finalAnswers,
      attempt.manual_score_adjust || 0,
      attempt.exam_version || 1
    );
    const now = Date.now();
    const finalStatus = now > attempt.expires_at + 15000 ? 'expired' : 'submitted';

    db.prepare(`
      UPDATE attempts
      SET status = ?,
          submitted_at = ?,
          answers_json = ?,
          grading_details_json = ?,
          section_scores_json = ?,
          auto_score = ?,
          total_score = ?,
          needs_manual_review = ?
      WHERE id = ?
    `).run(
      finalStatus,
      now,
      JSON.stringify(finalAnswers),
      JSON.stringify(gradeResult.questionDetails),
      JSON.stringify(gradeResult.sectionScores),
      gradeResult.autoScore,
      gradeResult.totalScore,
      gradeResult.needsManualReview ? 1 : 0,
      attempt.id
    );

    const examRow = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);
    const examObj = examRow
      ? { ...examRow, sections: JSON.parse(examRow.sections_json || '[]') }
      : null;

    const updatedAttempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(attempt.id);

    // Attempt automatic email delivery if student provided an email and SMTP is configured
    let emailStatus = null;
    if (updatedAttempt.student_email) {
      emailStatus = await sendReportEmailIfConfigured(examObj, updatedAttempt, gradeResult.fullReport || []);
    }

    res.json({
      status: finalStatus,
      locked: true,
      submitted_at: now,
      student_email: updatedAttempt.student_email || '',
      email_status: emailStatus,
      total_score: gradeResult.totalScore,
      auto_score: gradeResult.autoScore,
      needs_manual_review: gradeResult.needsManualReview,
      section_scores: gradeResult.sectionScores,
      sections: examObj ? examObj.sections : [],
      full_report: gradeResult.fullReport || []
    });
  } catch (err) {
    res.status(500).json({ error: 'שגיאה בהגשת המבחן: ' + err.message });
  }
});

/**
 * GET /api/attempts/:id/report-pdf
 * Opens a print-ready A4 PDF view (or downloads standalone HTML report if ?download=1) for a finalized attempt.
 */
router.get('/attempts/:id/report-pdf', loadStudentAttempt, (req, res) => {
  const attempt = req.attempt;
  if (attempt.status !== 'submitted' && attempt.status !== 'expired') {
    return res.status(403).send('דוח המבחן זמין רק לאחר הגשת המבחן.');
  }

  const examRow = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);
  const examObj = examRow
    ? { ...examRow, sections: JSON.parse(examRow.sections_json || '[]') }
    : null;
  const fullReport = extractFullReportFromDetails(attempt.grading_details_json);
  const isDownload = req.query.download === '1';
  const htmlDoc = buildPrintableReportHtml(examObj, attempt, fullReport, !isDownload);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (isDownload) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="exam-report-${attempt.student_id_number}.html"`
    );
  }
  res.send(htmlDoc);
});

/**
 * POST /api/attempts/:id/email-report
 * Sends (or re-sends) the finalized exam report to the student's email address.
 */
router.post('/attempts/:id/email-report', loadStudentAttempt, async (req, res) => {
  const attempt = req.attempt;
  if (attempt.status !== 'submitted' && attempt.status !== 'expired') {
    return res.status(403).json({ error: 'ניתן לשלוח דוח רק לאחר הגשת המבחן.' });
  }

  const targetEmail = String(req.body.email || attempt.student_email || '').trim();
  if (targetEmail && targetEmail !== attempt.student_email) {
    db.prepare('UPDATE attempts SET student_email = ? WHERE id = ?').run(targetEmail, attempt.id);
    attempt.student_email = targetEmail;
  }

  const examRow = db.prepare('SELECT * FROM exams WHERE id = ?').get(attempt.exam_id);
  const examObj = examRow
    ? { ...examRow, sections: JSON.parse(examRow.sections_json || '[]') }
    : null;
  const fullReport = extractFullReportFromDetails(attempt.grading_details_json);

  const emailRes = await sendReportEmailIfConfigured(examObj, attempt, fullReport, targetEmail);
  res.json(emailRes);
});

module.exports = router;
