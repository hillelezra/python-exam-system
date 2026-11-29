const { db } = require('../db/database');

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

function getSmtpSettings() {
  const getSetting = (key) => {
    try {
      const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(key);
      return row && row.value ? String(row.value).trim() : '';
    } catch (_) {
      return '';
    }
  };

  const smtpUser = getSetting('smtp_user') || process.env.SMTP_USER || '';
  const smtpPass = (getSetting('smtp_pass') || process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const smtpHost = getSetting('smtp_host') || process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = parseInt(getSetting('smtp_port') || process.env.SMTP_PORT || '465', 10);

  return { smtpUser, smtpPass, smtpHost, smtpPort };
}

/**
 * Generates a complete, standalone RTL/LTR HTML document for a student's graded exam
 * suitable for downloading, emailing, or printing / saving as a PDF.
 */
function buildPrintableReportHtml(exam, attempt, fullReport = [], autoPrint = false) {
  const sections = exam && exam.sections ? exam.sections : [];
  const secScores = typeof attempt.section_scores_json === 'string'
    ? JSON.parse(attempt.section_scores_json || '{}')
    : (attempt.section_scores || {});
  const submittedDate = attempt.submitted_at
    ? new Date(attempt.submitted_at).toLocaleString('he-IL')
    : new Date().toLocaleString('he-IL');

  const sectionRowsHtml = sections
    .map((s) => {
      const sc = secScores[s.id] || { score: 0, maxPoints: s.maxPoints };
      return `
        <tr>
          <td><strong>${escapeHtml(s.title)}</strong></td>
          <td>${escapeHtml(s.subtitle || '')}</td>
          <td style="font-weight:700;">${Number(sc.score)} / ${Number(s.maxPoints)}</td>
        </tr>
      `;
    })
    .join('');

  const questionsHtml = (fullReport || [])
    .map((qRep) => {
      const itemsHtml = (qRep.items || [])
        .map((item) => {
          const isCorrect = item.status === 'correct';
          const isPartial = item.status === 'partial';
          const statusLabel = isCorrect
            ? `✅ תשובה נכונה (${item.score} / ${item.maxPoints} נק')`
            : isPartial
            ? `⚠️ ניקוד חלקי (${item.score} / ${item.maxPoints} נק')`
            : `❌ טעות (${item.score} / ${item.maxPoints} נק')`;

          const borderColor = isCorrect ? '#16a34a' : isPartial ? '#d97706' : '#dc2626';
          const bgColor = isCorrect ? '#f0fdf4' : isPartial ? '#fffbeb' : '#fff1f2';

          return `
            <div style="border:1px solid #cbd5e1; border-right:5px solid ${borderColor}; background:${bgColor}; border-radius:8px; padding:12px 14px; margin-bottom:10px; page-break-inside:avoid;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <strong>${escapeHtml(item.label)}</strong>
                <span style="font-weight:700; font-size:0.9rem;">${escapeHtml(statusLabel)}</span>
              </div>
              ${
                item.code
                  ? `<pre dir="ltr" style="background:#0f172a; color:#f8fafc; padding:10px 12px; border-radius:6px; font-family:Consolas,monospace; font-size:0.86rem; direction:ltr; text-align:left; white-space:pre-wrap; margin:6px 0;"><code>${escapeHtml(item.code)}</code></pre>`
                  : ''
              }
              <div style="font-size:0.92rem; margin-top:6px;">
                <strong>התשובה שלך:</strong>
                <code dir="ltr" style="background:#e2e8f0; padding:2px 6px; border-radius:4px; font-family:Consolas,monospace;">${escapeHtml(item.studentAnswerDisplay)}</code>
              </div>
              <div style="font-size:0.92rem; margin-top:4px; color:#15803d;">
                <strong>התשובה הנכונה:</strong>
                <code dir="ltr" style="background:#dcfce7; color:#0f172a; padding:2px 6px; border-radius:4px; font-family:Consolas,monospace;">${escapeHtml(item.correctAnswerDisplay)}</code>
              </div>
              <div style="font-size:0.88rem; color:#334155; margin-top:6px;">
                <strong>💡 הסבר:</strong> ${escapeHtml(item.explanation || '')}
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div style="border:1px solid #cbd5e1; border-radius:10px; padding:16px; margin-bottom:16px; background:#ffffff;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:12px;">
            <h3 style="margin:0; font-size:1.1rem; color:#1e3a8a;">${escapeHtml(qRep.title)}</h3>
            <span style="background:#dbeafe; color:#1d4ed8; padding:3px 10px; border-radius:999px; font-weight:700; font-size:0.88rem;">
              ${Number(qRep.score)} / ${Number(qRep.maxPoints)} נקודות
            </span>
          </div>
          ${itemsHtml}
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>דוח מבחן – ${escapeHtml(attempt.student_name)} – ${escapeHtml(exam ? exam.title : 'מבחן בפייתון')}</title>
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
      max-width: 900px;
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
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0 22px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 8px 12px;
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
      <div><strong>🐍 מערכת מבחנים בפייתון – גיליון ציון ודוח תשובות מלא</strong></div>
      <button class="btn-print" onclick="window.print()">📄 שמור כ-PDF / הדפס דוח</button>
    </div>

    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:16px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:18px; margin-bottom:20px;">
      <div>
        <h1 style="margin:0 0 6px; font-size:1.45rem; color:#1e3a8a;">${escapeHtml(exam ? exam.title : 'מבחן בפייתון')}</h1>
        <div><strong>שם התלמיד/ה:</strong> ${escapeHtml(attempt.student_name)}</div>
        <div><strong>תעודת זהות:</strong> ${escapeHtml(attempt.student_id_number)}</div>
        <div><strong>גרסת מבחן:</strong> ${escapeHtml(VERSION_LABELS[attempt.exam_version || 1] || "גרסה א'")}</div>
        ${attempt.student_email ? `<div><strong>אימייל:</strong> ${escapeHtml(attempt.student_email)}</div>` : ''}
        <div><strong>מועד הגשה:</strong> ${escapeHtml(submittedDate)}</div>
      </div>
      <div style="text-align:center; background:#ffffff; border:2px solid #2563eb; border-radius:10px; padding:12px 22px;">
        <div style="font-size:0.85rem; color:#475569; font-weight:700;">ציון סופי</div>
        <div style="font-size:2.4rem; font-weight:800; color:#2563eb;">${Number(attempt.total_score ?? 0)} <span style="font-size:1.1rem;">/ 100</span></div>
      </div>
    </div>

    ${
      sectionRowsHtml
        ? `<table>
             <thead>
               <tr>
                 <th>חלק במבחן</th>
                 <th>פירוט</th>
                 <th>ניקוד</th>
               </tr>
             </thead>
             <tbody>${sectionRowsHtml}</tbody>
           </table>`
        : ''
    }

    <h2 style="font-size:1.25rem; margin:20px 0 12px;">פירוט מלא של השאלות, התשובות וההסברים:</h2>
    ${questionsHtml}
  </div>
  ${autoPrint ? `<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 350); });</script>` : ''}
</body>
</html>`;
}

async function sendReportEmailIfConfigured(exam, attempt, fullReport = [], overrideEmail = '') {
  const toEmail = String(overrideEmail || attempt.student_email || '').trim();
  if (!toEmail || !toEmail.includes('@')) {
    return { sent: false, reason: 'לא הוזנה כתובת אימייל תקינה.' };
  }

  const { smtpUser, smtpPass, smtpHost, smtpPort } = getSmtpSettings();

  if (!smtpUser || !smtpPass) {
    return {
      sent: false,
      smtpConfigured: false,
      reason: 'טרם הוגדר חשבון מייל שולח במערכת. המרצה יכול להגדיר זאת בלחיצה על "✉️ הגדרת מייל שולח" בממשק המרצה. בינתיים קובץ הדוח המלא יורד אוטומטית למחשב.'
    };
  }

  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass }
    });

    const htmlBody = buildPrintableReportHtml(exam, attempt, fullReport, false);
    await transporter.sendMail({
      from: `"מערכת מבחנים בפייתון" <${smtpUser}>`,
      to: toEmail,
      subject: `דוח ציון ופתרונות במבחן: ${exam ? exam.title : 'פייתון'} – ציון ${attempt.total_score}/100`,
      html: htmlBody
    });

    return {
      sent: true,
      smtpConfigured: true,
      to: toEmail,
      message: `דוח המבחן נשלח בהצלחה לכתובת ${toEmail}!`
    };
  } catch (err) {
    return {
      sent: false,
      smtpConfigured: true,
      reason: 'שגיאה בשליחת המייל: ' + err.message
    };
  }
}

module.exports = {
  buildPrintableReportHtml,
  sendReportEmailIfConfigured,
  getSmtpSettings
};
