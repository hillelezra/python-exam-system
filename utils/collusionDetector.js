const { db } = require('../db/database');
const { gradeExamAttempt } = require('./grader');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const VERSION_LABELS = {
  1: "גרסה א'",
  2: "גרסה ב'",
  3: "גרסה ג'",
  4: "גרסה ד'"
};

function round2(num) {
  return Math.round((Number(num) || 0) * 100) / 100;
}

function round1(num) {
  return Math.round((Number(num) || 0) * 10) / 10;
}

function normalizeAnswerKey(rawStr) {
  const s = String(rawStr ?? '').trim();
  if (
    !s ||
    s.includes('לא נבחרה') ||
    s.includes('לא הוזנה') ||
    s.includes('לא נבחר') ||
    s === 'קלט ל-YES: (ריק) | קלט ל-NO: (ריק)'
  ) {
    return '';
  }
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Computes the N x N square similarity matrix for an exam using the Information-Content / Surprisal model:
 * For each sub-item k where student A and student B gave the same non-empty answer v:
 *   p_k = (number of students in class who answered v on item k) / N
 *   itemScore = |ln(p_k)| = -ln(p_k)
 * If their answers differ (or are empty), itemScore = 0.
 * Total pair score = sum of itemScore over all sub-items.
 */
async function computeExamCollusionMatrix(examId) {
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;

  const questions = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
    .all(examId);

  // Include all attempts that have been submitted, expired, or have answers entered
  const rawAttempts = db
    .prepare('SELECT * FROM attempts WHERE exam_id = ? ORDER BY id ASC')
    .all(examId);

  const validAttempts = rawAttempts.filter((a) => {
    if (a.status === 'submitted' || a.status === 'expired') return true;
    try {
      const ans = JSON.parse(a.answers_json || '{}');
      return Object.keys(ans).length > 0;
    } catch (_) {
      return false;
    }
  });

  const N = validAttempts.length;

  // Ensure every attempt has graded details so we have uniform per-item studentAnswerDisplay and status
  const studentRecords = [];
  const itemMetaMap = new Map(); // subKey -> { subKey, questionId, questionOrder, questionTitle, questionType, itemLabel, isFreeInput }

  for (const att of validAttempts) {
    let details = {};
    try {
      details = JSON.parse(att.grading_details_json || '{}');
    } catch (_) {
      details = {};
    }
    const savedAnswers = JSON.parse(att.answers_json || '{}');
    if (!details || Object.keys(details).length === 0) {
      const gRes = await gradeExamAttempt(
        questions,
        savedAnswers,
        att.manual_score_adjust || 0,
        att.exam_version || 1
      );
      details = gRes.questionDetails || {};
    }

    const itemsMap = {}; // subKey -> { canonicalKey, displayValue, status, isCorrect, isFreeInput }

    questions.forEach((q, qIdx) => {
      const qOrder = q.order_index || qIdx + 1;
      const qDet = details[q.id] || details[String(q.id)];
      const repItems = (qDet && qDet.report && qDet.report.items) || [];
      const isFreeInputQuestion = q.question_type === 'input_pair_yes_no';

      repItems.forEach((rIt) => {
        const subKey = `q${q.id}_${rIt.id}`;
        if (!itemMetaMap.has(subKey)) {
          itemMetaMap.set(subKey, {
            subKey,
            questionId: q.id,
            questionOrder: qOrder,
            questionTitle: q.title,
            questionType: q.question_type,
            itemId: rIt.id,
            itemLabel: `ש${qOrder} (${rIt.label || rIt.id})`,
            isFreeInput: isFreeInputQuestion
          });
        }

        const canonicalKey = normalizeAnswerKey(rIt.studentAnswerDisplay);
        if (canonicalKey !== '') {
          itemsMap[subKey] = {
            canonicalKey,
            displayValue: String(rIt.studentAnswerDisplay || '').trim(),
            correctDisplay: String(rIt.correctAnswerDisplay || '').trim(),
            status: rIt.status || 'wrong',
            isCorrect: rIt.status === 'correct',
            isFreeInput: isFreeInputQuestion
          };
        }
      });
    });

    studentRecords.push({
      attemptId: att.id,
      studentName: att.student_name,
      studentIdNumber: att.student_id_number,
      examVersion: att.exam_version || 1,
      versionLabel: VERSION_LABELS[att.exam_version || 1] || `גרסה ${att.exam_version || 1}`,
      status: att.status,
      totalScore: round1(att.total_score ?? 0),
      itemsMap
    });
  }

  // Compute class frequency counts for each subKey and canonicalKey
  // freqMap[subKey][canonicalKey] = count of students in the class who gave that exact answer
  const freqMap = {};
  for (const subKey of itemMetaMap.keys()) {
    freqMap[subKey] = {};
  }
  for (const stu of studentRecords) {
    for (const [subKey, ansObj] of Object.entries(stu.itemsMap)) {
      if (!freqMap[subKey]) freqMap[subKey] = {};
      freqMap[subKey][ansObj.canonicalKey] = (freqMap[subKey][ansObj.canonicalKey] || 0) + 1;
    }
  }

  // Build N x N square matrix and pairwise detailed breakdowns
  const matrix = Array.from({ length: N }, () => Array.from({ length: N }, () => null));
  const pairDetails = {};
  const allPairsList = [];
  let maxFullScore = 0;
  let maxSuspiciousScore = 0;

  for (let i = 0; i < N; i++) {
    matrix[i][i] = {
      isSelf: true,
      fullScore: 0,
      rawNegativeLnSum: 0,
      suspiciousOnlyScore: 0,
      sharedItemsCount: 0,
      sharedWrongCount: 0,
      sharedFreeInputCount: 0
    };

    for (let j = i + 1; j < N; j++) {
      const stuA = studentRecords[i];
      const stuB = studentRecords[j];

      let fullScore = 0;
      let rawNegativeLnSum = 0;
      let suspiciousOnlyScore = 0;
      let sharedItemsCount = 0;
      let sharedWrongCount = 0;
      let sharedFreeInputCount = 0;
      const sharedItems = [];

      for (const [subKey, meta] of itemMetaMap.entries()) {
        const ansA = stuA.itemsMap[subKey];
        const ansB = stuB.itemsMap[subKey];

        // If one didn't answer or their answers are different -> score for this item is 0
        if (!ansA || !ansB || ansA.canonicalKey !== ansB.canonicalKey) {
          continue;
        }

        // Their answers are identical! Compute class proportion p_k
        const classCount = (freqMap[subKey] && freqMap[subKey][ansA.canonicalKey]) || 2;
        const p = N > 0 ? classCount / N : 1;
        const rawLn = Math.log(p); // <= 0 (e.g. ln(0.4) = -0.9163)
        const absLn = Math.abs(rawLn); // -ln(p) >= 0 (e.g. 0.9163)

        const isWrongOrPartial = !ansA.isCorrect;
        const isFreeInput = Boolean(meta.isFreeInput);
        const isSuspiciousItem = isWrongOrPartial || isFreeInput;

        fullScore += absLn;
        rawNegativeLnSum += rawLn;
        sharedItemsCount += 1;

        if (isWrongOrPartial) sharedWrongCount += 1;
        if (isFreeInput) sharedFreeInputCount += 1;
        if (isSuspiciousItem) {
          suspiciousOnlyScore += absLn;
        }

        sharedItems.push({
          subKey,
          questionOrder: meta.questionOrder,
          questionTitle: meta.questionTitle,
          itemLabel: meta.itemLabel,
          answerDisplay: ansA.displayValue,
          correctDisplay: ansA.correctDisplay,
          isCorrect: ansA.isCorrect,
          isWrongOrPartial,
          isFreeInput,
          classCount,
          classTotal: N,
          classProportion: round2(p),
          classPercent: round1(p * 100),
          rawLn: round2(rawLn),
          absLnScore: round2(absLn)
        });
      }

      const roundedFull = round2(fullScore);
      const roundedRawNeg = round2(rawNegativeLnSum);
      const roundedSusp = round2(suspiciousOnlyScore);

      if (roundedFull > maxFullScore) maxFullScore = roundedFull;
      if (roundedSusp > maxSuspiciousScore) maxSuspiciousScore = roundedSusp;

      const sameVersion = stuA.examVersion === stuB.examVersion;

      // Determine suspicion level badge
      let suspicionLevel = 'low';
      let suspicionLabel = 'נמוך';
      if (sharedWrongCount >= 3 || roundedSusp >= 4.5 || roundedFull >= 14) {
        suspicionLevel = 'high';
        suspicionLabel = 'חשד גבוה';
      } else if (sharedWrongCount >= 2 || roundedSusp >= 2.5 || roundedFull >= 9) {
        suspicionLevel = 'medium';
        suspicionLabel = 'חשד בינוני';
      }

      const cellData = {
        isSelf: false,
        i,
        j,
        attemptIdA: stuA.attemptId,
        attemptIdB: stuB.attemptId,
        studentNameA: stuA.studentName,
        studentNameB: stuB.studentName,
        versionLabelA: stuA.versionLabel,
        versionLabelB: stuB.versionLabel,
        sameVersion,
        fullScore: roundedFull,
        rawNegativeLnSum: roundedRawNeg,
        suspiciousOnlyScore: roundedSusp,
        sharedItemsCount,
        sharedWrongCount,
        sharedFreeInputCount,
        suspicionLevel,
        suspicionLabel
      };

      matrix[i][j] = cellData;
      matrix[j][i] = {
        ...cellData,
        i: j,
        j: i,
        attemptIdA: stuB.attemptId,
        attemptIdB: stuA.attemptId,
        studentNameA: stuB.studentName,
        studentNameB: stuA.studentName,
        versionLabelA: stuB.versionLabel,
        versionLabelB: stuA.versionLabel
      };

      const pairKey = `${Math.min(stuA.attemptId, stuB.attemptId)}_${Math.max(stuA.attemptId, stuB.attemptId)}`;
      pairDetails[pairKey] = {
        ...cellData,
        sharedItems: sharedItems.sort((a, b) => b.absLnScore - a.absLnScore)
      };

      allPairsList.push(cellData);
    }
  }

  // Sort top pairs by fullScore descending (with sharedWrongCount tie-breaker)
  const topPairs = allPairsList
    .slice()
    .sort((a, b) => b.fullScore - a.fullScore || b.suspiciousOnlyScore - a.suspiciousOnlyScore)
    .slice(0, 15);

  return {
    exam: {
      id: exam.id,
      title: exam.title
    },
    generatedAt: new Date().toLocaleString('he-IL'),
    studentCount: N,
    totalSubItems: itemMetaMap.size,
    maxFullScore,
    maxSuspiciousScore,
    students: studentRecords.map((s, idx) => ({
      index: idx,
      attemptId: s.attemptId,
      studentName: s.studentName,
      studentIdNumber: s.studentIdNumber,
      examVersion: s.examVersion,
      versionLabel: s.versionLabel,
      status: s.status,
      totalScore: s.totalScore
    })),
    matrix,
    topPairs,
    pairDetails
  };
}

/**
 * Generates a standalone printable / PDF-ready HTML report of the N x N collusion matrix and top pairs.
 */
function buildPrintableCollusionHtml(data, mode = 'full', autoPrint = true) {
  const { exam, generatedAt, students, matrix, topPairs } = data;
  const isSuspMode = mode === 'suspicious';
  const maxVal = isSuspMode ? data.maxSuspiciousScore || 1 : data.maxFullScore || 1;

  const headerCols = students
    .map(
      (s, idx) =>
        `<th style="text-align:center; font-size:0.78rem; padding:6px;">(${idx + 1})<br>${escapeHtml(s.studentName)}<br><span style="font-weight:400; color:#64748b;">${escapeHtml(s.versionLabel)}</span></th>`
    )
    .join('');

  const matrixRows = students
    .map((sRow, i) => {
      const cells = students
        .map((_, j) => {
          const cell = matrix[i][j];
          if (!cell || cell.isSelf) {
            return `<td style="background:#f1f5f9; text-align:center; color:#94a3b8; font-weight:700;">—</td>`;
          }
          const val = isSuspMode ? cell.suspiciousOnlyScore : cell.fullScore;
          const ratio = maxVal > 0 ? Math.min(1, val / maxVal) : 0;
          const bg =
            val === 0
              ? '#ffffff'
              : ratio >= 0.75
              ? '#fecaca'
              : ratio >= 0.45
              ? '#fef08a'
              : '#dcfce7';
          return `<td style="background:${bg}; text-align:center; font-weight:700; font-family:Consolas,monospace;">
            ${val.toFixed(2)}
            ${cell.sharedWrongCount > 0 ? `<div style="font-size:0.68rem; color:#b91c1c;">(${cell.sharedWrongCount} שגויות)</div>` : ''}
          </td>`;
        })
        .join('');

      return `
        <tr>
          <th style="white-space:nowrap; text-align:right;">(${i + 1}) ${escapeHtml(sRow.studentName)} <span style="font-weight:400; font-size:0.76rem; color:#475569;">(${escapeHtml(sRow.versionLabel)} | ציון ${sRow.totalScore})</span></th>
          ${cells}
        </tr>
      `;
    })
    .join('');

  const topPairsRows = topPairs
    .map(
      (p, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(p.studentNameA)}</strong> (${escapeHtml(p.versionLabelA)})</td>
        <td><strong>${escapeHtml(p.studentNameB)}</strong> (${escapeHtml(p.versionLabelB)})</td>
        <td style="font-weight:800; color:#1d4ed8;">${p.fullScore.toFixed(2)} <span style="font-size:0.78rem; color:#64748b;">(ln=${p.rawNegativeLnSum.toFixed(2)})</span></td>
        <td style="font-weight:800; color:#b91c1c;">${p.suspiciousOnlyScore.toFixed(2)}</td>
        <td>${p.sharedItemsCount} סעיפים (${p.sharedWrongCount} טעויות זהות)</td>
        <td><strong>${escapeHtml(p.suspicionLabel)}</strong></td>
      </tr>
    `
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>דוח בדיקת העתקות (מטריצת קרבה) – ${escapeHtml(exam.title)}</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      line-height: 1.45;
    }
    .report-wrap {
      max-width: 1120px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 24px;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 2px solid #e2e8f0;
    }
    .btn-print {
      background: #2563eb;
      color: #ffffff;
      border: none;
      padding: 10px 18px;
      border-radius: 6px;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0 22px;
      font-size: 0.84rem;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
    }
    th {
      background: #f1f5f9;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .report-wrap { border: none; padding: 0; max-width: 100%; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="report-wrap">
    <div class="toolbar">
      <div><strong>🕵️ מערכת בדיקת העתקות – מטריצת קרבה ריבועית (מודל Σ |ln(p)|)</strong></div>
      <button class="btn-print" onclick="window.print()">📄 שמור כ-PDF / הדפס מטריצה</button>
    </div>

    <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:14px 18px; margin-bottom:18px;">
      <h1 style="margin:0 0 6px; font-size:1.35rem; color:#1e3a8a;">דוח בדיקת העתקות: ${escapeHtml(exam.title)}</h1>
      <div style="font-size:0.88rem; color:#334155;">
        מועד הפקה: <strong>${escapeHtml(generatedAt)}</strong> • מספר נבחנים במטריצה: <strong>${students.length}</strong><br>
        <strong>מודל החישוב:</strong> עבור כל סעיף שבו שני תלמידים ענו תשובה שונה הציון הוא <strong>0</strong>. אם ענו תשובה זהה, מחושב אחוז התלמידים בכיתה שענו כמוהם (<em>p</em>) והציון לסעיף הוא <strong>|ln(p)| = -ln(p)</strong> (למשל עבור 40% מהכיתה: <code>|ln(0.4)| = 0.92</code>). סכום כל הסעיפים מופיע במשבצת ההצטלבות. ציון גבוה מצביע על קרבה חריגה וחשד להעתקה.
      </div>
    </div>

    <h2 style="font-size:1.12rem; margin:16px 0 8px;">1. המטריצה הריבועית (${isSuspMode ? 'ממוקד חשד: טעויות וקלטים חופשיים זהים' : 'המודל המלא: כל התשובות הזהות'})</h2>
    <div style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th>תלמיד/ה</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>${matrixRows}</tbody>
      </table>
    </div>

    ${
      topPairsRows
        ? `<h2 style="font-size:1.12rem; margin:20px 0 8px;">2. דירוג הזוגות בעלי ציון הקרבה הגבוה ביותר</h2>
           <table>
             <thead>
               <tr>
                 <th>#</th>
                 <th>תלמיד/ה א'</th>
                 <th>תלמיד/ה ב'</th>
                 <th>ציון קרבה כולל Σ|ln(p)|</th>
                 <th>ציון טעויות/קלט חופשי זהה</th>
                 <th>סעיפים זהים</th>
                 <th>רמת חשד</th>
               </tr>
             </thead>
             <tbody>${topPairsRows}</tbody>
           </table>`
        : ''
    }
  </div>
  ${autoPrint ? `<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 350); });</script>` : ''}
</body>
</html>`;
}

/**
 * Generates an Excel-compatible UTF-8 BOM CSV containing the N x N square matrix and top pairs list.
 */
function buildCollusionCsv(data) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [];

  lines.push([esc(`דוח בדיקת העתקות (מטריצת קרבה Σ|ln(p)|): ${data.exam.title}`), esc(`הופק: ${data.generatedAt}`)].join(','));
  lines.push('');

  // 1. N x N Square Matrix (Full Model)
  lines.push([esc('מטריצה ריבועית - ציון קרבה כולל Σ|ln(p)|')].join(','));
  const headerRow = ['תלמיד/ה', ...data.students.map((s, i) => `(${i + 1}) ${s.studentName} [${s.versionLabel}]`)];
  lines.push(headerRow.map(esc).join(','));

  data.students.forEach((sRow, i) => {
    const rowCells = data.students.map((_, j) => {
      const cell = data.matrix[i][j];
      if (!cell || cell.isSelf) return '—';
      return cell.fullScore.toFixed(2);
    });
    lines.push([esc(`(${i + 1}) ${sRow.studentName} [${sRow.versionLabel}]`), ...rowCells.map(esc)].join(','));
  });
  lines.push('');

  // 2. Top Pairs Table
  lines.push([
    esc('דירוג'),
    esc("תלמיד/ה א'"),
    esc("גרסה א'"),
    esc("תלמיד/ה ב'"),
    esc("גרסה ב'"),
    esc('ציון קרבה כולל Σ|ln(p)|'),
    esc('סכום ln(p) שלילי מקורי'),
    esc('ציון טעויות וקלטים חופשיים זהים'),
    esc('מספר סעיפים זהים'),
    esc('מספר טעויות זהות'),
    esc('רמת חשד')
  ].join(','));

  data.topPairs.forEach((p, idx) => {
    lines.push([
      esc(idx + 1),
      esc(p.studentNameA),
      esc(p.versionLabelA),
      esc(p.studentNameB),
      esc(p.versionLabelB),
      esc(p.fullScore.toFixed(2)),
      esc(p.rawNegativeLnSum.toFixed(2)),
      esc(p.suspiciousOnlyScore.toFixed(2)),
      esc(p.sharedItemsCount),
      esc(p.sharedWrongCount),
      esc(p.suspicionLabel)
    ].join(','));
  });

  return '\uFEFF' + lines.join('\r\n');
}

module.exports = {
  computeExamCollusionMatrix,
  buildPrintableCollusionHtml,
  buildCollusionCsv
};
