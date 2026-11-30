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

function round1(num) {
  return Math.round((Number(num) || 0) * 10) / 10;
}

/**
 * Computes comprehensive exam-level, version-level, section-level, question-level,
 * and sub-item-level statistics for a given exam.
 */
async function computeExamStatistics(examId) {
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;

  const sections = JSON.parse(exam.sections_json || '[]');
  const questions = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC')
    .all(examId);
  const attempts = db
    .prepare('SELECT * FROM attempts WHERE exam_id = ? ORDER BY id DESC')
    .all(examId);

  const counts = {
    total: attempts.length,
    completed: 0,
    active: 0,
    disqualified: 0
  };

  const completedAttempts = [];
  for (const att of attempts) {
    if (att.status === 'submitted' || att.status === 'expired') {
      counts.completed += 1;
      completedAttempts.push(att);
    } else if (att.status === 'active') {
      counts.active += 1;
    } else if (att.status === 'disqualified') {
      counts.disqualified += 1;
    }
  }

  // Ensure every completed attempt has parsed grading_details
  const gradedDetailsByAttempt = [];
  for (const att of completedAttempts) {
    let details = {};
    try {
      details = JSON.parse(att.grading_details_json || '{}');
    } catch (_) {
      details = {};
    }
    if (!details || Object.keys(details).length === 0) {
      const savedAnswers = JSON.parse(att.answers_json || '{}');
      const gRes = await gradeExamAttempt(
        questions,
        savedAnswers,
        att.manual_score_adjust || 0,
        att.exam_version || 1
      );
      details = gRes.questionDetails || {};
    }
    gradedDetailsByAttempt.push({
      attempt: att,
      details,
      sectionScores: JSON.parse(att.section_scores_json || '{}')
    });
  }

  // 1. Overall Score Metrics (based on completed attempts)
  const scores = completedAttempts
    .map((a) => Number(a.total_score ?? 0))
    .sort((a, b) => a - b);
  const n = scores.length;

  let avgScore = 0;
  let medianScore = 0;
  let stdDev = 0;
  let minScore = 0;
  let maxScore = 0;
  let passCount = 0;
  let excelCount = 0;
  let avgDurationMinutes = 0;

  if (n > 0) {
    const sum = scores.reduce((acc, s) => acc + s, 0);
    avgScore = round1(sum / n);
    minScore = round1(scores[0]);
    maxScore = round1(scores[n - 1]);
    medianScore =
      n % 2 === 1
        ? round1(scores[Math.floor(n / 2)])
        : round1((scores[n / 2 - 1] + scores[n / 2]) / 2);

    const variance = scores.reduce((acc, s) => acc + Math.pow(s - avgScore, 2), 0) / n;
    stdDev = round1(Math.sqrt(variance));

    passCount = scores.filter((s) => s >= 56).length;
    excelCount = scores.filter((s) => s >= 90).length;

    const durations = completedAttempts
      .filter((a) => a.started_at && a.submitted_at && a.submitted_at >= a.started_at)
      .map((a) => (a.submitted_at - a.started_at) / 60000);
    if (durations.length > 0) {
      avgDurationMinutes = round1(durations.reduce((acc, d) => acc + d, 0) / durations.length);
    }
  }

  // 2. Score Distribution Histogram
  const buckets = [
    { id: '90_100', label: '90–100 (מצטיינים)', min: 90, max: 100, count: 0, color: '#16a34a' },
    { id: '80_89', label: '80–89 (טוב מאוד)', min: 80, max: 89.99, count: 0, color: '#2563eb' },
    { id: '70_79', label: '70–79 (טוב)', min: 70, max: 79.99, count: 0, color: '#0284c7' },
    { id: '56_69', label: '56–69 (עובר)', min: 56, max: 69.99, count: 0, color: '#d97706' },
    { id: '0_55', label: '0–55 (נכשל)', min: 0, max: 55.99, count: 0, color: '#dc2626' }
  ];

  for (const s of scores) {
    const b = buckets.find((x) => s >= x.min && s <= x.max) || buckets[buckets.length - 1];
    b.count += 1;
  }
  const distribution = buckets.map((b) => ({
    ...b,
    percent: n > 0 ? round1((b.count / n) * 100) : 0
  }));

  // 3. Breakdown by Exam Version (גרסה א' - ד')
  const versionMap = {};
  for (const v of [1, 2, 3, 4]) {
    versionMap[v] = {
      version: v,
      label: VERSION_LABELS[v],
      completedCount: 0,
      activeCount: 0,
      scores: []
    };
  }
  for (const att of attempts) {
    const v = att.exam_version || 1;
    if (!versionMap[v]) {
      versionMap[v] = { version: v, label: `גרסה ${v}`, completedCount: 0, activeCount: 0, scores: [] };
    }
    if (att.status === 'submitted' || att.status === 'expired') {
      versionMap[v].completedCount += 1;
      versionMap[v].scores.push(Number(att.total_score ?? 0));
    } else if (att.status === 'active') {
      versionMap[v].activeCount += 1;
    }
  }
  const versionStats = Object.values(versionMap)
    .filter((v) => v.completedCount > 0 || v.activeCount > 0)
    .map((v) => {
      const vAvg =
        v.scores.length > 0
          ? round1(v.scores.reduce((a, b) => a + b, 0) / v.scores.length)
          : 0;
      const vMin = v.scores.length > 0 ? round1(Math.min(...v.scores)) : 0;
      const vMax = v.scores.length > 0 ? round1(Math.max(...v.scores)) : 0;
      return {
        version: v.version,
        label: v.label,
        completedCount: v.completedCount,
        activeCount: v.activeCount,
        avgScore: vAvg,
        minScore: vMin,
        maxScore: vMax
      };
    });

  // 4. Breakdown by Exam Section
  const sectionStats = sections.map((sec) => {
    const maxPts = Number(sec.maxPoints || 0);
    const secScoresList = gradedDetailsByAttempt
      .map((g) => (g.sectionScores[sec.id] ? Number(g.sectionScores[sec.id].score || 0) : 0));
    const avgPts =
      secScoresList.length > 0
        ? round1(secScoresList.reduce((a, b) => a + b, 0) / secScoresList.length)
        : 0;
    const successRate = maxPts > 0 && secScoresList.length > 0 ? round1((avgPts / maxPts) * 100) : 0;
    return {
      id: sec.id,
      title: sec.title,
      subtitle: sec.subtitle || '',
      maxPoints: maxPts,
      avgScore: avgPts,
      successRate
    };
  });

  // 5. Detailed Per-Question & Per-Sub-Item Analytics
  const questionStats = questions.map((q, idx) => {
    const maxPts = Number(q.points || 0);
    const rawStudentCfg = JSON.parse(q.student_config_json || '{}');
    const baseCfg = (rawStudentCfg.versions && rawStudentCfg.versions['1'])
      ? rawStudentCfg.versions['1']
      : rawStudentCfg;

    let qScoresSum = 0;
    let fullScoreCount = 0;
    let partialScoreCount = 0;
    let zeroScoreCount = 0;

    // Track sub-items from report items
    const subItemTracker = new Map();

    // Pre-seed sub-item labels in order
    const preItems =
      baseCfg.items ||
      baseCfg.checkpoints ||
      baseCfg.subQuestions ||
      baseCfg.blanks ||
      [];
    for (const it of preItems) {
      const itemId = it.id;
      const itemLabel = it.label || (it.number ? `השלמה ${it.number}` : itemId);
      subItemTracker.set(itemId, {
        id: itemId,
        label: itemLabel,
        answeredCount: 0,
        correctCount: 0,
        partialCount: 0,
        wrongCount: 0,
        unansweredCount: 0,
        scoreSum: 0,
        maxPoints: Number(it.points || 0)
      });
    }

    for (const g of gradedDetailsByAttempt) {
      const qDet = g.details[q.id] || g.details[String(q.id)];
      const qScore = qDet ? Number(qDet.score || 0) : 0;
      qScoresSum += qScore;

      if (qScore >= maxPts - 0.05 && maxPts > 0) {
        fullScoreCount += 1;
      } else if (qScore > 0) {
        partialScoreCount += 1;
      } else {
        zeroScoreCount += 1;
      }

      const repItems = (qDet && qDet.report && qDet.report.items) || [];
      for (const rIt of repItems) {
        if (!subItemTracker.has(rIt.id)) {
          subItemTracker.set(rIt.id, {
            id: rIt.id,
            label: rIt.label || rIt.id,
            answeredCount: 0,
            correctCount: 0,
            partialCount: 0,
            wrongCount: 0,
            unansweredCount: 0,
            scoreSum: 0,
            maxPoints: Number(rIt.maxPoints || 0)
          });
        }
        const entry = subItemTracker.get(rIt.id);
        entry.maxPoints = Number(rIt.maxPoints || entry.maxPoints || 0);
        entry.scoreSum += Number(rIt.score || 0);

        const disp = String(rIt.studentAnswerDisplay || '');
        const isUnanswered =
          disp.includes('לא נבחרה') ||
          disp.includes('לא הוזנה') ||
          disp.includes('לא נבחר') ||
          disp === 'קלט ל-YES: (ריק) | קלט ל-NO: (ריק)';

        if (isUnanswered) {
          entry.unansweredCount += 1;
        } else {
          entry.answeredCount += 1;
        }

        if (rIt.status === 'correct') {
          entry.correctCount += 1;
        } else if (rIt.status === 'partial') {
          entry.partialCount += 1;
        } else {
          entry.wrongCount += 1;
        }
      }
    }

    const avgQScore = n > 0 ? round1(qScoresSum / n) : 0;
    const successRate = n > 0 && maxPts > 0 ? round1((avgQScore / maxPts) * 100) : 0;
    const difficultyLabel =
      n === 0
        ? 'טרם הוגש'
        : successRate >= 80
        ? 'קלה (הצלחה גבוהה)'
        : successRate >= 60
        ? 'בינונית'
        : 'מאתגרת (דורשת חיזוק)';

    const subItems = Array.from(subItemTracker.values()).map((sub) => {
      const avgSubScore = n > 0 ? round1(sub.scoreSum / n) : 0;
      const accuracyAmongAnswered =
        sub.answeredCount > 0
          ? round1(((sub.correctCount + sub.partialCount * 0.5) / sub.answeredCount) * 100)
          : 0;
      const overallSuccessRate =
        n > 0 && sub.maxPoints > 0 ? round1((avgSubScore / sub.maxPoints) * 100) : 0;
      const selectionRate = n > 0 ? round1((sub.answeredCount / n) * 100) : 0;

      return {
        ...sub,
        avgScore: avgSubScore,
        selectionRate,
        accuracyAmongAnswered,
        overallSuccessRate
      };
    });

    return {
      questionId: q.id,
      orderIndex: q.order_index || idx + 1,
      title: q.title,
      questionType: q.question_type,
      maxPoints: maxPts,
      avgScore: avgQScore,
      successRate,
      difficultyLabel,
      fullScoreCount,
      partialScoreCount,
      zeroScoreCount,
      fullScorePercent: n > 0 ? round1((fullScoreCount / n) * 100) : 0,
      partialScorePercent: n > 0 ? round1((partialScoreCount / n) * 100) : 0,
      zeroScorePercent: n > 0 ? round1((zeroScoreCount / n) * 100) : 0,
      subItems
    };
  });

  // Identify easiest and hardest questions (when n > 0)
  let easiestQuestion = null;
  let hardestQuestion = null;
  if (n > 0 && questionStats.length > 0) {
    const sortedBySuccess = questionStats.slice().sort((a, b) => b.successRate - a.successRate);
    easiestQuestion = {
      title: sortedBySuccess[0].title,
      successRate: sortedBySuccess[0].successRate
    };
    hardestQuestion = {
      title: sortedBySuccess[sortedBySuccess.length - 1].title,
      successRate: sortedBySuccess[sortedBySuccess.length - 1].successRate
    };
  }

  return {
    exam: {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      duration_minutes: exam.duration_minutes
    },
    generatedAt: new Date().toLocaleString('he-IL'),
    counts,
    overall: {
      avgScore,
      medianScore,
      stdDev,
      minScore,
      maxScore,
      passCount,
      passRate: n > 0 ? round1((passCount / n) * 100) : 0,
      excelCount,
      excelRate: n > 0 ? round1((excelCount / n) * 100) : 0,
      avgDurationMinutes,
      easiestQuestion,
      hardestQuestion
    },
    distribution,
    versionStats,
    sectionStats,
    questionStats
  };
}

/**
 * Generates a standalone printable / PDF-ready HTML document for the exam's statistical report.
 */
function buildPrintableStatsHtml(stats, autoPrint = true) {
  const { exam, counts, overall, distribution, versionStats, sectionStats, questionStats, generatedAt } = stats;

  const distRows = distribution
    .map(
      (b) => `
      <tr>
        <td><strong>${escapeHtml(b.label)}</strong></td>
        <td>${b.count} תלמידים</td>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="width:140px; height:12px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
              <div style="width:${b.percent}%; height:100%; background:${b.color};"></div>
            </div>
            <strong>${b.percent}%</strong>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  const versionRows = versionStats
    .map(
      (v) => `
      <tr>
        <td><strong>${escapeHtml(v.label)}</strong></td>
        <td>${v.completedCount} (פעילים: ${v.activeCount})</td>
        <td><strong>${v.avgScore}</strong></td>
        <td>${v.minScore} – ${v.maxScore}</td>
      </tr>
    `
    )
    .join('');

  const sectionRows = sectionStats
    .map(
      (s) => `
      <tr>
        <td><strong>${escapeHtml(s.title)}</strong></td>
        <td>${s.avgScore} / ${s.maxPoints}</td>
        <td><strong>${s.successRate}%</strong></td>
      </tr>
    `
    )
    .join('');

  const questionsHtml = questionStats
    .map((q) => {
      const subRows = (q.subItems || [])
        .map(
          (sub) => `
          <tr>
            <td><strong>${escapeHtml(sub.label)}</strong></td>
            <td>${sub.answeredCount} / ${counts.completed} (${sub.selectionRate}%)</td>
            <td style="color:#16a34a; font-weight:700;">${sub.correctCount}</td>
            <td style="color:#d97706; font-weight:700;">${sub.partialCount}</td>
            <td style="color:#dc2626; font-weight:700;">${sub.wrongCount - sub.unansweredCount >= 0 ? sub.wrongCount - sub.unansweredCount : 0}</td>
            <td><strong>${sub.accuracyAmongAnswered}%</strong></td>
          </tr>
        `
        )
        .join('');

      return `
        <div style="border:1px solid #cbd5e1; border-radius:10px; padding:16px; margin-bottom:16px; page-break-inside:avoid; background:#fff;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:10px;">
            <div>
              <h3 style="margin:0; font-size:1.08rem; color:#1e3a8a;">${escapeHtml(q.title)}</h3>
              <div style="font-size:0.84rem; color:#475569;">
                רמת קושי בפועל: <strong>${escapeHtml(q.difficultyLabel)}</strong> •
                ניקוד מלא: <strong>${q.fullScoreCount}</strong> (${q.fullScorePercent}%) |
                ניקוד חלקי: <strong>${q.partialScoreCount}</strong> (${q.partialScorePercent}%) |
                אפס נקודות: <strong>${q.zeroScoreCount}</strong> (${q.zeroScorePercent}%)
              </div>
            </div>
            <div style="background:#dbeafe; color:#1d4ed8; padding:4px 12px; border-radius:999px; font-weight:700; font-size:0.9rem;">
              ממוצע: ${q.avgScore} / ${q.maxPoints} נק' (${q.successRate}% הצלחה)
            </div>
          </div>
          ${
            subRows
              ? `<table>
                   <thead>
                     <tr>
                       <th>תת-סעיף / רכיב בשאלה</th>
                       <th>שיעור מענה / בחירה</th>
                       <th>✅ תשובה מלאה</th>
                       <th>⚠️ ניקוד חלקי</th>
                       <th>❌ תשובה שגויה</th>
                       <th>% הצלחה לעונים על הסעיף</th>
                     </tr>
                   </thead>
                   <tbody>${subRows}</tbody>
                 </table>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>דוח סטטיסטי – ${escapeHtml(exam.title)}</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      margin: 0;
      padding: 24px;
      line-height: 1.5;
    }
    .report-wrap {
      max-width: 980px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 28px;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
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
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    .kpi-box {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px;
      text-align: center;
      background: #f8fafc;
    }
    .kpi-val {
      font-size: 1.55rem;
      font-weight: 800;
      color: #2563eb;
    }
    .kpi-lbl {
      font-size: 0.82rem;
      color: #475569;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 18px;
      font-size: 0.88rem;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 10px;
      text-align: right;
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
      <div><strong>📈 מערכת מבחנים בפייתון – דוח סטטיסטי למבחן ולשאלות</strong></div>
      <button class="btn-print" onclick="window.print()">📄 שמור כ-PDF / הדפס דוח סטטיסטי</button>
    </div>

    <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:16px 20px; margin-bottom:20px;">
      <h1 style="margin:0 0 6px; font-size:1.45rem; color:#1e3a8a;">דוח סטטיסטי: ${escapeHtml(exam.title)}</h1>
      <div style="font-size:0.9rem; color:#334155;">
        מועד הפקת הדוח: <strong>${escapeHtml(generatedAt)}</strong> •
        סה"כ נבחנים: <strong>${counts.total}</strong>
        (הגישו: <strong>${counts.completed}</strong> | פעילים כעת: <strong>${counts.active}</strong> | נפסלו: <strong>${counts.disqualified}</strong>)
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-val">${overall.avgScore}</div>
        <div class="kpi-lbl">ממוצע ציונים</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-val">${overall.medianScore}</div>
        <div class="kpi-lbl">חציון (Median)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-val">${overall.stdDev}</div>
        <div class="kpi-lbl">סטיית תקן</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-val">${overall.minScore} – ${overall.maxScore}</div>
        <div class="kpi-lbl">טווח ציונים (מינ'–מקס')</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-val" style="color:#16a34a;">${overall.passRate}%</div>
        <div class="kpi-lbl">אחוז עוברים (56+)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-val">${overall.avgDurationMinutes} דק'</div>
        <div class="kpi-lbl">זמן פתרון ממוצע</div>
      </div>
    </div>

    <h2 style="font-size:1.15rem; margin:18px 0 8px;">1. התפלגות ציונים במבחן</h2>
    <table>
      <thead>
        <tr>
          <th>טווח ציונים</th>
          <th>מספר תלמידים</th>
          <th>שיעור מתוך המגישים</th>
        </tr>
      </thead>
      <tbody>${distRows}</tbody>
    </table>

    ${
      versionRows
        ? `<h2 style="font-size:1.15rem; margin:18px 0 8px;">2. השוואה סטטיסטית לפי גרסאות המבחן</h2>
           <table>
             <thead>
               <tr>
                 <th>גרסת מבחן</th>
                 <th>מספר מגישים</th>
                 <th>ציון ממוצע בגרסה</th>
                 <th>טווח ציונים בגרסה</th>
               </tr>
             </thead>
             <tbody>${versionRows}</tbody>
           </table>`
        : ''
    }

    ${
      sectionRows
        ? `<h2 style="font-size:1.15rem; margin:18px 0 8px;">3. ביצועים לפי חלקי המבחן</h2>
           <table>
             <thead>
               <tr>
                 <th>חלק במבחן</th>
                 <th>ניקוד ממוצע</th>
                 <th>אחוז הצלחה ממוצע</th>
               </tr>
             </thead>
             <tbody>${sectionRows}</tbody>
           </table>`
        : ''
    }

    <h2 style="font-size:1.15rem; margin:22px 0 10px;">4. ניתוח סטטיסטי מפורט לכל שאלה ולכל סעיף</h2>
    ${questionsHtml}
  </div>
  ${autoPrint ? `<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 350); });</script>` : ''}
</body>
</html>`;
}

/**
 * Generates an Excel-compatible UTF-8 BOM CSV string containing both exam-level
 * and per-question / per-sub-item statistics.
 */
function buildStatsCsv(stats) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [];

  lines.push([esc(`דוח סטטיסטי למבחן: ${stats.exam.title}`), esc(`הופק בתאריך: ${stats.generatedAt}`)].join(','));
  lines.push('');

  // Section 1: Overall KPIs
  lines.push([esc('מדד כללי במבחן'), esc('ערך')].join(','));
  const kpis = [
    ['סה"כ נבחנים', stats.counts.total],
    ['מבחנים שהוגשו', stats.counts.completed],
    ['נבחנים פעילים כעת', stats.counts.active],
    ['נבחנים שנפסלו', stats.counts.disqualified],
    ['ממוצע ציונים', stats.overall.avgScore],
    ['חציון (Median)', stats.overall.medianScore],
    ['סטיית תקן', stats.overall.stdDev],
    ['ציון מינימלי', stats.overall.minScore],
    ['ציון מקסימלי', stats.overall.maxScore],
    ['אחוז עוברים (56+)', `${stats.overall.passRate}% (${stats.overall.passCount})`],
    ['אחוז מצטיינים (90+)', `${stats.overall.excelRate}% (${stats.overall.excelCount})`],
    ['משך פתרון ממוצע (דקות)', stats.overall.avgDurationMinutes]
  ];
  for (const [k, v] of kpis) {
    lines.push([esc(k), esc(v)].join(','));
  }
  lines.push('');

  // Section 2: Score Distribution
  lines.push([esc('טווח ציונים'), esc('מספר תלמידים'), esc('אחוז מהמגישים')].join(','));
  for (const b of stats.distribution) {
    lines.push([esc(b.label), esc(b.count), esc(`${b.percent}%`)].join(','));
  }
  lines.push('');

  // Section 3: Versions
  if (stats.versionStats.length > 0) {
    lines.push([esc('גרסת מבחן'), esc('מגישים'), esc('פעילים'), esc('ציון ממוצע'), esc('ציון מינימלי'), esc('ציון מקסימלי')].join(','));
    for (const v of stats.versionStats) {
      lines.push([esc(v.label), esc(v.completedCount), esc(v.activeCount), esc(v.avgScore), esc(v.minScore), esc(v.maxScore)].join(','));
    }
    lines.push('');
  }

  // Section 4: Per-Question Summary
  lines.push([
    esc('מספר שאלה'),
    esc('כותרת השאלה'),
    esc('ניקוד מקסימלי'),
    esc('ציון ממוצע בשאלה'),
    esc('אחוז הצלחה בשאלה'),
    esc('סיווג קושי בפועל'),
    esc('מספר תלמידים עם ניקוד מלא'),
    esc('מספר תלמידים עם ניקוד חלקי'),
    esc('מספר תלמידים עם ציון 0')
  ].join(','));

  for (const q of stats.questionStats) {
    lines.push([
      esc(`שאלה ${q.orderIndex}`),
      esc(q.title),
      esc(q.maxPoints),
      esc(q.avgScore),
      esc(`${q.successRate}%`),
      esc(q.difficultyLabel),
      esc(`${q.fullScoreCount} (${q.fullScorePercent}%)`),
      esc(`${q.partialScoreCount} (${q.partialScorePercent}%)`),
      esc(`${q.zeroScoreCount} (${q.zeroScorePercent}%)`)
    ].join(','));
  }
  lines.push('');

  // Section 5: Per-Sub-Item Detailed Breakdown
  lines.push([
    esc('שאלה'),
    esc('תת-סעיף'),
    esc('מספר עונים / בוחרים בסעיף'),
    esc('שיעור בחירה (%)'),
    esc('תשובה נכונה מלאה'),
    esc('ניקוד חלקי'),
    esc('תשובה שגויה'),
    esc('לא ענו על הסעיף'),
    esc('אחוז הצלחה בקרב העונים על הסעיף')
  ].join(','));

  for (const q of stats.questionStats) {
    for (const sub of q.subItems || []) {
      const wrongAnswered = Math.max(0, sub.wrongCount - sub.unansweredCount);
      lines.push([
        esc(q.title),
        esc(sub.label),
        esc(sub.answeredCount),
        esc(`${sub.selectionRate}%`),
        esc(sub.correctCount),
        esc(sub.partialCount),
        esc(wrongAnswered),
        esc(sub.unansweredCount),
        esc(`${sub.accuracyAmongAnswered}%`)
      ].join(','));
    }
  }

  return '\uFEFF' + lines.join('\r\n');
}

module.exports = {
  computeExamStatistics,
  buildPrintableStatsHtml,
  buildStatsCsv
};
