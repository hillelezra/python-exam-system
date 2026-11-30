(() => {
  const ADMIN_STORAGE_KEY = 'py_exam_admin_pwd_v1';

  let adminPassword = sessionStorage.getItem(ADMIN_STORAGE_KEY) || '';
  let examsList = [];
  let selectedExamId = null;
  let currentEditingExam = null;
  let livePollTimer = null;
  let shareableOrigin = '';
  let networkInfo = { lanOrigin: '', publicOrigin: '', preferredOrigin: '' };
  const extensionMinutesDraftByAttempt = {};

  function getShareableExamUrl(examId) {
    const base =
      networkInfo.publicOrigin ||
      networkInfo.lanOrigin ||
      shareableOrigin ||
      window.location.origin;
    return `${base}/?exam=${examId}&new=1`;
  }

  function getQrSvgEndpointUrl(examUrl) {
    return `/api/public/qr?url=${encodeURIComponent(examUrl)}`;
  }

  function openQrModal(examTitle, examUrl) {
    if (!dialogQrCode) return;
    document.getElementById('qr-modal-exam-title').textContent = examTitle || 'מבחן בפייתון';
    document.getElementById('qr-modal-url').textContent = examUrl;
    document.getElementById('qr-modal-img').src = getQrSvgEndpointUrl(examUrl);
    dialogQrCode.showModal();
  }

  let builderState = {
    ioRows: [],
    blanks: [],
    mcOptions: [
      { id: 'opt_1', text: '' },
      { id: 'opt_2', text: '' },
      { id: 'opt_3', text: '' },
      { id: 'opt_4', text: '' }
    ],
    mcCorrectId: 'opt_1',
    mcExplanation: '',
    yesNoInputs: 'num1:int, num2:int',
    yesNoSampleYes: '',
    yesNoSampleNo: '',
    yesNoExplanation: '',
    bugLineNumber: '2',
    bugFixOptions: [
      { id: 'fix_1', code: '' },
      { id: 'fix_2', code: '' },
      { id: 'fix_3', code: '' },
      { id: 'fix_4', code: '' }
    ],
    bugCorrectFixId: 'fix_1',
    bugExplanation: ''
  };

  const loginView = document.getElementById('admin-login-view');
  const dashboardView = document.getElementById('admin-dashboard-view');
  const viewRepository = document.getElementById('view-repository');
  const viewExamPage = document.getElementById('view-exam-page');

  const btnLogout = document.getElementById('btn-admin-logout');
  const btnOpenPyTester = document.getElementById('btn-open-python-tester');
  const btnOpenSmtpSettings = document.getElementById('btn-open-smtp-settings');

  const dialogInspect = document.getElementById('dialog-inspect-attempt');
  const dialogImportJson = document.getElementById('dialog-import-json');
  const dialogEditQuestion = document.getElementById('dialog-edit-question');
  const dialogPythonTester = document.getElementById('dialog-python-tester');
  const dialogSmtpSettings = document.getElementById('dialog-smtp-settings');
  const dialogQrCode = document.getElementById('dialog-qr-code');
  const dialogExamStats = document.getElementById('dialog-exam-stats');
  const dialogCollusionMatrix = document.getElementById('dialog-collusion-matrix');
  let activeStatsExamId = null;
  let activeCollusionExamId = null;
  let currentCollusionData = null;
  let currentCollusionMode = 'full'; // 'full' | 'suspicious'

  const VERSION_LABELS = {
    1: "גרסה א'",
    2: "גרסה ב'",
    3: "גרסה ג'",
    4: "גרסה ד'"
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function adminFetch(url, options = {}) {
    const headers = {
      ...(options.headers || {}),
      'x-admin-password': adminPassword
    };
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      logoutAdmin();
      throw new Error('Unauthorized');
    }
    return res;
  }

  // =========================================================
  // AUTHENTICATION
  // =========================================================
  document.getElementById('form-admin-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = document.getElementById('input-admin-password').value;
    const errBox = document.getElementById('admin-login-error');
    errBox.classList.add('hidden');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.error || 'סיסמה שגויה.';
        errBox.classList.remove('hidden');
        return;
      }

      adminPassword = pwd;
      sessionStorage.setItem(ADMIN_STORAGE_KEY, pwd);
      await enterDashboard();
    } catch (_) {
      errBox.textContent = 'שגיאת תקשורת עם השרת.';
      errBox.classList.remove('hidden');
    }
  });

  function logoutAdmin() {
    adminPassword = '';
    sessionStorage.removeItem(ADMIN_STORAGE_KEY);
    if (livePollTimer) clearInterval(livePollTimer);
    loginView.classList.remove('hidden');
    dashboardView.classList.add('hidden');
    btnLogout.classList.add('hidden');
    btnOpenPyTester.classList.add('hidden');
    if (btnOpenSmtpSettings) btnOpenSmtpSettings.classList.add('hidden');
  }

  btnLogout.addEventListener('click', logoutAdmin);

  async function enterDashboard() {
    loginView.classList.add('hidden');
    dashboardView.classList.remove('hidden');
    btnLogout.classList.remove('hidden');
    btnOpenPyTester.classList.remove('hidden');
    if (btnOpenSmtpSettings) btnOpenSmtpSettings.classList.remove('hidden');

    await loadSystemStatus();
    await loadExamsRepository();

    if (livePollTimer) clearInterval(livePollTimer);
    livePollTimer = setInterval(() => {
      loadSystemStatus();
      if (selectedExamId && !viewExamPage.classList.contains('hidden')) {
        pollExamAttemptsLive(selectedExamId);
      } else {
        loadExamsRepository();
      }
    }, 3500);
  }

  async function loadSystemStatus() {
    try {
      const res = await adminFetch('/api/admin/system-status');
      const data = await res.json();
      if (data.network) {
        networkInfo = data.network;
        shareableOrigin = data.network.preferredOrigin || '';
        if (currentEditingExam && !viewExamPage.classList.contains('hidden')) {
          const updatedUrl = getShareableExamUrl(currentEditingExam.id);
          document.getElementById('exam-direct-link-text').textContent = updatedUrl;
          document.getElementById('link-preview-exam').href = updatedUrl;
          const inlineQr = document.getElementById('exam-inline-qr-img');
          if (inlineQr) inlineQr.src = getQrSvgEndpointUrl(updatedUrl);
        }
      }
      const banner = document.getElementById('python-status-banner');
      const mobileHint = networkInfo.publicOrigin
        ? ` | 📱 <strong>קישור אינטרנטי למובייל פעיל:</strong> <code dir="ltr">${escapeHtml(networkInfo.publicOrigin)}</code>`
        : networkInfo.lanOrigin
        ? ` | 📶 <strong>כתובת רשת Wi-Fi למובייל:</strong> <code dir="ltr">${escapeHtml(networkInfo.lanOrigin)}</code>`
        : '';
      if (data.python && data.python.installed) {
        banner.className = 'alert alert-success';
        banner.innerHTML = `<strong>🐍 מנוע Python פעיל בשרת:</strong> ${escapeHtml(data.python.message)}${mobileHint}`;
      } else if (data.python) {
        banner.className = 'alert alert-warning';
        banner.innerHTML = `<strong>⚠️ סטטוס סביבת Python:</strong> ${escapeHtml(data.python.message)}${mobileHint}`;
      }
    } catch (_) {}
  }

  // =========================================================
  // VIEW A: EXAM REPOSITORY (מאגר המבחנים)
  // =========================================================
  async function loadExamsRepository() {
    try {
      const res = await adminFetch('/api/admin/exams');
      const data = await res.json();
      examsList = data.exams || [];

      const tbody = document.getElementById('repository-exams-tbody');
      if (examsList.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-secondary);">
              המאגר ריק כעת. לחצו על "➕ יצירת מבחן חדש" כדי להוסיף מבחן.
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = examsList
        .map((e) => {
          const directUrl = getShareableExamUrl(e.id);
          const st = e.stats || { total: 0, completed: 0, active: 0, disqualified: 0, avgScore: null };
          const avgBadge = st.avgScore !== null && st.avgScore !== undefined
            ? ` | ממוצע: <strong>${st.avgScore}</strong>`
            : '';

          return `
            <tr>
              <td>
                <div style="font-weight: 700; font-size: 1.05rem;">${escapeHtml(e.title)}</div>
                <div style="font-size: 0.83rem; color: var(--text-secondary);">
                  ${e.is_open ? '<span style="color: var(--success); font-weight: 700;">● פתוח לנבחנים</span>' : '<span style="color: var(--danger); font-weight: 700;">● סגור</span>'}
                </div>
              </td>
              <td>
                <strong>${Number(e.duration_minutes)} דקות</strong>
                <div style="font-size: 0.82rem; color: var(--text-muted);">
                  ${Number(e.questionCount)} שאלות (${Number(e.totalPoints)} נק')
                </div>
              </td>
              <td>
                <div style="display: flex; align-items: safe center; gap: 0.45rem; flex-wrap: wrap;">
                  <code dir="ltr" style="background: var(--bg-subtle); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.86rem;">${escapeHtml(directUrl)}</code>
                  <button type="button" class="btn btn-outline btn-sm copy-exam-url-btn" data-url="${escapeHtml(directUrl)}">
                    📋 העתק קישור
                  </button>
                  <button type="button" class="btn btn-outline btn-sm show-exam-qr-btn" data-title="${escapeHtml(e.title)}" data-url="${escapeHtml(directUrl)}">
                    📱 קוד QR לנייד
                  </button>
                </div>
              </td>
              <td>
                הוגשו: <strong>${st.completed}</strong> | פעילים: <strong>${st.active}</strong>
                ${st.disqualified > 0 ? ` | נפסלו: <strong style="color: var(--danger);">${st.disqualified}</strong>` : ''}
                ${avgBadge}
              </td>
              <td>
                <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                  <button type="button" class="btn btn-primary btn-sm open-exam-page-btn" data-id="${e.id}">
                    📂 כניסה לדף המבחן
                  </button>
                  <button type="button" class="btn btn-outline btn-sm open-exam-stats-btn" data-id="${e.id}">
                    📈 דוח סטטיסטי
                  </button>
                  <button type="button" class="btn btn-outline btn-sm open-exam-collusion-btn" data-id="${e.id}" style="border-color: var(--danger); color: var(--danger);">
                    🕵️ בדיקת העתקות
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');

      tbody.querySelectorAll('.copy-exam-url-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          navigator.clipboard.writeText(btn.dataset.url);
          const orig = btn.textContent;
          btn.textContent = '✓ הקישור הועתק!';
          setTimeout(() => (btn.textContent = orig), 1500);
        });
      });

      tbody.querySelectorAll('.show-exam-qr-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openQrModal(btn.dataset.title, btn.dataset.url);
        });
      });

      tbody.querySelectorAll('.open-exam-page-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openExamPage(parseInt(btn.dataset.id, 10));
        });
      });

      tbody.querySelectorAll('.open-exam-stats-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openExamStatisticsModal(parseInt(btn.dataset.id, 10));
        });
      });

      tbody.querySelectorAll('.open-exam-collusion-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openExamCollusionModal(parseInt(btn.dataset.id, 10));
        });
      });
    } catch (_) {}
  }

  // =========================================================
  // VIEW B: SINGLE EXAM PAGE (דף המבחן)
  // =========================================================
  async function openExamPage(examId) {
    try {
      selectedExamId = examId;
      const res = await adminFetch(`/api/admin/exams/${examId}`);
      if (!res.ok) return;
      const data = await res.json();
      currentEditingExam = data.exam;

      viewRepository.classList.add('hidden');
      viewExamPage.classList.remove('hidden');

      const directUrl = getShareableExamUrl(currentEditingExam.id);
      document.getElementById('exam-page-heading').textContent = `דף מבחן: ${currentEditingExam.title}`;
      document.getElementById('exam-direct-link-text').textContent = directUrl;
      document.getElementById('link-preview-exam').href = directUrl;
      const inlineQr = document.getElementById('exam-inline-qr-img');
      if (inlineQr) inlineQr.src = getQrSvgEndpointUrl(directUrl);

      document.getElementById('exam-meta-title').value = currentEditingExam.title;
      document.getElementById('exam-meta-duration').value = currentEditingExam.duration_minutes;
      document.getElementById('exam-meta-open').value = currentEditingExam.is_open ? '1' : '0';

      renderExamAttemptsTable(currentEditingExam.attempts || [], currentEditingExam.sections || []);
      renderExamQuestionsList(currentEditingExam.questions || []);
    } catch (_) {}
  }

  document.getElementById('btn-back-to-repo').addEventListener('click', () => {
    viewExamPage.classList.add('hidden');
    viewRepository.classList.remove('hidden');
    loadExamsRepository();
  });

  document.getElementById('btn-copy-exam-link').addEventListener('click', () => {
    const url = document.getElementById('exam-direct-link-text').textContent;
    navigator.clipboard.writeText(url);
    const btn = document.getElementById('btn-copy-exam-link');
    const orig = btn.textContent;
    btn.textContent = '✓ הקישור הועתק ללוח!';
    setTimeout(() => (btn.textContent = orig), 1600);
  });

  const btnOpenLargeQr = document.getElementById('btn-open-large-qr');
  const inlineQrImg = document.getElementById('exam-inline-qr-img');
  if (btnOpenLargeQr) {
    btnOpenLargeQr.addEventListener('click', () => {
      const url = document.getElementById('exam-direct-link-text').textContent;
      const title = currentEditingExam ? currentEditingExam.title : 'מבחן בפייתון';
      openQrModal(title, url);
    });
  }
  if (inlineQrImg) {
    inlineQrImg.addEventListener('click', () => {
      const url = document.getElementById('exam-direct-link-text').textContent;
      const title = currentEditingExam ? currentEditingExam.title : 'מבחן בפייתון';
      openQrModal(title, url);
    });
  }

  const btnQrModalCopy = document.getElementById('btn-qr-modal-copy');
  if (btnQrModalCopy) {
    btnQrModalCopy.addEventListener('click', () => {
      const url = document.getElementById('qr-modal-url').textContent;
      navigator.clipboard.writeText(url);
      const orig = btnQrModalCopy.textContent;
      btnQrModalCopy.textContent = '✓ הקישור הועתק!';
      setTimeout(() => (btnQrModalCopy.textContent = orig), 1600);
    });
  }

  document.getElementById('form-update-exam-meta').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedExamId) return;
    const title = document.getElementById('exam-meta-title').value.trim();
    const duration = Number(document.getElementById('exam-meta-duration').value || 40);
    const isOpen = document.getElementById('exam-meta-open').value === '1';

    await adminFetch(`/api/admin/exams/${selectedExamId}`, {
      method: 'PUT',
      body: {
        title,
        duration_minutes: duration,
        is_open: isOpen
      }
    });
    await openExamPage(selectedExamId);
  });

  document.getElementById('btn-delete-current-exam').addEventListener('click', async () => {
    if (!selectedExamId) return;
    if (!confirm('האם למחוק את המבחן הזה וכל ההגשות שלו מהמאגר?')) return;
    await adminFetch(`/api/admin/exams/${selectedExamId}`, { method: 'DELETE' });
    selectedExamId = null;
    viewExamPage.classList.add('hidden');
    viewRepository.classList.remove('hidden');
    await loadExamsRepository();
  });

  async function pollExamAttemptsLive(examId) {
    try {
      // Do not overwrite DOM while the teacher is actively typing minutes in an extension input
      const activeEl = document.activeElement;
      if (activeEl && activeEl.classList && activeEl.classList.contains('ext-minutes-input')) {
        return;
      }
      const res = await adminFetch(`/api/admin/exams/${examId}/attempts`);
      if (!res.ok) return;
      const data = await res.json();
      renderExamAttemptsTable(data.attempts || [], data.sections || []);
    } catch (_) {}
  }

  function renderExamAttemptsTable(attempts, sections) {
    let activeC = 0, submittedC = 0, disqualifiedC = 0;
    const pendingExtensions = [];
    for (const a of attempts) {
      if (a.status === 'active') activeC++;
      else if (a.status === 'submitted' || a.status === 'expired') submittedC++;
      else if (a.status === 'disqualified') disqualifiedC++;
      if (a.extension_requested) pendingExtensions.push(a);
    }

    document.getElementById('stat-total').textContent = attempts.length;
    document.getElementById('stat-submitted').textContent = submittedC;
    document.getElementById('stat-active').textContent = activeC;
    document.getElementById('stat-disqualified').textContent = disqualifiedC;

    const extAlertBox = document.getElementById('extension-requests-alert-box');
    if (extAlertBox) {
      if (pendingExtensions.length === 0) {
        extAlertBox.classList.add('hidden');
        extAlertBox.innerHTML = '';
      } else {
        extAlertBox.classList.remove('hidden');
        extAlertBox.innerHTML = pendingExtensions
          .map((a) => {
            const minsLeft = Math.floor((a.remainingSeconds || 0) / 60);
            const secsLeft = (a.remainingSeconds || 0) % 60;
            const timeStr = `${String(minsLeft).padStart(2, '0')}:${String(secsLeft).padStart(2, '0')}`;
            const draftVal = extensionMinutesDraftByAttempt[a.id] !== undefined ? extensionMinutesDraftByAttempt[a.id] : 10;
            return `
              <div class="alert alert-warning" style="display: flex; flex-wrap: wrap; align-items: safe center; justify-content: space-between; gap: 1rem; margin-block-end: 0.6rem; border-width: 2px;">
                <div>
                  <strong style="font-size: 1.02rem;">🙋 בקשת הארכת זמן מתלמיד/ה: ${escapeHtml(a.student_name)}</strong>
                  <span style="margin-inline-start: 0.5rem; font-size: 0.88rem;">(ת.ז: ${escapeHtml(a.student_id_number)} • זמן נותר כעת: <strong>${timeStr}</strong>)</span>
                </div>
                <div style="display: flex; align-items: safe center; gap: 0.5rem; flex-wrap: wrap;">
                  <label style="font-weight: 700; font-size: 0.88rem;">דקות להארכה:</label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    class="form-control input-ltr ext-minutes-input"
                    data-id="${a.id}"
                    value="${escapeHtml(draftVal)}"
                    style="inline-size: 82px; padding-block: 0.3rem; font-weight: 700;"
                  >
                  <button type="button" class="btn btn-success btn-sm approve-extension-btn" data-id="${a.id}">
                    ✅ אשר הארכה
                  </button>
                  <button type="button" class="btn btn-outline btn-sm dismiss-extension-btn" data-id="${a.id}">
                    ✕ דחה
                  </button>
                </div>
              </div>
            `;
          })
          .join('');
      }
    }

    const tbody = document.getElementById('exam-attempts-tbody');
    if (attempts.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 1.75rem; color: var(--text-secondary);">
            עדיין לא בוצעו מבחנים. העתיקו את הקישור הישיר למעלה ושלחו לתלמידים – כל תלמיד שיגיש יופיע ויישמר כאן אוטומטית.
          </td>
        </tr>
      `;
      return;
    }

    const statusBadgeMap = {
      active: '<span class="status-badge status-active">🟢 מבצע כעת</span>',
      submitted: '<span class="status-badge status-submitted">✅ הוגש</span>',
      disqualified: '<span class="status-badge status-disqualified">🚫 נפסל (יצא ממסך)</span>',
      expired: '<span class="status-badge status-expired">⏰ הוגש בתום הזמן</span>'
    };

    tbody.innerHTML = attempts
      .map((a) => {
        let timeOrDateStr = '—';
        if (a.status === 'active') {
          const mins = Math.floor((a.remainingSeconds || 0) / 60);
          const secs = (a.remainingSeconds || 0) % 60;
          timeOrDateStr = `נותרו ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        } else if (a.submitted_at) {
          timeOrDateStr = new Date(a.submitted_at).toLocaleString('he-IL');
        }

        const secScores = a.section_scores || {};
        const secSummary = (sections || [])
          .map((sec) => {
            const sc = secScores[sec.id];
            return `<span style="display: inline-block; margin-inline-end: 0.45rem; font-size: 0.8rem;">${escapeHtml(sec.title.split('–')[0].trim())}: <strong>${sc ? sc.score : 0}</strong>/${sec.maxPoints}</span>`;
          })
          .join('<br>');

        const reopenBtnHtml = a.status !== 'active'
          ? `<button type="button" class="btn btn-danger btn-sm reopen-attempt-btn" data-id="${a.id}">
               🔓 איפוס פסילה / פתיחה
             </button>`
          : '';

        const manualExtendBtnHtml = (a.status === 'active' || a.status === 'expired')
          ? `<button type="button" class="btn btn-outline btn-sm manual-extend-btn" data-id="${a.id}" data-name="${escapeHtml(a.student_name)}">
               ⏱️ הארכת זמן
             </button>`
          : '';

        const extReqBadge = a.extension_requested
          ? `<div style="margin-block-start: 0.25rem;"><span class="status-badge status-expired">🙋 מבקש/ת הארכת זמן!</span></div>`
          : '';
        const extGrantedBadge = a.extension_granted_minutes > 0
          ? `<div style="font-size: 0.76rem; color: var(--success); font-weight: 700;">+${Number(a.extension_granted_minutes)} דק' תוספת אושרו</div>`
          : '';

        const rowBg = a.status === 'disqualified'
          ? 'background: #fff1f2;'
          : a.extension_requested
          ? 'background: #fffbeb;'
          : '';

        const prog = a.progress || {
          totalRequired: 0,
          totalAnswered: 0,
          percent: 0,
          questionsCompleted: 0,
          totalQuestions: 0,
          perQuestion: []
        };
        const barColor =
          prog.percent >= 100
            ? 'var(--success)'
            : prog.percent >= 50
            ? 'var(--primary)'
            : '#f59e0b';

        const questionChipsHtml = (prog.perQuestion || [])
          .map((pq) => {
            const chipStyle =
              pq.status === 'done'
                ? 'background:#dcfce7; color:#166534; border:1px solid #86efac;'
                : pq.status === 'partial'
                ? 'background:#dbeafe; color:#1e40af; border:1px solid #93c5fd;'
                : 'background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;';
            const icon = pq.status === 'done' ? '✓ ' : pq.status === 'partial' ? '⏳ ' : '';
            return `<span title="${escapeHtml(pq.title)}: נענו ${pq.answered} מתוך ${pq.required} סעיפים נדרשים" style="display:inline-block; font-size:0.73rem; font-weight:700; padding:0.12rem 0.42rem; border-radius:999px; ${chipStyle}">${icon}${escapeHtml(pq.label)}: ${pq.answered}/${pq.required}</span>`;
          })
          .join(' ');

        const progressCellHtml = `
          <div style="min-inline-size: 210px;">
            <div style="display: flex; justify-content: space-between; align-items: safe center; font-size: 0.8rem; margin-block-end: 0.25rem;">
              <strong>${prog.percent}% (${prog.totalAnswered}/${prog.totalRequired} סעיפים)</strong>
              <span style="color: var(--text-muted); font-size: 0.76rem;">${prog.questionsCompleted}/${prog.totalQuestions} שאלות</span>
            </div>
            <div style="inline-size: 100%; block-size: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-block-end: 0.4rem;">
              <div style="inline-size: ${prog.percent}%; block-size: 100%; background: ${barColor}; border-radius: 999px; transition: inline-size 0.3s ease;"></div>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 0.25rem;">
              ${questionChipsHtml}
            </div>
          </div>
        `;

        const scoreCellHtml =
          a.status === 'active'
            ? `<span style="font-size: 0.85rem; color: var(--text-secondary);">בביצוע (${prog.percent}%)</span>`
            : `<span style="font-size: 1.2rem; font-weight: 800; color: var(--primary);">${Number(a.total_score || 0)}</span> / 100`;

        return `
          <tr style="${rowBg}">
            <td>
              <strong>${escapeHtml(a.student_name)}</strong>
              <span class="brand-badge" style="font-size: 0.74rem; margin-inline-start: 0.35rem;">${escapeHtml(VERSION_LABELS[a.exam_version || 1] || "גרסה א'")}</span>
              <div style="font-size: 0.8rem; color: var(--text-muted);" dir="ltr">ת.ז: ${escapeHtml(a.student_id_number)}</div>
            </td>
            <td>
              ${statusBadgeMap[a.status] || escapeHtml(a.status)}
              ${extReqBadge}
            </td>
            <td style="font-size: 0.86rem;">
              ${escapeHtml(timeOrDateStr)}
              ${extGrantedBadge}
            </td>
            <td>${progressCellHtml}</td>
            <td>
              <strong>${a.violations_count}</strong>
              ${a.disqualification_reason ? `<div style="font-size: 0.78rem; color: var(--danger);">${escapeHtml(a.disqualification_reason)}</div>` : ''}
            </td>
            <td>${secSummary || '—'}</td>
            <td>${scoreCellHtml}</td>
            <td>
              <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                <button type="button" class="btn btn-outline btn-sm inspect-attempt-btn" data-id="${a.id}">
                  ${a.status === 'active' ? '🔍 צפייה בהתקדמות ובתשובות' : '🔍 דוח תשובות מלא'}
                </button>
                ${manualExtendBtnHtml}
                ${reopenBtnHtml}
                <button type="button" class="btn btn-outline btn-sm delete-attempt-btn" data-id="${a.id}" title="מחק ניסיון">
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('.inspect-attempt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openInspectAttemptModal(parseInt(btn.dataset.id, 10));
      });
    });

    tbody.querySelectorAll('.reopen-attempt-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const attId = parseInt(btn.dataset.id, 10);
        await adminFetch(`/api/admin/attempts/${attId}/reopen`, {
          method: 'POST',
          body: { extraMinutes: 10 }
        });
        await pollExamAttemptsLive(selectedExamId);
      });
    });

    tbody.querySelectorAll('.delete-attempt-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const attId = parseInt(btn.dataset.id, 10);
        if (!confirm('האם למחוק את ניסיון המבחן של תלמיד זה?')) return;
        await adminFetch(`/api/admin/attempts/${attId}`, { method: 'DELETE' });
        await pollExamAttemptsLive(selectedExamId);
      });
    });

    tbody.querySelectorAll('.manual-extend-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const attId = parseInt(btn.dataset.id, 10);
        const sName = btn.dataset.name || 'התלמיד/ה';
        const rawMins = prompt(`הזינו את כמות הדקות להארכת המבחן עבור ${sName}:`, '10');
        if (!rawMins) return;
        const extraMinutes = parseInt(rawMins, 10);
        if (Number.isNaN(extraMinutes) || extraMinutes <= 0) {
          alert('יש להזין מספר דקות חיובי.');
          return;
        }
        await adminFetch(`/api/admin/attempts/${attId}/grant-extension`, {
          method: 'POST',
          body: { extraMinutes }
        });
        await pollExamAttemptsLive(selectedExamId);
      });
    });

    if (extAlertBox) {
      extAlertBox.querySelectorAll('.ext-minutes-input').forEach((inp) => {
        inp.addEventListener('input', () => {
          extensionMinutesDraftByAttempt[inp.dataset.id] = inp.value;
        });
      });

      extAlertBox.querySelectorAll('.approve-extension-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const attId = parseInt(btn.dataset.id, 10);
          const inp = extAlertBox.querySelector(`.ext-minutes-input[data-id="${attId}"]`);
          const extraMinutes = Math.max(1, parseInt((inp && inp.value) || '10', 10) || 10);
          await adminFetch(`/api/admin/attempts/${attId}/grant-extension`, {
            method: 'POST',
            body: { extraMinutes }
          });
          delete extensionMinutesDraftByAttempt[attId];
          await pollExamAttemptsLive(selectedExamId);
        });
      });

      extAlertBox.querySelectorAll('.dismiss-extension-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const attId = parseInt(btn.dataset.id, 10);
          await adminFetch(`/api/admin/attempts/${attId}/grant-extension`, {
            method: 'POST',
            body: { dismiss: true }
          });
          delete extensionMinutesDraftByAttempt[attId];
          await pollExamAttemptsLive(selectedExamId);
        });
      });
    }
  }

  document.getElementById('btn-refresh-attempts').addEventListener('click', () => {
    if (selectedExamId) pollExamAttemptsLive(selectedExamId);
  });

  document.getElementById('btn-export-exam-csv').addEventListener('click', () => {
    if (!selectedExamId) return;
    window.open(
      `/api/admin/exams/${selectedExamId}/export-csv?adminPassword=${encodeURIComponent(adminPassword)}`,
      '_blank'
    );
  });

  const btnOpenExamStats = document.getElementById('btn-open-exam-stats');
  if (btnOpenExamStats) {
    btnOpenExamStats.addEventListener('click', () => {
      if (selectedExamId) openExamStatisticsModal(selectedExamId);
    });
  }

  const btnOpenExamCollusion = document.getElementById('btn-open-exam-collusion');
  if (btnOpenExamCollusion) {
    btnOpenExamCollusion.addEventListener('click', () => {
      if (selectedExamId) openExamCollusionModal(selectedExamId);
    });
  }

  // =========================================================
  // CHEATING / COLLUSION DETECTION SQUARE MATRIX MODAL
  // =========================================================
  async function openExamCollusionModal(examId) {
    if (!dialogCollusionMatrix) return;
    activeCollusionExamId = examId;
    currentCollusionMode = 'full';
    updateCollusionModeButtons();
    const contentEl = document.getElementById('exam-collusion-content');
    const inspectorEl = document.getElementById('collusion-pair-inspector');
    inspectorEl.classList.add('hidden');
    inspectorEl.innerHTML = '';
    document.getElementById('dialog-collusion-title').textContent = '🕵️ מערכת בדיקת העתקות – מטריצת קרבה ריבועית';
    document.getElementById('dialog-collusion-subtitle').textContent = 'מחשב מטריצת קרבה ln(p) לכל זוגות התלמידים...';
    contentEl.innerHTML = '<div style="padding: 2rem; text-align: center;">מחשב מטריצת קרבה ריבועית ודמיון תשובות...</div>';
    dialogCollusionMatrix.showModal();

    try {
      const res = await adminFetch(`/api/admin/exams/${examId}/collusion`);
      if (!res.ok) {
        contentEl.innerHTML = '<div class="alert alert-danger">שגיאה בטעינת מטריצת ההעתקות.</div>';
        return;
      }
      const { collusion } = await res.json();
      currentCollusionData = collusion;
      renderCollusionMatrixModalContent();
    } catch (_) {
      contentEl.innerHTML = '<div class="alert alert-danger">שגיאת תקשורת בחישוב מטריצת ההעתקות.</div>';
    }
  }

  function updateCollusionModeButtons() {
    const btnFull = document.getElementById('btn-collusion-mode-full');
    const btnSusp = document.getElementById('btn-collusion-mode-susp');
    if (!btnFull || !btnSusp) return;
    if (currentCollusionMode === 'full') {
      btnFull.className = 'btn btn-primary btn-sm';
      btnSusp.className = 'btn btn-outline btn-sm';
    } else {
      btnFull.className = 'btn btn-outline btn-sm';
      btnSusp.className = 'btn btn-primary btn-sm';
    }
  }

  const btnModeFull = document.getElementById('btn-collusion-mode-full');
  const btnModeSusp = document.getElementById('btn-collusion-mode-susp');
  if (btnModeFull) {
    btnModeFull.addEventListener('click', () => {
      currentCollusionMode = 'full';
      updateCollusionModeButtons();
      if (currentCollusionData) renderCollusionMatrixModalContent();
    });
  }
  if (btnModeSusp) {
    btnModeSusp.addEventListener('click', () => {
      currentCollusionMode = 'suspicious';
      updateCollusionModeButtons();
      if (currentCollusionData) renderCollusionMatrixModalContent();
    });
  }

  function renderCollusionPairInspector(attemptIdA, attemptIdB) {
    const inspectorEl = document.getElementById('collusion-pair-inspector');
    if (!inspectorEl || !currentCollusionData) return;
    const pairKey = `${Math.min(attemptIdA, attemptIdB)}_${Math.max(attemptIdA, attemptIdB)}`;
    const pair = currentCollusionData.pairDetails && currentCollusionData.pairDetails[pairKey];
    if (!pair) return;

    const itemsToShow =
      currentCollusionMode === 'suspicious'
        ? (pair.sharedItems || []).filter((it) => it.isWrongOrPartial || it.isFreeInput)
        : pair.sharedItems || [];

    const rowsHtml =
      itemsToShow.length === 0
        ? `<tr><td colspan="6" style="text-align: center; padding: 1rem; color: var(--text-secondary);">אין סעיפים משותפים בקטגוריה זו בין שני התלמידים.</td></tr>`
        : itemsToShow
            .map((it) => {
              const typeBadge = it.isWrongOrPartial
                ? `<span class="status-badge status-disqualified">❌ טעות זהה!</span>`
                : it.isFreeInput
                ? `<span class="status-badge status-expired">✍️ קלט חופשי זהה!</span>`
                : `<span class="status-badge status-submitted">✅ תשובה נכונה זהה</span>`;

              return `
                <tr style="${it.isWrongOrPartial ? 'background: #fff1f2;' : it.isFreeInput ? 'background: #fffbeb;' : ''}">
                  <td><strong>${escapeHtml(it.itemLabel)}</strong></td>
                  <td><code dir="ltr" style="background: rgba(15,23,42,0.06); padding: 0.15rem 0.45rem; border-radius: 4px; font-weight: 700;">${escapeHtml(it.answerDisplay)}</code></td>
                  <td>${typeBadge}</td>
                  <td>${it.classCount} מתוך ${it.classTotal} תלמידים (<strong>${it.classPercent}%</strong>)</td>
                  <td dir="ltr" style="font-family: var(--font-mono); color: var(--text-secondary);">ln(${it.classProportion}) = ${it.rawLn.toFixed(2)}</td>
                  <td dir="ltr" style="font-family: var(--font-mono); font-weight: 800; color: var(--primary);">+${it.absLnScore.toFixed(2)}</td>
                </tr>
              `;
            })
            .join('');

    inspectorEl.innerHTML = `
      <div style="border: 2px solid var(--primary); border-radius: var(--radius-md); padding: 1.1rem; background: #f8fafc;">
        <div style="display: flex; justify-content: space-between; align-items: safe center; flex-wrap: wrap; gap: 0.75rem; margin-block-end: 0.75rem;">
          <div>
            <h3 style="margin: 0; font-size: 1.1rem; color: #1e3a8a;">
              🔍 פירוט ראיות והשוואת תשובות זהות: ${escapeHtml(pair.studentNameA)} (${escapeHtml(pair.versionLabelA)}) ⟷ ${escapeHtml(pair.studentNameB)} (${escapeHtml(pair.versionLabelB)})
            </h3>
            <div style="font-size: 0.86rem; color: var(--text-secondary); margin-block-start: 0.2rem;">
              ציון קרבה כולל: <strong style="color: var(--primary);">${pair.fullScore.toFixed(2)}</strong> (סכום ln מקורי: <code dir="ltr">${pair.rawNegativeLnSum.toFixed(2)}</code>) •
              ציון טעויות/קלט חופשי זהה: <strong style="color: var(--danger);">${pair.suspiciousOnlyScore.toFixed(2)}</strong> •
              סה"כ סעיפים זהים: <strong>${pair.sharedItemsCount}</strong> (מתוכם <strong style="color: var(--danger);">${pair.sharedWrongCount} טעויות זהות</strong>)
            </div>
          </div>
          <button type="button" id="btn-close-pair-inspector" class="btn btn-outline btn-sm">✕ סגור פירוט זוג</button>
        </div>
        <div class="table-responsive" style="max-block-size: 320px; overflow-y: auto;">
          <table class="data-table" style="font-size: 0.85rem;">
            <thead>
              <tr>
                <th>שאלה וסעיף</th>
                <th>התשובה הזהה של שני התלמידים</th>
                <th>סוג התאמה</th>
                <th>שכיחות בכיתה (p)</th>
                <th>ln(p)</th>
                <th>תרומה לציון |ln(p)|</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
    inspectorEl.classList.remove('hidden');
    const closeBtn = document.getElementById('btn-close-pair-inspector');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        inspectorEl.classList.add('hidden');
      });
    }
  }

  function renderCollusionMatrixModalContent() {
    if (!currentCollusionData) return;
    const data = currentCollusionData;
    const contentEl = document.getElementById('exam-collusion-content');
    const isSuspMode = currentCollusionMode === 'suspicious';

    document.getElementById('dialog-collusion-title').textContent = `🕵️ בדיקת העתקות (מטריצת קרבה): ${data.exam.title}`;
    document.getElementById('dialog-collusion-subtitle').textContent =
      `עודכן: ${data.generatedAt} • נבחנים במטריצה: ${data.studentCount} • סה"כ תתי-סעיפים שנבדקו: ${data.totalSubItems}`;

    if (data.studentCount < 2) {
      contentEl.innerHTML = `
        <div class="alert alert-warning" style="text-align: center; padding: 1.5rem;">
          נדרשים לפחות <strong>2 תלמידים</strong> שהגישו או החלו לענות על המבחן כדי לחשב מטריצת קרבה בין זוגות תלמידים.
        </div>
      `;
      return;
    }

    const maxScore = isSuspMode ? data.maxSuspiciousScore || 1 : data.maxFullScore || 1;

    const headerColsHtml = data.students
      .map(
        (s, idx) => `
        <th style="text-align: center; font-size: 0.8rem; min-inline-size: 92px;">
          <div>(${idx + 1}) ${escapeHtml(s.studentName)}</div>
          <div style="font-size: 0.72rem; font-weight: 400; color: var(--text-muted);">${escapeHtml(s.versionLabel)} | ציון ${s.totalScore}</div>
        </th>
      `
      )
      .join('');

    const matrixRowsHtml = data.students
      .map((sRow, i) => {
        const cellsHtml = data.students
          .map((_, j) => {
            const cell = data.matrix[i][j];
            if (!cell || cell.isSelf) {
              return `<td style="background: #f1f5f9; text-align: center; color: #94a3b8; font-weight: 700; vertical-align: middle;">—</td>`;
            }

            const scoreVal = isSuspMode ? cell.suspiciousOnlyScore : cell.fullScore;
            const ratio = maxScore > 0 ? Math.min(1, scoreVal / maxScore) : 0;

            let cellBg = '#ffffff';
            let textColor = '#0f172a';
            if (scoreVal > 0) {
              if (ratio >= 0.75 || cell.suspicionLevel === 'high') {
                cellBg = '#fee2e2';
                textColor = '#991b1b';
              } else if (ratio >= 0.45 || cell.suspicionLevel === 'medium') {
                cellBg = '#fef3c7';
                textColor = '#92400e';
              } else {
                cellBg = '#f0fdf4';
                textColor = '#166534';
              }
            }

            const subNote =
              cell.sharedWrongCount > 0
                ? `<div style="font-size: 0.7rem; color: var(--danger); font-weight: 700;">${cell.sharedWrongCount} טעויות זהות</div>`
                : `<div style="font-size: 0.7rem; color: var(--text-muted);">${cell.sharedItemsCount} סעיפים זהים</div>`;

            return `
              <td
                class="collusion-matrix-cell"
                data-a="${cell.attemptIdA}"
                data-b="${cell.attemptIdB}"
                title="לחצו לפירוט הסעיפים הזהים בין ${escapeHtml(cell.studentNameA)} ו-${escapeHtml(cell.studentNameB)}"
                style="background: ${cellBg}; color: ${textColor}; text-align: center; cursor: pointer; vertical-align: middle; transition: transform 0.1s ease;"
              >
                <div style="font-size: 1.02rem; font-weight: 800; font-family: var(--font-mono);">${scoreVal.toFixed(2)}</div>
                ${subNote}
              </td>
            `;
          })
          .join('');

        return `
          <tr>
            <th style="white-space: nowrap; text-align: right; background: var(--bg-subtle);">
              <div>(${i + 1}) <strong>${escapeHtml(sRow.studentName)}</strong></div>
              <div style="font-size: 0.74rem; font-weight: 400; color: var(--text-secondary);">
                ${escapeHtml(sRow.versionLabel)} • ציון: ${sRow.totalScore}
              </div>
            </th>
            ${cellsHtml}
          </tr>
        `;
      })
      .join('');

    const sortedPairs = (data.topPairs || [])
      .slice()
      .sort((a, b) =>
        isSuspMode
          ? b.suspiciousOnlyScore - a.suspiciousOnlyScore || b.fullScore - a.fullScore
          : b.fullScore - a.fullScore || b.suspiciousOnlyScore - a.suspiciousOnlyScore
      );

    const topPairsRowsHtml = sortedPairs
      .map((p, idx) => {
        const badgeClass =
          p.suspicionLevel === 'high'
            ? 'status-disqualified'
            : p.suspicionLevel === 'medium'
            ? 'status-expired'
            : 'status-submitted';

        return `
          <tr>
            <td><strong>${idx + 1}</strong></td>
            <td><strong>${escapeHtml(p.studentNameA)}</strong> <span class="brand-badge" style="font-size: 0.72rem;">${escapeHtml(p.versionLabelA)}</span></td>
            <td><strong>${escapeHtml(p.studentNameB)}</strong> <span class="brand-badge" style="font-size: 0.72rem;">${escapeHtml(p.versionLabelB)}</span></td>
            <td>
              <strong style="font-size: 1.05rem; color: var(--primary); font-family: var(--font-mono);">${p.fullScore.toFixed(2)}</strong>
              <span style="font-size: 0.76rem; color: var(--text-muted);" dir="ltr">(Σln = ${p.rawNegativeLnSum.toFixed(2)})</span>
            </td>
            <td><strong style="font-size: 1.02rem; color: var(--danger); font-family: var(--font-mono);">${p.suspiciousOnlyScore.toFixed(2)}</strong></td>
            <td>
              <strong>${p.sharedItemsCount}</strong> סעיפים זהים
              ${p.sharedWrongCount > 0 ? `<span style="color: var(--danger); font-weight: 700;"> (${p.sharedWrongCount} טעויות זהות!)</span>` : ''}
            </td>
            <td><span class="status-badge ${badgeClass}">${escapeHtml(p.suspicionLabel)}</span></td>
            <td>
              <button
                type="button"
                class="btn btn-outline btn-sm btn-inspect-collusion-pair"
                data-a="${p.attemptIdA}"
                data-b="${p.attemptIdB}"
              >
                🔍 פירוט ראיות
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    contentEl.innerHTML = `
      <h3 style="margin: 0 0 0.6rem; font-size: 1.08rem;">
        1. המטריצה הריבועית (${isSuspMode ? 'ציון טעויות זהות וקלטים חופשיים בלבד' : 'המודל המלא: סכום |ln(p)| על כל התשובות הזהות'})
      </h3>
      <div class="table-responsive" style="margin-block-end: 1.5rem;">
        <table class="data-table" style="font-size: 0.86rem;">
          <thead>
            <tr>
              <th>תלמיד/ה</th>
              ${headerColsHtml}
            </tr>
          </thead>
          <tbody>${matrixRowsHtml}</tbody>
        </table>
      </div>

      <h3 style="margin: 0 0 0.6rem; font-size: 1.08rem;">2. דירוג זוגות התלמידים בעלי ציון הקרבה הגבוה ביותר</h3>
      <div class="table-responsive">
        <table class="data-table" style="font-size: 0.86rem;">
          <thead>
            <tr>
              <th>#</th>
              <th>תלמיד/ה א'</th>
              <th>תלמיד/ה ב'</th>
              <th>ציון קרבה כולל Σ|ln(p)|</th>
              <th>ציון טעויות/קלט חופשי זהה</th>
              <th>סעיפים זהים</th>
              <th>רמת חשד</th>
              <th>בדיקת ראיות</th>
            </tr>
          </thead>
          <tbody>${topPairsRowsHtml}</tbody>
        </table>
      </div>
    `;

    contentEl.querySelectorAll('.collusion-matrix-cell, .btn-inspect-collusion-pair').forEach((el) => {
      el.addEventListener('click', () => {
        const a = parseInt(el.dataset.a, 10);
        const b = parseInt(el.dataset.b, 10);
        renderCollusionPairInspector(a, b);
      });
    });
  }

  const btnCollusionPdf = document.getElementById('btn-collusion-download-pdf');
  if (btnCollusionPdf) {
    btnCollusionPdf.addEventListener('click', () => {
      const targetId = activeCollusionExamId || selectedExamId;
      if (!targetId) return;
      window.open(
        `/api/admin/exams/${targetId}/collusion-pdf?mode=${encodeURIComponent(currentCollusionMode)}&adminPassword=${encodeURIComponent(adminPassword)}`,
        '_blank'
      );
    });
  }

  const btnCollusionCsv = document.getElementById('btn-collusion-download-csv');
  if (btnCollusionCsv) {
    btnCollusionCsv.addEventListener('click', () => {
      const targetId = activeCollusionExamId || selectedExamId;
      if (!targetId) return;
      window.open(
        `/api/admin/exams/${targetId}/collusion-csv?adminPassword=${encodeURIComponent(adminPassword)}`,
        '_blank'
      );
    });
  }

  // =========================================================
  // COMPREHENSIVE STATISTICAL REPORT MODAL (EXAM & QUESTIONS)
  // =========================================================
  async function openExamStatisticsModal(examId) {
    if (!dialogExamStats) return;
    activeStatsExamId = examId;
    const contentEl = document.getElementById('exam-stats-content');
    document.getElementById('dialog-stats-title').textContent = '📈 דוח סטטיסטי למבחן ולשאלות';
    document.getElementById('dialog-stats-subtitle').textContent = 'מחשב נתונים סטטיסטיים...';
    contentEl.innerHTML = '<div style="padding: 2rem; text-align: center;">טוען ומחשב דוח סטטיסטי מפורט...</div>';
    dialogExamStats.showModal();

    try {
      const res = await adminFetch(`/api/admin/exams/${examId}/stats`);
      if (!res.ok) {
        contentEl.innerHTML = '<div class="alert alert-danger">שגיאה בטעינת הדוח הסטטיסטי.</div>';
        return;
      }
      const { stats } = await res.json();
      renderStatisticalReportModalContent(stats);
    } catch (_) {
      contentEl.innerHTML = '<div class="alert alert-danger">שגיאת תקשורת בטעינת הדוח הסטטיסטי.</div>';
    }
  }

  function renderStatisticalReportModalContent(stats) {
    const { exam, counts, overall, distribution, versionStats, sectionStats, questionStats, generatedAt } = stats;
    document.getElementById('dialog-stats-title').textContent = `📈 דוח סטטיסטי: ${exam.title}`;
    document.getElementById('dialog-stats-subtitle').textContent =
      `עודכן: ${generatedAt} • סה"כ נבחנים: ${counts.total} (הגישו: ${counts.completed} | פעילים כעת: ${counts.active} | נפסלו: ${counts.disqualified})`;

    const distRowsHtml = (distribution || [])
      .map(
        (b) => `
        <tr>
          <td><strong>${escapeHtml(b.label)}</strong></td>
          <td><strong>${b.count}</strong> תלמידים</td>
          <td style="min-inline-size: 220px;">
            <div style="display: flex; align-items: safe center; gap: 0.65rem;">
              <div style="flex: 1; block-size: 12px; background: #e2e8f0; border-radius: 999px; overflow: hidden;">
                <div style="inline-size: ${b.percent}%; block-size: 100%; background: ${b.color}; border-radius: 999px;"></div>
              </div>
              <strong style="min-inline-size: 46px;">${b.percent}%</strong>
            </div>
          </td>
        </tr>
      `
      )
      .join('');

    const versionRowsHtml = (versionStats || [])
      .map(
        (v) => `
        <tr>
          <td><span class="brand-badge">${escapeHtml(v.label)}</span></td>
          <td><strong>${v.completedCount}</strong> (פעילים: ${v.activeCount})</td>
          <td><strong style="color: var(--primary); font-size: 1.05rem;">${v.avgScore}</strong></td>
          <td>${v.minScore} – ${v.maxScore}</td>
        </tr>
      `
      )
      .join('');

    const sectionRowsHtml = (sectionStats || [])
      .map(
        (s) => `
        <tr>
          <td><strong>${escapeHtml(s.title)}</strong></td>
          <td><strong>${s.avgScore}</strong> / ${s.maxPoints} נק'</td>
          <td>
            <div style="display: flex; align-items: safe center; gap: 0.5rem;">
              <div style="inline-size: 110px; block-size: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden;">
                <div style="inline-size: ${s.successRate}%; block-size: 100%; background: var(--primary);"></div>
              </div>
              <strong>${s.successRate}%</strong>
            </div>
          </td>
        </tr>
      `
      )
      .join('');

    const highlightsHtml =
      overall.easiestQuestion && overall.hardestQuestion && counts.completed > 0
        ? `
          <div class="grid-2" style="margin-block-end: 1.25rem;">
            <div class="alert alert-success" style="margin: 0;">
              <strong>🌟 השאלה עם אחוז ההצלחה הגבוה ביותר:</strong><br>
              ${escapeHtml(overall.easiestQuestion.title)} (<strong>${overall.easiestQuestion.successRate}%</strong> הצלחה ממוצעת)
            </div>
            <div class="alert alert-warning" style="margin: 0;">
              <strong>🎯 השאלה המאתגרת ביותר במבחן:</strong><br>
              ${escapeHtml(overall.hardestQuestion.title)} (<strong>${overall.hardestQuestion.successRate}%</strong> הצלחה ממוצעת)
            </div>
          </div>
        `
        : '';

    const questionsCardsHtml = (questionStats || [])
      .map((q) => {
        const barColor =
          q.successRate >= 80
            ? 'var(--success)'
            : q.successRate >= 60
            ? 'var(--primary)'
            : 'var(--danger)';

        const subItemsRows = (q.subItems || [])
          .map((sub) => {
            const wrongAnswered = Math.max(0, sub.wrongCount - sub.unansweredCount);
            return `
              <tr>
                <td><strong>${escapeHtml(sub.label)}</strong></td>
                <td>${sub.answeredCount} מתוך ${counts.completed} (<strong>${sub.selectionRate}%</strong>)</td>
                <td style="color: var(--success); font-weight: 700;">${sub.correctCount}</td>
                <td style="color: var(--warning); font-weight: 700;">${sub.partialCount}</td>
                <td style="color: var(--danger); font-weight: 700;">${wrongAnswered}</td>
                <td>
                  <div style="display: flex; align-items: safe center; gap: 0.45rem;">
                    <div style="inline-size: 80px; block-size: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden;">
                      <div style="inline-size: ${sub.accuracyAmongAnswered}%; block-size: 100%; background: ${sub.accuracyAmongAnswered >= 75 ? 'var(--success)' : sub.accuracyAmongAnswered >= 50 ? 'var(--primary)' : 'var(--danger)'};"></div>
                    </div>
                    <strong>${sub.accuracyAmongAnswered}%</strong>
                  </div>
                </td>
              </tr>
            `;
          })
          .join('');

        return `
          <div style="border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.15rem; margin-block-end: 1rem; background: #ffffff;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 0.75rem; margin-block-end: 0.75rem;">
              <div style="flex: 1; min-inline-size: 240px;">
                <h3 style="margin: 0 0 0.25rem; font-size: 1.08rem; color: #1e3a8a;">${escapeHtml(q.title)}</h3>
                <div style="font-size: 0.84rem; color: var(--text-secondary);">
                  רמת קושי בפועל: <strong>${escapeHtml(q.difficultyLabel)}</strong> •
                  <span style="color: var(--success); font-weight: 700;">ניקוד מלא: ${q.fullScoreCount} (${q.fullScorePercent}%)</span> |
                  <span style="color: var(--warning); font-weight: 700;">ניקוד חלקי: ${q.partialScoreCount} (${q.partialScorePercent}%)</span> |
                  <span style="color: var(--danger); font-weight: 700;">ציון 0: ${q.zeroScoreCount} (${q.zeroScorePercent}%)</span>
                </div>
              </div>
              <div style="text-align: left; min-inline-size: 190px;">
                <div style="font-weight: 800; font-size: 1rem; color: var(--primary);">
                  ממוצע: ${q.avgScore} / ${q.maxPoints} נק' (${q.successRate}%)
                </div>
                <div style="inline-size: 100%; block-size: 9px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-block-start: 0.3rem;">
                  <div style="inline-size: ${q.successRate}%; block-size: 100%; background: ${barColor};"></div>
                </div>
              </div>
            </div>

            ${
              subItemsRows
                ? `<div class="table-responsive">
                     <table class="data-table" style="font-size: 0.86rem;">
                       <thead>
                         <tr>
                           <th>תת-סעיף בשאלה</th>
                           <th>מספר עונים / שיעור בחירה</th>
                           <th>✅ תשובה מלאה</th>
                           <th>⚠️ ניקוד חלקי</th>
                           <th>❌ תשובה שגויה</th>
                           <th>% הצלחה לעונים על הסעיף</th>
                         </tr>
                       </thead>
                       <tbody>${subItemsRows}</tbody>
                     </table>
                   </div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    document.getElementById('exam-stats-content').innerHTML = `
      <div class="grid-stats" style="margin-block-end: 1.25rem;">
        <div class="stat-card" style="background: var(--primary-soft); border-color: #93c5fd;">
          <div class="stat-value">${overall.avgScore}</div>
          <div class="stat-label" style="font-weight: 700; color: #1e3a8a;">ממוצע ציונים במבחן</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${overall.medianScore}</div>
          <div class="stat-label">חציון (Median)</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${overall.stdDev}</div>
          <div class="stat-label">סטיית תקן</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="font-size: 1.35rem;">${overall.minScore} – ${overall.maxScore}</div>
          <div class="stat-label">טווח ציונים (מינ'–מקס')</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color: var(--success);">${overall.passRate}%</div>
          <div class="stat-label">אחוז עוברים (${overall.passCount} תלמידים)</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${overall.avgDurationMinutes} דק'</div>
          <div class="stat-label">זמן פתרון ממוצע</div>
        </div>
      </div>

      ${highlightsHtml}

      <div class="grid-2" style="margin-block-end: 1.5rem;">
        <div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1rem;">
          <h3 style="margin: 0 0 0.65rem; font-size: 1.05rem;">📊 התפלגות ציונים במבחן</h3>
          <div class="table-responsive">
            <table class="data-table" style="font-size: 0.88rem;">
              <thead>
                <tr>
                  <th>טווח ציונים</th>
                  <th>מספר תלמידים</th>
                  <th>שיעור מהמגישים</th>
                </tr>
              </thead>
              <tbody>${distRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 1rem;">
          ${
            versionRowsHtml
              ? `<div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1rem;">
                   <h3 style="margin: 0 0 0.65rem; font-size: 1.05rem;">🎲 השוואה לפי גרסאות המבחן (א'–ד')</h3>
                   <div class="table-responsive">
                     <table class="data-table" style="font-size: 0.86rem;">
                       <thead>
                         <tr>
                           <th>גרסה</th>
                           <th>מגישים</th>
                           <th>ציון ממוצע</th>
                           <th>טווח ציונים</th>
                         </tr>
                       </thead>
                       <tbody>${versionRowsHtml}</tbody>
                     </table>
                   </div>
                 </div>`
              : ''
          }
          ${
            sectionRowsHtml
              ? `<div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1rem;">
                   <h3 style="margin: 0 0 0.65rem; font-size: 1.05rem;">📑 ביצועים לפי חלקי המבחן</h3>
                   <div class="table-responsive">
                     <table class="data-table" style="font-size: 0.86rem;">
                       <thead>
                         <tr>
                           <th>חלק במבחן</th>
                           <th>ניקוד ממוצע</th>
                           <th>אחוז הצלחה</th>
                         </tr>
                       </thead>
                       <tbody>${sectionRowsHtml}</tbody>
                     </table>
                   </div>
                 </div>`
              : ''
          }
        </div>
      </div>

      <h2 style="font-size: 1.2rem; margin-block: 1.25rem 0.85rem;">📋 ניתוח סטטיסטי מפורט לכל שאלה ולכל סעיף פנימי</h2>
      <div>${questionsCardsHtml}</div>
    `;
  }

  const btnStatsPdf = document.getElementById('btn-stats-download-pdf');
  if (btnStatsPdf) {
    btnStatsPdf.addEventListener('click', () => {
      const targetId = activeStatsExamId || selectedExamId;
      if (!targetId) return;
      window.open(
        `/api/admin/exams/${targetId}/stats-pdf?adminPassword=${encodeURIComponent(adminPassword)}`,
        '_blank'
      );
    });
  }

  const btnStatsHtml = document.getElementById('btn-stats-download-html');
  if (btnStatsHtml) {
    btnStatsHtml.addEventListener('click', () => {
      const targetId = activeStatsExamId || selectedExamId;
      if (!targetId) return;
      window.open(
        `/api/admin/exams/${targetId}/stats-pdf?download=1&adminPassword=${encodeURIComponent(adminPassword)}`,
        '_blank'
      );
    });
  }

  const btnStatsCsv = document.getElementById('btn-stats-download-csv');
  if (btnStatsCsv) {
    btnStatsCsv.addEventListener('click', () => {
      const targetId = activeStatsExamId || selectedExamId;
      if (!targetId) return;
      window.open(
        `/api/admin/exams/${targetId}/stats-csv?adminPassword=${encodeURIComponent(adminPassword)}`,
        '_blank'
      );
    });
  }

  function renderExamQuestionsList(questions) {
    const typeNames = {
      input_pair_yes_no: '1. קוד + דוגמה ל-Yes ודוגמה ל-No',
      multiple_choice: '2. קוד + שאלה + 4 תשובות לבחירה',
      code_completion: '3. השלמת קוד חסר',
      bug_fix: '4. איתור שורה שגויה ובחירת תיקון',
      io_table: '5. טבלת קלט/פלט (דו-כיוונית / בחירה)',
      code_output: '5. טבלת קלט/פלט (מעקב קוד)',
      code_trace_and_explain: 'מעקב קוד ממוספר + שאלה אמריקאית'
    };

    const listEl = document.getElementById('exam-questions-admin-list');
    if (questions.length === 0) {
      listEl.innerHTML = `<p style="color: var(--text-secondary);">אין שאלות במבחן זה עדיין. לחצו על "➕ הוספת שאלה חדשה למבחן".</p>`;
      return;
    }

    listEl.innerHTML = questions
      .map((q) => `
        <div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1rem; margin-block-end: 0.75rem; display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;">
          <div style="flex: 1; min-inline-size: 240px;">
            <div style="font-weight: 700; font-size: 1.05rem;">${escapeHtml(q.title)}</div>
            <div style="font-size: 0.84rem; color: var(--primary); font-weight: 600; margin-block: 0.2rem;">
              סוג שאלה: ${escapeHtml(typeNames[q.question_type] || q.question_type)} | ניקוד: ${q.points} נק'
            </div>
            <div style="font-size: 0.9rem; color: var(--text-secondary);">${escapeHtml(q.prompt)}</div>
          </div>
          <div style="display: flex; gap: 0.4rem;">
            <button type="button" class="btn btn-outline btn-sm btn-edit-q" data-qid="${q.id}">✏️ ערוך שאלה</button>
            <button type="button" class="btn btn-danger btn-sm btn-delete-q" data-qid="${q.id}">🗑️ מחק</button>
          </div>
        </div>
      `)
      .join('');

    listEl.querySelectorAll('.btn-edit-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qId = parseInt(btn.dataset.qid, 10);
        const qObj = questions.find((item) => item.id === qId);
        if (qObj) openQuestionEditorModal(qObj);
      });
    });

    listEl.querySelectorAll('.btn-delete-q').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const qId = parseInt(btn.dataset.qid, 10);
        await adminFetch(`/api/admin/questions/${qId}`, { method: 'DELETE' });
        await openExamPage(selectedExamId);
      });
    });
  }

  // =========================================================
  // INSPECT STUDENT ATTEMPT MODAL
  // =========================================================
  async function openInspectAttemptModal(attemptId) {
    try {
      const res = await adminFetch(`/api/admin/attempts/${attemptId}`);
      if (!res.ok) return;
      const data = await res.json();
      const att = data.attempt;
      const detailsMap = att.grading_details || {};
      const violations = data.violations || [];

      let questionsHtml = '';
      for (const qInfo of Object.values(detailsMap)) {
        const repItems = (qInfo.report && qInfo.report.items) || [];
        const itemsHtml = repItems
          .map((item) => `
            <div style="padding: 0.6rem; border-block-end: 1px solid var(--border-subtle); font-size: 0.88rem;">
              <div style="display: flex; justify-content: space-between; font-weight: 700;">
                <span>${escapeHtml(item.label)}</span>
                <span>${item.score} / ${item.maxPoints} נק'</span>
              </div>
              <div><strong>תשובת התלמיד:</strong> <code dir="ltr">${escapeHtml(item.studentAnswerDisplay)}</code></div>
              <div><strong>תשובה נכונה:</strong> <code dir="ltr">${escapeHtml(item.correctAnswerDisplay)}</code></div>
              <div style="color: var(--text-secondary);"><strong>משוב:</strong> ${escapeHtml(item.feedback)}</div>
            </div>
          `)
          .join('');

        questionsHtml += `
          <div style="border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem; margin-block-end: 0.75rem;">
            <div style="display: flex; justify-content: space-between; font-weight: 700; margin-block-end: 0.4rem; color: var(--primary);">
              <span>${escapeHtml(qInfo.title)}</span>
              <span>${Number(qInfo.score)} / ${Number(qInfo.maxPoints)} נק'</span>
            </div>
            ${itemsHtml}
          </div>
        `;
      }

      const violationsHtml = violations.length > 0
        ? `<ul style="margin: 0; padding-inline-start: 1.2rem; font-size: 0.85rem; color: var(--danger);">
             ${violations.map((v) => `<li><strong>${escapeHtml(v.violation_type)}</strong>: ${escapeHtml(v.details)} (${escapeHtml(v.created_at)})</li>`).join('')}
           </ul>`
        : '<div style="font-size: 0.85rem; color: var(--success);">לא נרשמו חריגות מסך מלא.</div>';

      document.getElementById('inspect-attempt-content').innerHTML = `
        <div style="margin-block-end: 1rem; display: flex; justify-content: space-between; align-items: safe center; flex-wrap: wrap;">
          <div>
            <strong>תלמיד/ה:</strong> ${escapeHtml(att.student_name)} (${escapeHtml(att.student_id_number)}) |
            <strong>ציון סופי:</strong> <span style="font-size: 1.25rem; font-weight: 800; color: var(--primary);">${Number(att.total_score)}</span> / 100
          </div>
          ${
            att.status === 'disqualified'
              ? `<button type="button" id="modal-btn-reopen" class="btn btn-danger btn-sm">🔓 איפוס פסילה ופתיחה מחדש</button>`
              : ''
          }
        </div>
        <div style="margin-block-end: 1rem;">
          <strong>יומן חריגות מסך מלא:</strong>
          ${violationsHtml}
        </div>
        <div>${questionsHtml}</div>
      `;

      const modalReopenBtn = document.getElementById('modal-btn-reopen');
      if (modalReopenBtn) {
        modalReopenBtn.addEventListener('click', async () => {
          await adminFetch(`/api/admin/attempts/${att.id}/reopen`, {
            method: 'POST',
            body: { extraMinutes: 10 }
          });
          dialogInspect.close();
          if (selectedExamId) pollExamAttemptsLive(selectedExamId);
        });
      }

      dialogInspect.showModal();
    } catch (_) {}
  }

  // =========================================================
  // VISUAL QUESTION BUILDER FOR ALL 5 TEMPLATES
  // =========================================================
  const qTypeSelect = document.getElementById('edit-q-type');
  const visualContainer = document.getElementById('visual-builder-container');

  qTypeSelect.addEventListener('change', () => {
    initDefaultBuilderStateForType(qTypeSelect.value);
    renderVisualBuilder(qTypeSelect.value);
    syncVisualToRawJson();
  });

  function initDefaultBuilderStateForType(qType) {
    if (qType === 'input_pair_yes_no') {
      document.getElementById('edit-q-code').value =
        document.getElementById('edit-q-code').value ||
        `num1 = int(input())\nnum2 = int(input())\nif num1 > 5 and num2 % 3 == 1:\n    print("Yes")\nelse:\n    print("No")`;
      builderState.yesNoInputs = 'num1:int, num2:int';
      builderState.yesNoSampleYes = 'num1=7, num2=4';
      builderState.yesNoSampleNo = 'num1=3, num2=4';
      builderState.yesNoExplanation = 'כדי שידפיס Yes שני התנאים ב-and חייבים להתקיים.';
    } else if (qType === 'multiple_choice') {
      document.getElementById('edit-q-code').value =
        document.getElementById('edit-q-code').value || `s = "Python"\nprint(s[1:4])`;
      builderState.mcOptions = [
        { id: 'opt_1', text: 'yth' },
        { id: 'opt_2', text: 'Pyt' },
        { id: 'opt_3', text: 'ytho' },
        { id: 'opt_4', text: 'Error' }
      ];
      builderState.mcCorrectId = 'opt_1';
      builderState.mcExplanation = 'החיתוך s[1:4] מתחיל באינדקס 1 ועוצר לפני אינדקס 4 (תווים 1, 2, 3).';
    } else if (qType === 'code_completion') {
      document.getElementById('edit-q-code').value =
        document.getElementById('edit-q-code').value ||
        `msg = input()\nsize = int(input())\nlst1 = []\ni = 0\nwhile i < len([השלמה 1]):\n    txt = msg[i : i + [השלמה 2]]\n    lst1.append(txt)\n    i += size`;
      builderState.blanks = [
        { id: 'b1', number: 1, label: 'השלמה 1', answer: 'msg', optionsText: 'msg | lst1 | size | txt', explanation: 'אורך המחרוזת הנקלטת msg' },
        { id: 'b2', number: 2, label: 'השלמה 2', answer: 'size', optionsText: 'size | 1 | len(msg) | i', explanation: 'חיתוך מקטע באורך size' }
      ];
    } else if (qType === 'bug_fix') {
      document.getElementById('edit-q-code').value =
        document.getElementById('edit-q-code').value ||
        `lst1 = ["a", "b", "c", "a"]\nlst2 = lst1\nlst1.reverse()\nif lst1 == lst2:\n    print("Palindrome")\nelse:\n    print("Not Palindrome")`;
      builderState.bugLineNumber = '2';
      builderState.bugFixOptions = [
        { id: 'fix_1', code: 'lst2 = lst1.copy()' },
        { id: 'fix_2', code: 'lst2 = lst1.reverse()' },
        { id: 'fix_3', code: 'if lst1 != lst2:' },
        { id: 'fix_4', code: 'lst1 = []' }
      ];
      builderState.bugCorrectFixId = 'fix_1';
      builderState.bugExplanation = 'בשורה 2 ההשמה lst2 = lst1 מצביעה לאותה רשימה בזיכרון במקום ליצור עותק נפרד.';
    } else if (qType === 'io_table' || qType === 'code_output') {
      document.getElementById('edit-q-code').value =
        document.getElementById('edit-q-code').value || `str1 = "Python"\nstr2 = "Code25"`;
      builderState.ioRows = [
        {
          id: 'row_1',
          label: 'שורה 1',
          direction: 'input_to_output',
          answerMode: 'text',
          givenText: 'print(str1[0] + str2[-2:])',
          expectedText: 'P25',
          optionsText: '',
          explanation: 'התו הראשון של Python ושני התווים האחרונים של Code25.'
        },
        {
          id: 'row_2',
          label: 'שורה 2',
          direction: 'output_to_input',
          answerMode: 'options',
          givenText: 'True',
          expectedText: "print('o' in str1)",
          optionsText: "print('o' in str1) | print('z' in str1) | print(str1.isdigit())",
          explanation: "האות 'o' נמצאת במחרוזת str1 ולכן מודפס True."
        }
      ];
    }
  }

  function renderVisualBuilder(qType) {
    if (qType === 'input_pair_yes_no') {
      visualContainer.innerHTML = `
        <h3 style="margin-block: 0 0.75rem; font-size: 1.05rem;">הגדרת שאלה: קוד + קלט ל-Yes וקלט ל-No</h3>
        <div class="form-group">
          <label class="form-label">משתני הקלט בקוד (שם:סוג, מופרדים בפסיק – למשל <code>num1:int, num2:int</code> או <code>word:str</code>):</label>
          <input type="text" id="vb-yesno-inputs" class="form-control input-ltr" value="${escapeHtml(builderState.yesNoInputs)}">
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">דוגמה לקלט שמדפיס Yes (יוצג בדוח הסיום):</label>
            <input type="text" id="vb-yesno-sample-yes" class="form-control input-ltr" value="${escapeHtml(builderState.yesNoSampleYes)}" placeholder="למשל: num1=7, num2=4">
          </div>
          <div class="form-group">
            <label class="form-label">דוגמה לקלט שמדפיס No (יוצג בדוח הסיום):</label>
            <input type="text" id="vb-yesno-sample-no" class="form-control input-ltr" value="${escapeHtml(builderState.yesNoSampleNo)}" placeholder="למשל: num1=3, num2=4">
          </div>
        </div>
        <div class="form-group" style="margin-block-end: 0;">
          <label class="form-label">הסבר לתלמיד (יוצג בדוח הסיום במקרה של טעות):</label>
          <input type="text" id="vb-yesno-exp" class="form-control" value="${escapeHtml(builderState.yesNoExplanation)}">
        </div>
      `;

      ['vb-yesno-inputs', 'vb-yesno-sample-yes', 'vb-yesno-sample-no', 'vb-yesno-exp'].forEach((id) => {
        document.getElementById(id).addEventListener('input', () => {
          builderState.yesNoInputs = document.getElementById('vb-yesno-inputs').value;
          builderState.yesNoSampleYes = document.getElementById('vb-yesno-sample-yes').value;
          builderState.yesNoSampleNo = document.getElementById('vb-yesno-sample-no').value;
          builderState.yesNoExplanation = document.getElementById('vb-yesno-exp').value;
          syncVisualToRawJson();
        });
      });
    } else if (qType === 'multiple_choice') {
      const optsHtml = builderState.mcOptions
        .map((opt, idx) => {
          const checked = builderState.mcCorrectId === opt.id ? 'checked' : '';
          return `
            <div style="display: flex; align-items: safe center; gap: 0.6rem; margin-block-end: 0.5rem;">
              <input type="radio" name="vb-mc-correct" class="vb-mc-radio" value="${opt.id}" ${checked}>
              <span style="font-weight: 700; min-inline-size: 75px;">תשובה ${idx + 1}:</span>
              <input type="text" class="form-control vb-mc-text" data-idx="${idx}" value="${escapeHtml(opt.text)}" placeholder="טקסט או פלט לתשובה ${idx + 1}...">
            </div>
          `;
        })
        .join('');

      visualContainer.innerHTML = `
        <h3 style="margin-block: 0 0.75rem; font-size: 1.05rem;">הגדרת 4 תשובות אופציונליות (סמנו בנקודה את התשובה הנכונה)</h3>
        ${optsHtml}
        <div class="form-group" style="margin-block-start: 0.75rem; margin-block-end: 0;">
          <label class="form-label">הסבר לתלמיד מדוע זו התשובה הנכונה (יוצג בדוח הסיום):</label>
          <input type="text" id="vb-mc-exp" class="form-control" value="${escapeHtml(builderState.mcExplanation)}">
        </div>
      `;

      visualContainer.querySelectorAll('.vb-mc-radio').forEach((r) => {
        r.addEventListener('change', () => {
          builderState.mcCorrectId = r.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-mc-text').forEach((inp) => {
        inp.addEventListener('input', () => {
          const idx = parseInt(inp.dataset.idx, 10);
          builderState.mcOptions[idx].text = inp.value;
          syncVisualToRawJson();
        });
      });

      document.getElementById('vb-mc-exp').addEventListener('input', (e) => {
        builderState.mcExplanation = e.target.value;
        syncVisualToRawJson();
      });
    } else if (qType === 'code_completion') {
      const blanksRows = builderState.blanks
        .map((b, idx) => `
          <div style="background: #fff; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); margin-block-end: 0.5rem;">
            <div style="font-weight: 700; margin-block-end: 0.4rem;">[השלמה ${idx + 1}]</div>
            <div class="grid-2">
              <div>
                <label class="form-label" style="font-size: 0.8rem;">התשובה הנכונה להשלמה ${idx + 1}:</label>
                <input type="text" class="form-control input-ltr vb-blank-ans" data-idx="${idx}" value="${escapeHtml(b.answer)}" placeholder="למשל: msg">
              </div>
              <div>
                <label class="form-label" style="font-size: 0.8rem;">אפשרויות לבחירה מרשימה (השאירו ריק להקלדה חופשית, או הפרידו ב-|):</label>
                <input type="text" class="form-control input-ltr vb-blank-opts" data-idx="${idx}" value="${escapeHtml(b.optionsText || '')}" placeholder="אופציונלי: msg | size | lst1">
              </div>
            </div>
            <div style="margin-block-start: 0.4rem;">
              <label class="form-label" style="font-size: 0.8rem;">הסבר לתלמיד להשלמה זו:</label>
              <input type="text" class="form-control vb-blank-exp" data-idx="${idx}" value="${escapeHtml(b.explanation || '')}">
            </div>
          </div>
        `)
        .join('');

      visualContainer.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: safe center; margin-block-end: 0.75rem;">
          <h3 style="margin: 0; font-size: 1.05rem;">מקומות חסרים להשלמה בקוד (כתבו בקוד למעלה <code>[השלמה 1]</code>, <code>[השלמה 2]</code>...)</h3>
          <button type="button" id="btn-vb-add-blank" class="btn btn-outline btn-sm">➕ הוסף השלמה</button>
        </div>
        ${blanksRows}
      `;

      document.getElementById('btn-vb-add-blank').addEventListener('click', () => {
        const nextNum = builderState.blanks.length + 1;
        builderState.blanks.push({
          id: 'b' + nextNum,
          number: nextNum,
          label: `השלמה ${nextNum}`,
          answer: '',
          optionsText: '',
          explanation: ''
        });
        renderVisualBuilder('code_completion');
        syncVisualToRawJson();
      });

      visualContainer.querySelectorAll('.vb-blank-ans').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.blanks[parseInt(inp.dataset.idx, 10)].answer = inp.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-blank-opts').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.blanks[parseInt(inp.dataset.idx, 10)].optionsText = inp.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-blank-exp').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.blanks[parseInt(inp.dataset.idx, 10)].explanation = inp.value;
          syncVisualToRawJson();
        });
      });
    } else if (qType === 'bug_fix') {
      const fixOptsHtml = builderState.bugFixOptions
        .map((opt, idx) => {
          const checked = builderState.bugCorrectFixId === opt.id ? 'checked' : '';
          return `
            <div style="display: flex; align-items: safe center; gap: 0.6rem; margin-block-end: 0.45rem;">
              <input type="radio" name="vb-bug-correct" class="vb-bug-radio" value="${opt.id}" ${checked}>
              <span style="font-weight: 700; min-inline-size: 90px;">אפשרות ${idx + 1}:</span>
              <input type="text" class="form-control input-ltr vb-bug-code" data-idx="${idx}" value="${escapeHtml(opt.code)}" placeholder="קוד התיקון...">
            </div>
          `;
        })
        .join('');

      visualContainer.innerHTML = `
        <h3 style="margin-block: 0 0.75rem; font-size: 1.05rem;">הגדרת השורה השגויה ואפשרויות התיקון</h3>
        <div class="form-group">
          <label class="form-label">מספר השורה שבה נמצאת השגיאה בקוד למעלה (השורות ממוספרות אוטומטית מ-1):</label>
          <input type="text" id="vb-bug-line" class="form-control input-ltr" style="max-inline-size: 140px;" value="${escapeHtml(builderState.bugLineNumber)}">
        </div>
        <div class="form-group">
          <label class="form-label">4 אפשרויות לתיקון השגיאה (סמנו את האפשרות הנכונה):</label>
          ${fixOptsHtml}
        </div>
        <div class="form-group" style="margin-block-end: 0;">
          <label class="form-label">הסבר לתלמיד (מה הייתה השגיאה ולמה התיקון הנבחר פותר אותה):</label>
          <input type="text" id="vb-bug-exp" class="form-control" value="${escapeHtml(builderState.bugExplanation)}">
        </div>
      `;

      document.getElementById('vb-bug-line').addEventListener('input', (e) => {
        builderState.bugLineNumber = e.target.value;
        syncVisualToRawJson();
      });

      visualContainer.querySelectorAll('.vb-bug-radio').forEach((r) => {
        r.addEventListener('change', () => {
          builderState.bugCorrectFixId = r.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-bug-code').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.bugFixOptions[parseInt(inp.dataset.idx, 10)].code = inp.value;
          syncVisualToRawJson();
        });
      });

      document.getElementById('vb-bug-exp').addEventListener('input', (e) => {
        builderState.bugExplanation = e.target.value;
        syncVisualToRawJson();
      });
    } else if (qType === 'io_table' || qType === 'code_output') {
      const rowsHtml = builderState.ioRows
        .map((r, idx) => `
          <div style="background: #fff; padding: 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); margin-block-end: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: safe center; margin-block-end: 0.5rem;">
              <strong>שורה ${idx + 1} בטבלה</strong>
              <button type="button" class="btn btn-danger btn-sm vb-io-del" data-idx="${idx}">✕ הסר שורה</button>
            </div>
            <div class="grid-2">
              <div>
                <label class="form-label" style="font-size: 0.8rem;">מה נתון ומה התלמיד משלים?</label>
                <select class="form-control vb-io-dir" data-idx="${idx}">
                  <option value="input_to_output" ${r.direction === 'input_to_output' ? 'selected' : ''}>נתון קלט/פקודה -> התלמיד משלים פלט</option>
                  <option value="output_to_input" ${r.direction === 'output_to_input' ? 'selected' : ''}>נתון פלט -> התלמיד משלים קלט</option>
                </select>
              </div>
              <div>
                <label class="form-label" style="font-size: 0.8rem;">אופן המענה של התלמיד בשורה זו:</label>
                <select class="form-control vb-io-mode" data-idx="${idx}">
                  <option value="text" ${r.answerMode === 'text' ? 'selected' : ''}>הקלדה חופשית (עם הורדת 1 נק' על גרשיים/אותיות)</option>
                  <option value="options" ${r.answerMode === 'options' ? 'selected' : ''}>בחירה מתוך אפשרויות מסומנות מראש</option>
                </select>
              </div>
            </div>
            <div class="grid-2" style="margin-block-start: 0.5rem;">
              <div>
                <label class="form-label" style="font-size: 0.8rem;">${r.direction === 'output_to_input' ? 'הפלט הנתון שמוצג לתלמיד:' : 'הקלט / הפקודה שמוצגת לתלמיד:'}</label>
                <input type="text" class="form-control input-ltr vb-io-given" data-idx="${idx}" value="${escapeHtml(r.givenText)}">
              </div>
              <div>
                <label class="form-label" style="font-size: 0.8rem;">התשובה הנכונה (${r.direction === 'output_to_input' ? 'הקלט הנכון' : 'הפלט הנכון'}):</label>
                <input type="text" class="form-control input-ltr vb-io-expected" data-idx="${idx}" value="${escapeHtml(r.expectedText)}">
              </div>
            </div>
            <div class="${r.answerMode === 'options' ? '' : 'hidden'}" style="margin-block-start: 0.5rem;">
              <label class="form-label" style="font-size: 0.8rem;">אפשרויות לבחירה בשורה זו (מופרדות בסימן <code>|</code>, כולל התשובה הנכונה):</label>
              <input type="text" class="form-control input-ltr vb-io-opts" data-idx="${idx}" value="${escapeHtml(r.optionsText || '')}" placeholder="למשל: P25 | Py25 | Error | None">
            </div>
            <div style="margin-block-start: 0.5rem;">
              <label class="form-label" style="font-size: 0.8rem;">הסבר לתלמיד עבור שורה זו (יוצג בדוח הסיום):</label>
              <input type="text" class="form-control vb-io-exp" data-idx="${idx}" value="${escapeHtml(r.explanation || '')}">
            </div>
          </div>
        `)
        .join('');

      visualContainer.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: safe center; margin-block-end: 0.75rem;">
          <h3 style="margin: 0; font-size: 1.05rem;">שורות טבלת הקלט / פלט</h3>
          <button type="button" id="btn-vb-add-iorow" class="btn btn-primary btn-sm">➕ הוסף שורה לטבלה</button>
        </div>
        ${rowsHtml}
      `;

      document.getElementById('btn-vb-add-iorow').addEventListener('click', () => {
        const nextIdx = builderState.ioRows.length + 1;
        builderState.ioRows.push({
          id: 'row_' + nextIdx,
          label: `שורה ${nextIdx}`,
          direction: 'input_to_output',
          answerMode: 'text',
          givenText: '',
          expectedText: '',
          optionsText: '',
          explanation: ''
        });
        renderVisualBuilder(qTypeSelect.value);
        syncVisualToRawJson();
      });

      visualContainer.querySelectorAll('.vb-io-del').forEach((btn) => {
        btn.addEventListener('click', () => {
          builderState.ioRows.splice(parseInt(btn.dataset.idx, 10), 1);
          renderVisualBuilder(qTypeSelect.value);
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-dir').forEach((sel) => {
        sel.addEventListener('change', () => {
          builderState.ioRows[parseInt(sel.dataset.idx, 10)].direction = sel.value;
          renderVisualBuilder(qTypeSelect.value);
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-mode').forEach((sel) => {
        sel.addEventListener('change', () => {
          builderState.ioRows[parseInt(sel.dataset.idx, 10)].answerMode = sel.value;
          renderVisualBuilder(qTypeSelect.value);
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-given').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.ioRows[parseInt(inp.dataset.idx, 10)].givenText = inp.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-expected').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.ioRows[parseInt(inp.dataset.idx, 10)].expectedText = inp.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-opts').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.ioRows[parseInt(inp.dataset.idx, 10)].optionsText = inp.value;
          syncVisualToRawJson();
        });
      });

      visualContainer.querySelectorAll('.vb-io-exp').forEach((inp) => {
        inp.addEventListener('input', () => {
          builderState.ioRows[parseInt(inp.dataset.idx, 10)].explanation = inp.value;
          syncVisualToRawJson();
        });
      });
    } else {
      visualContainer.innerHTML = `<div style="font-size: 0.9rem; color: var(--text-secondary);">ניתן לערוך את הגדרות השאלה בתיבת ה-JSON המתקדמת למטה.</div>`;
    }
  }

  document.getElementById('edit-q-code').addEventListener('input', syncVisualToRawJson);
  document.getElementById('edit-q-points').addEventListener('input', syncVisualToRawJson);

  function syncVisualToRawJson() {
    const qType = qTypeSelect.value;
    const totalPts = Number(document.getElementById('edit-q-points').value || 10);
    const codeText = document.getElementById('edit-q-code').value;

    let studentCfg = {};
    let gradingCfg = {};

    if (qType === 'input_pair_yes_no') {
      const parsedInputs = builderState.yesNoInputs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((pair) => {
          const [name, type] = pair.split(':').map((x) => x.trim());
          return { name: name || 'val', type: type === 'int' ? 'int' : 'str', label: name || 'val' };
        });

      studentCfg = {
        items: [
          {
            id: 'item_1',
            label: 'סעיף 1',
            points: totalPts,
            code: codeText,
            inputs: parsedInputs
          }
        ]
      };
      gradingCfg = {
        items: [
          {
            id: 'item_1',
            points: totalPts,
            code: codeText,
            inputTypes: parsedInputs.map((i) => i.type),
            sampleYes: builderState.yesNoSampleYes,
            sampleNo: builderState.yesNoSampleNo,
            explanation: builderState.yesNoExplanation
          }
        ]
      };
    } else if (qType === 'multiple_choice') {
      studentCfg = { options: builderState.mcOptions };
      gradingCfg = {
        correctOptionId: builderState.mcCorrectId,
        explanation: builderState.mcExplanation
      };
    } else if (qType === 'code_completion') {
      const lines = codeText.replace(/\r\n/g, '\n').split('\n');
      const numberedLines = lines.map((lineText, i) => ({ line: i + 1, code: lineText }));
      const perBlankPts = builderState.blanks.length > 0
        ? Math.round((totalPts / builderState.blanks.length) * 100) / 100
        : totalPts;

      studentCfg = {
        numberedLines,
        blanks: builderState.blanks.map((b, i) => ({
          id: b.id || `b${i + 1}`,
          number: i + 1,
          label: `השלמה ${i + 1}`,
          points: perBlankPts,
          options: b.optionsText
            ? b.optionsText.split('|').map((s) => s.trim()).filter(Boolean)
            : []
        }))
      };
      gradingCfg = {
        blanks: builderState.blanks.map((b, i) => ({
          id: b.id || `b${i + 1}`,
          number: i + 1,
          points: perBlankPts,
          acceptedAnswers: [b.answer],
          explanation: b.explanation
        }))
      };
    } else if (qType === 'bug_fix') {
      const lines = codeText.replace(/\r\n/g, '\n').split('\n');
      const numberedLines = lines.map((lineText, i) => ({ line: i + 1, code: lineText }));
      const chosenFix = builderState.bugFixOptions.find((o) => o.id === builderState.bugCorrectFixId);

      studentCfg = {
        subQuestions: [
          {
            id: 'sq_1',
            label: 'איתור ותיקון השגיאה בקוד',
            points: totalPts,
            numberedLines,
            fixOptions: builderState.bugFixOptions
          }
        ]
      };
      gradingCfg = {
        subQuestions: [
          {
            id: 'sq_1',
            points: totalPts,
            linePoints: Math.round(totalPts * 0.35 * 10) / 10,
            fixPoints: Math.round(totalPts * 0.65 * 10) / 10,
            originalLines: lines,
            validBuggyLines: [builderState.bugLineNumber],
            correctFixOptionId: builderState.bugCorrectFixId,
            acceptedFixes: chosenFix ? [chosenFix.code] : [],
            correctAnswerDisplay: `שורה שגויה: (${builderState.bugLineNumber}) | תיקון: ${chosenFix ? chosenFix.code : ''}`,
            explanation: builderState.bugExplanation
          }
        ]
      };
    } else if (qType === 'io_table' || qType === 'code_output') {
      const perRowPts = builderState.ioRows.length > 0
        ? Math.round((totalPts / builderState.ioRows.length) * 100) / 100
        : totalPts;

      studentCfg = {
        mode: 'io_table',
        items: builderState.ioRows.map((r, i) => ({
          id: r.id || `row_${i + 1}`,
          label: `שורה ${i + 1}`,
          points: perRowPts,
          direction: r.direction,
          answerMode: r.answerMode,
          code: r.direction === 'input_to_output' ? r.givenText : '',
          givenOutput: r.direction === 'output_to_input' ? r.givenText : '',
          options: r.answerMode === 'options' && r.optionsText
            ? r.optionsText.split('|').map((s) => s.trim()).filter(Boolean)
            : []
        }))
      };
      gradingCfg = {
        items: builderState.ioRows.map((r, i) => ({
          id: r.id || `row_${i + 1}`,
          points: perRowPts,
          direction: r.direction,
          answerMode: r.answerMode,
          givenOutput: r.direction === 'output_to_input' ? r.givenText : undefined,
          expectedOutput: r.direction === 'input_to_output' ? r.expectedText : undefined,
          expectedInput: r.direction === 'output_to_input' ? r.expectedText : undefined,
          explanation: r.explanation
        }))
      };
    } else {
      return;
    }

    document.getElementById('edit-q-student-config').value = JSON.stringify(studentCfg, null, 2);
    document.getElementById('edit-q-grading-config').value = JSON.stringify(gradingCfg, null, 2);
  }

  function openQuestionEditorModal(q = null) {
    document.getElementById('edit-q-id').value = q ? q.id : '';
    document.getElementById('edit-q-title').value = q ? q.title : 'שאלה חדשה';
    const qType = q ? (q.question_type === 'code_output' ? 'io_table' : q.question_type) : 'input_pair_yes_no';
    qTypeSelect.value = qType;
    document.getElementById('edit-q-section').value = q ? q.section_id : 'part_a';
    document.getElementById('edit-q-points').value = q ? q.points : 10;
    document.getElementById('edit-q-prompt').value = q ? q.prompt : '';
    document.getElementById('edit-q-code').value = q ? (q.code_snippet || '') : '';

    if (!q) {
      initDefaultBuilderStateForType(qType);
      renderVisualBuilder(qType);
      syncVisualToRawJson();
    } else {
      renderVisualBuilder(qType);
      document.getElementById('edit-q-student-config').value = JSON.stringify(q.student_config || {}, null, 2);
      document.getElementById('edit-q-grading-config').value = JSON.stringify(q.grading_config || {}, null, 2);
    }

    dialogEditQuestion.showModal();
  }

  document.getElementById('btn-add-question').addEventListener('click', () => {
    openQuestionEditorModal(null);
  });

  document.getElementById('form-edit-question').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedExamId) return;

    let studentCfg = {};
    let gradingCfg = {};
    try {
      studentCfg = JSON.parse(document.getElementById('edit-q-student-config').value || '{}');
      gradingCfg = JSON.parse(document.getElementById('edit-q-grading-config').value || '{}');
    } catch (err) {
      alert('שגיאת JSON: ' + err.message);
      return;
    }

    const qId = document.getElementById('edit-q-id').value;
    const payload = {
      title: document.getElementById('edit-q-title').value.trim(),
      question_type: qTypeSelect.value,
      section_id: document.getElementById('edit-q-section').value.trim(),
      points: Number(document.getElementById('edit-q-points').value || 10),
      prompt: document.getElementById('edit-q-prompt').value,
      code_snippet: document.getElementById('edit-q-code').value,
      student_config: studentCfg,
      grading_config: gradingCfg
    };

    if (qId) {
      await adminFetch(`/api/admin/questions/${qId}`, { method: 'PUT', body: payload });
    } else {
      await adminFetch(`/api/admin/exams/${selectedExamId}/questions`, { method: 'POST', body: payload });
    }

    dialogEditQuestion.close();
    await openExamPage(selectedExamId);
  });

  document.getElementById('btn-export-current-exam').addEventListener('click', () => {
    if (!selectedExamId) return;
    window.open(`/api/admin/exams/${selectedExamId}/export?adminPassword=${encodeURIComponent(adminPassword)}`, '_blank');
  });

  document.getElementById('btn-create-new-exam').addEventListener('click', async () => {
    const title = prompt('הזינו שם למבחן החדש במאגר:', 'מבחן חדש בפייתון – 40 דקות');
    if (!title) return;
    const res = await adminFetch('/api/admin/exams', {
      method: 'POST',
      body: { title, duration_minutes: 40 }
    });
    const data = await res.json();
    if (res.ok && data.examId) {
      await openExamPage(data.examId);
    }
  });

  document.getElementById('btn-open-import-json').addEventListener('click', () => {
    document.getElementById('textarea-import-json').value = '';
    dialogImportJson.showModal();
  });

  document.getElementById('input-import-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById('textarea-import-json').value = String(reader.result || '');
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-confirm-import-json').addEventListener('click', async () => {
    const raw = document.getElementById('textarea-import-json').value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const res = await adminFetch('/api/admin/exams/import', {
        method: 'POST',
        body: parsed
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'שגיאה בייבוא.');
        return;
      }
      dialogImportJson.close();
      await openExamPage(data.examId);
    } catch (err) {
      alert('JSON לא תקין: ' + err.message);
    }
  });

  btnOpenPyTester.addEventListener('click', () => {
    dialogPythonTester.showModal();
  });

  if (btnOpenSmtpSettings && dialogSmtpSettings) {
    let hasExistingSmtpPass = false;

    btnOpenSmtpSettings.addEventListener('click', async () => {
      const statusEl = document.getElementById('smtp-save-status');
      const hintEl = document.getElementById('smtp-pass-hint');
      statusEl.classList.add('hidden');
      document.getElementById('input-smtp-pass').value = '';

      try {
        const res = await adminFetch('/api/admin/smtp-settings');
        const data = await res.json();
        document.getElementById('input-smtp-user').value = data.smtp_user || '';
        hasExistingSmtpPass = Boolean(data.has_password);
        hintEl.textContent = hasExistingSmtpPass
          ? '✓ סיסמת אפליקציה כבר שמורה במערכת. השאירו ריק כדי לשמור על הקיימת, או הזינו חדשה לעדכון.'
          : 'הזינו את סיסמת האפליקציה בת 16 התווים מחשבון הגוגל שלכם.';
      } catch (_) {}

      dialogSmtpSettings.showModal();
    });

    document.getElementById('form-smtp-settings').addEventListener('submit', async (e) => {
      e.preventDefault();
      const smtpUser = document.getElementById('input-smtp-user').value.trim();
      const smtpPass = document.getElementById('input-smtp-pass').value.trim();
      const statusEl = document.getElementById('smtp-save-status');

      if (!smtpPass && !hasExistingSmtpPass) {
        statusEl.className = 'alert alert-danger';
        statusEl.textContent = 'יש להזין את סיסמת האפליקציה בת 16 התווים.';
        statusEl.classList.remove('hidden');
        return;
      }

      try {
        const res = await adminFetch('/api/admin/smtp-settings', {
          method: 'POST',
          body: {
            smtp_user: smtpUser,
            smtp_pass: smtpPass,
            keep_existing_password: hasExistingSmtpPass && !smtpPass
          }
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          hasExistingSmtpPass = true;
          statusEl.className = 'alert alert-success';
          statusEl.textContent = '✅ ' + data.message;
          statusEl.classList.remove('hidden');
        } else {
          statusEl.className = 'alert alert-danger';
          statusEl.textContent = data.error || 'שגיאה בשמירת הגדרות המייל.';
          statusEl.classList.remove('hidden');
        }
      } catch (_) {
        statusEl.className = 'alert alert-danger';
        statusEl.textContent = 'שגיאת תקשורת בשמירת ההגדרות.';
        statusEl.classList.remove('hidden');
      }
    });
  }

  document.getElementById('btn-run-py-test').addEventListener('click', async () => {
    const code = document.getElementById('py-test-code').value;
    const stdin = document.getElementById('py-test-stdin').value;
    const outBox = document.getElementById('py-test-output');
    outBox.innerHTML = 'מריץ בשרת...';

    const res = await adminFetch('/api/admin/test-python', {
      method: 'POST',
      body: { code, stdin }
    });
    const data = await res.json();
    outBox.innerHTML = `
      <div class="alert ${data.ok ? 'alert-success' : 'alert-danger'}">
        <div><strong>סטטוס:</strong> ${data.ok ? 'הצלחה (Exit Code 0)' : 'שגיאה'}</div>
        <div><strong>פלט (stdout):</strong> <code>${escapeHtml(data.stdout)}</code></div>
        ${data.stderr ? `<div><strong>שגיאה (stderr):</strong> <code>${escapeHtml(data.stderr)}</code></div>` : ''}
      </div>
    `;
  });

  if (adminPassword) {
    enterDashboard().catch(() => logoutAdmin());
  }
})();
