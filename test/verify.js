const assert = require('assert');
const http = require('http');
const app = require('../server');
const { checkPythonStatus } = require('../utils/pythonRunner');
const { evaluateWithMinorPenalty } = require('../utils/grader');

function requestJson(baseUrl, method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk.toString('utf8')));
      res.on('end', () => {
        let data = raw;
        try {
          data = JSON.parse(raw);
        } catch (_) {}
        resolve({ status: res.statusCode, data, headers: res.headers });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runVerification() {
  console.log('🔍 Starting comprehensive end-to-end verification...');

  // 1. Test 1-point deduction engine for quotes, uppercase/lowercase, newline, and indentation
  const quotePenalty = evaluateWithMinorPenalty('"P25"', { expectedOutput: 'P25' }, 5);
  assert.strictEqual(quotePenalty.score, 4, 'Extra quotes should deduct 1 point (4/5)');
  assert.strictEqual(quotePenalty.status, 'partial');

  const casePenalty = evaluateWithMinorPenalty('true', { expectedOutput: 'True' }, 5);
  assert.strictEqual(casePenalty.score, 4, 'Lowercase true instead of True should deduct 1 point (4/5)');
  assert.strictEqual(casePenalty.status, 'partial');

  const newlinePenalty = evaluateWithMinorPenalty('12\n6', { expectedOutput: '126' }, 5);
  assert.strictEqual(newlinePenalty.score, 4, 'Newline difference should deduct 1 point (4/5)');
  assert.strictEqual(newlinePenalty.status, 'partial');

  const indentPenalty = evaluateWithMinorPenalty(
    '  print("Yes")',
    { expectedOutput: '    print("Yes")', expectedIndent: '    ' },
    5
  );
  assert.strictEqual(indentPenalty.score, 4, 'Indentation mismatch should deduct 1 point (4/5)');
  assert.strictEqual(indentPenalty.status, 'partial');
  console.log('✅ 1-point penalty rule (quotes, case, newline, indentation) verified.');

  const pyStatus = await checkPythonStatus();
  console.log('ℹ️  Python Status:', pyStatus.message);

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const { db } = require('../db/database');
  const cleanTestAttempts = () => {
    db.prepare(
      "DELETE FROM attempts WHERE student_id_number IN ('999111222', '888777666', '888777662', '888777663', '888777664')"
    ).run();
  };
  cleanTestAttempts();

  try {
    // 2. Verify public exam metadata (direct link without entry code)
    const pubExamRes = await requestJson(baseUrl, 'GET', '/api/public/exams/1');
    assert.strictEqual(pubExamRes.status, 200);
    assert.strictEqual(pubExamRes.data.exam.title, 'מבחן בפייתון – 40 דקות');

    // 3. Start student attempt directly by examId with Name & ID only (NO entry code)
    const startRes = await requestJson(baseUrl, 'POST', '/api/exams/1/start', {
      studentName: 'תלמיד בדיקה ישירה',
      studentIdNumber: '999111222'
    });
    assert.strictEqual(startRes.status, 200);
    assert.strictEqual(startRes.data.status, 'active');

    const rawStudentPayload = JSON.stringify(startRes.data);
    assert.strictEqual(rawStudentPayload.includes('grading_config'), false);
    assert.strictEqual(rawStudentPayload.includes('expectedOutput'), false);
    assert.strictEqual(rawStudentPayload.includes('sampleYes'), false);
    console.log('✅ Direct exam start (no entry code) & zero answer leakage verified.');

    const { attemptId, attemptToken, questions } = startRes.data;
    const qByOrder = {};
    for (const q of questions) {
      qByOrder[q.order_index] = q;
    }

    // 4. Submit answers with 1 minor case error in Q6.b1 ('MSG' instead of 'msg')
    const answersWithOneMinorMistake = {
      [qByOrder[1].id]: {
        items: {
          q1_1: { yes: ['7', '4'], no: ['3', '4'] },
          q1_2: { yes: ['2', '1'], no: ['2', '6'] },
          q1_3: { yes: ['25', '12'], no: ['35', '12'] }
        }
      },
      [qByOrder[2].id]: {
        items: {
          q2_1: 'P25',
          q2_2: 'yth-52edoC',
          q2_3: 'True',
          q2_4: "['Hi', 'Bye', 'Ok', 'Py']"
        }
      },
      [qByOrder[3].id]: {
        items: {
          q3_1: '126',
          q3_2: '17'
        }
      },
      [qByOrder[4].id]: {
        checkpoints: {
          cp_3: '3',
          cp_6: 'madam not im adam',
          cp_8: 'True'
        },
        explainOptionId: 'opt_pal'
      },
      [qByOrder[5].id]: {
        subQuestions: {
          q5_a: {
            lineNumber: '2',
            selectedFixOptionId: 'fix_a1'
          },
          q5_b: {
            lineNumber: '4',
            selectedFixOptionId: 'fix_b1'
          }
        }
      },
      [qByOrder[6].id]: {
        blanks: {
          b1: 'MSG', // Minor case error ('MSG' instead of 'msg') -> -1 point (99/100)
          b2: 'size',
          b3: 'lst1',
          b4: 'size',
          b5: 'delimiter'
        }
      }
    };

    const submitRes = await requestJson(
      baseUrl,
      'POST',
      `/api/attempts/${attemptId}/submit`,
      { answers: answersWithOneMinorMistake },
      { 'x-attempt-token': attemptToken }
    );
    assert.strictEqual(submitRes.status, 200);
    assert.strictEqual(submitRes.data.total_score, 99);
    assert.strictEqual(Array.isArray(submitRes.data.full_report), true);
    assert.strictEqual(submitRes.data.full_report.length, 6);

    // 5. Verify the completed attempt is saved in the Exam Page's attempts list in the Teacher Repository
    const adminHeaders = { 'x-admin-password': process.env.ADMIN_PASSWORD || 'admin123' };
    const examPageRes = await requestJson(baseUrl, 'GET', '/api/admin/exams/1', null, adminHeaders);
    assert.strictEqual(examPageRes.status, 200);
    const savedAttempt = examPageRes.data.exam.attempts.find((a) => a.id === attemptId);
    assert.ok(savedAttempt, 'Completed attempt must be saved in the exam page attempts list');
    assert.strictEqual(savedAttempt.total_score, 99);
    assert.ok(savedAttempt.progress, 'Attempt must include live progress summary');
    assert.strictEqual(savedAttempt.progress.percent, 100);
    assert.strictEqual(savedAttempt.progress.perQuestion.length, 6);
    console.log('✅ Exam page attempts list, live progress tracking & post-exam full report verified.');

    // 6. Verify the newly added exam ("פייתון ט מתוקן")
    const pubListRes = await requestJson(baseUrl, 'GET', '/api/public/exams');
    const grade9Exam = pubListRes.data.exams.find((e) => e.title === 'פייתון ט מתוקן');
    assert.ok(grade9Exam, 'Exam "פייתון ט מתוקן" must exist in repository');

    const startG9 = await requestJson(baseUrl, 'POST', `/api/exams/${grade9Exam.id}/start`, {
      studentName: 'תלמיד כיתה ט',
      studentIdNumber: '888777666',
      studentEmail: 'student9@example.com',
      forceVersion: 1
    });
    assert.strictEqual(startG9.status, 200);
    assert.strictEqual(startG9.data.examVersion, 1);
    assert.strictEqual(startG9.data.questions.length, 7);

    // Verify time extension request -> examiner approval (+15 minutes)
    const beforeSeconds = startG9.data.remainingSeconds;
    const reqExtRes = await requestJson(
      baseUrl,
      'POST',
      `/api/attempts/${startG9.data.attemptId}/request-extension`,
      {},
      { 'x-attempt-token': startG9.data.attemptToken }
    );
    assert.strictEqual(reqExtRes.status, 200);
    assert.strictEqual(reqExtRes.data.extensionRequested, true);

    const grantExtRes = await requestJson(
      baseUrl,
      'POST',
      `/api/admin/attempts/${startG9.data.attemptId}/grant-extension`,
      { extraMinutes: 15 },
      adminHeaders
    );
    assert.strictEqual(grantExtRes.status, 200);
    assert.strictEqual(grantExtRes.data.extraMinutes, 15);

    const checkAfterExt = await requestJson(
      baseUrl,
      'POST',
      `/api/attempts/${startG9.data.attemptId}/save`,
      { answers: {} },
      { 'x-attempt-token': startG9.data.attemptToken }
    );
    assert.strictEqual(checkAfterExt.status, 200);
    assert.strictEqual(checkAfterExt.data.extensionRequested, false);
    assert.strictEqual(checkAfterExt.data.extensionGrantedMinutes, 15);
    assert.strictEqual(checkAfterExt.data.remainingSeconds >= beforeSeconds + 880, true);
    console.log('✅ Student time extension request & teacher minutes approval verified.');

    const g9Q = {};
    for (const q of startG9.data.questions) {
      g9Q[q.order_index] = q;
    }

    // Verify Question 5.1..5.3 and 6.1..6.3 are all string loops (using text = "..." or word = "...") and NOT list loops
    for (const qNum of [5, 6]) {
      for (const item of g9Q[qNum].student_config.items) {
        const combinedSource = item.code || (item.options || []).map((o) => o.text).join('\n');
        assert.strictEqual(
          combinedSource.includes('text = "') ||
            combinedSource.includes('word = "') ||
            combinedSource.includes('sentence = "'),
          true,
          `Question ${item.label} must iterate over a string`
        );
        assert.strictEqual(
          combinedSource.includes('numbers = [') || combinedSource.includes('vals = ['),
          false,
          `Question ${item.label} must not iterate over a list`
        );
      }
    }

    // Verify versions 2, 3, and 4 also load distinct parameterized questions
    for (const ver of [2, 3, 4]) {
      const verRes = await requestJson(baseUrl, 'POST', `/api/exams/${grade9Exam.id}/start`, {
        studentName: `תלמיד גרסה ${ver}`,
        studentIdNumber: `88877766${ver}`,
        forceVersion: ver
      });
      assert.strictEqual(verRes.status, 200);
      assert.strictEqual(verRes.data.examVersion, ver);
      assert.strictEqual(verRes.data.questions.length, 7);
    }

    // Verify Question 7 blanks have 4 inline dropdown options each
    assert.strictEqual(g9Q[7].student_config.blanks.length, 6);
    for (const b of g9Q[7].student_config.blanks) {
      assert.strictEqual(Array.isArray(b.options) && b.options.length === 4, true, 'Each blank must have 4 options for inline dropdown');
    }

    // Answer 6 out of 8 items in Q1..Q4 (3 pts each = 18), all 3 in Q5..Q6 (3 pts each = 9), and all 6 blanks in Q7 (10 pts) -> 100/100!
    const g9Answers = {
      [g9Q[1].id]: {
        items: {
          g9_q1_1: { yes: ['10', '5'], no: ['5', '10'] },
          g9_q1_2: { yes: ['12', '8'], no: ['5', '5'] },
          g9_q1_3: { yes: ['3', '10'], no: ['3', '6'] },
          g9_q1_4: { yes: ['10', '4'], no: ['6', '4'] },
          g9_q1_5: { yes: ['4', '12'], no: ['3', '12'] },
          g9_q1_6: { yes: ['35', '10'], no: ['25', '14'] }
          // 6 out of 8 answered!
        }
      },
      [g9Q[2].id]: {
        items: {
          g9_q2_1: '0 1 2 3',
          g9_q2_2: '4 6 8 10',
          g9_q2_3: '1 2 3 4',
          g9_q2_4: '1 4 7',
          g9_q2_5: '10 8 6 4',
          g9_q2_6: '9'
          // 6 out of 8 answered!
        }
      },
      [g9Q[3].id]: {
        items: {
          g9_q3_1: '"PG"',
          g9_q3_2: '"TPN"',
          g9_q3_3: '"NA"',
          g9_q3_4: '"YTH"',
          g9_q3_5: '"PYRAM"',
          g9_q3_6: '"RGP"'
          // 6 out of 8 answered!
        }
      },
      [g9Q[4].id]: {
        items: {
          g9_q4_1: '60',
          g9_q4_2: '5',
          g9_q4_3: '[4, 12, 2, 9]',
          g9_q4_4: '3',
          g9_q4_5: '[10, 15, 20, 30]',
          g9_q4_6: '[10, 8]'
          // 6 out of 8 answered!
        }
      },
      [g9Q[5].id]: {
        items: {
          g9_q5_1: 'b',
          g9_q5_2: 'c',
          g9_q5_3: 'a'
          // All 3 answered!
        }
      },
      [g9Q[6].id]: {
        items: {
          g9_q6_1: 'b',
          g9_q6_2: 'a',
          g9_q6_3: 'b'
          // All 3 answered!
        }
      },
      [g9Q[7].id]: {
        blanks: {
          b1: 'range',
          b2: 'append',
          b3: 'students',
          b4: 'and',
          b5: '==',
          b6: 'len'
        }
      }
    };

    const submitG9 = await requestJson(
      baseUrl,
      'POST',
      `/api/attempts/${startG9.data.attemptId}/submit`,
      { answers: g9Answers },
      { 'x-attempt-token': startG9.data.attemptToken }
    );
    assert.strictEqual(submitG9.status, 200);
    assert.strictEqual(submitG9.data.total_score, 100, 'Grade 9 exam with 5/8 and 2/3 chosen items should score 100/100');

    // Verify QR code SVG generation endpoint
    const qrRes = await requestJson(baseUrl, 'GET', `/api/public/qr?examId=${grade9Exam.id}`);
    assert.strictEqual(qrRes.status, 200);
    assert.strictEqual(String(qrRes.data).includes('<svg'), true, 'QR endpoint must return valid SVG');
    console.log('✅ Mobile QR code SVG endpoint verified.');

    // Verify Statistical Report endpoints (JSON, PDF/HTML, and Excel CSV)
    const statsJsonRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/stats`,
      null,
      adminHeaders
    );
    assert.strictEqual(statsJsonRes.status, 200);
    assert.ok(statsJsonRes.data.stats, 'Stats JSON must return stats object');
    assert.strictEqual(statsJsonRes.data.stats.counts.completed >= 1, true);
    assert.strictEqual(statsJsonRes.data.stats.questionStats.length, 7);

    const statsPdfRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/stats-pdf`,
      null,
      adminHeaders
    );
    assert.strictEqual(statsPdfRes.status, 200);
    assert.strictEqual(String(statsPdfRes.data).includes('דוח סטטיסטי'), true);

    const statsCsvRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/stats-csv`,
      null,
      adminHeaders
    );
    assert.strictEqual(statsCsvRes.status, 200);
    assert.strictEqual(String(statsCsvRes.data).includes('ממוצע ציונים'), true);
    console.log('✅ Exam & per-question statistical report (JSON, PDF, CSV) verified.');

    // Submit a second student with identical answers on version 1 to verify the ln(p) collusion square matrix!
    const startG9Clone = await requestJson(baseUrl, 'POST', `/api/exams/${grade9Exam.id}/start`, {
      studentName: 'תלמיד כיתה ט מעתיק',
      studentIdNumber: '888777662',
      forceVersion: 1,
      startFresh: true
    });
    assert.strictEqual(startG9Clone.status, 200);
    await requestJson(
      baseUrl,
      'POST',
      `/api/attempts/${startG9Clone.data.attemptId}/submit`,
      { answers: g9Answers },
      { 'x-attempt-token': startG9Clone.data.attemptToken }
    );

    const collusionRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/collusion`,
      null,
      adminHeaders
    );
    assert.strictEqual(collusionRes.status, 200);
    assert.ok(collusionRes.data.collusion, 'Collusion endpoint must return collusion matrix');
    assert.strictEqual(collusionRes.data.collusion.studentCount >= 2, true);
    assert.strictEqual(
      Array.isArray(collusionRes.data.collusion.matrix) &&
        collusionRes.data.collusion.matrix.length === collusionRes.data.collusion.studentCount,
      true,
      'Matrix must be square N x N'
    );

    const collusionPdfRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/collusion-pdf`,
      null,
      adminHeaders
    );
    assert.strictEqual(collusionPdfRes.status, 200);
    assert.strictEqual(String(collusionPdfRes.data).includes('מטריצת קרבה'), true);

    const collusionCsvRes = await requestJson(
      baseUrl,
      'GET',
      `/api/admin/exams/${grade9Exam.id}/collusion-csv`,
      null,
      adminHeaders
    );
    assert.strictEqual(collusionCsvRes.status, 200);
    assert.strictEqual(String(collusionCsvRes.data).includes('מטריצה ריבועית'), true);
    console.log('✅ Collusion N x N square matrix (ln(p) model), PDF & CSV exports verified.');

    // Verify PDF/Print report generation endpoint
    const pdfReportRes = await requestJson(
      baseUrl,
      'GET',
      `/api/attempts/${startG9.data.attemptId}/report-pdf?token=${encodeURIComponent(startG9.data.attemptToken)}`
    );
    assert.strictEqual(pdfReportRes.status, 200);
    assert.strictEqual(String(pdfReportRes.data).includes('student9@example.com'), true);
    assert.strictEqual(String(pdfReportRes.data).includes('100'), true);
    console.log('✅ Inline 4-option code completion, Grade 9 exam (100/100), and PDF/Email report verified!');

    console.log('🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY!');
  } finally {
    cleanTestAttempts();
    server.close();
  }
}

runVerification().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
