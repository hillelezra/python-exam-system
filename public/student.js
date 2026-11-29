(() => {
  const STORAGE_KEY = 'py_exam_active_attempt_v3';

  let state = {
    examId: null,
    examVersion: 1,
    attemptId: null,
    attemptToken: null,
    status: null,
    studentName: '',
    studentIdNumber: '',
    remainingSeconds: 0,
    extensionRequested: false,
    extensionGrantedMinutes: 0,
    forceNewAttempt: false,
    exam: null,
    questions: [],
    answers: {},
    proctoringEnabled: false,
    submitting: false,
    timerInterval: null,
    autoSaveInterval: null,
    reopenPollInterval: null
  };

  const VERSION_LABELS = {
    1: "גרסה א'",
    2: "גרסה ב'",
    3: "גרסה ג'",
    4: "גרסה ד'"
  };

  // Concise Hebrew explanations for Python string & list commands
  const PYTHON_COMMAND_TOOLTIPS = {
    len: 'len(x) – מחזירה את מספר האיברים ברשימה או מספר התווים במחרוזת.',
    append: 'list.append(x) – מוסיפה את האיבר x לסוף הרשימה.',
    insert: 'list.insert(i, x) – מוסיפה את האיבר x למיקום (אינדקס) i ברשימה.',
    pop: 'list.pop(i) – מסירה ומחזירה את האיבר במיקום i (או את האחרון אם לא צוין מיקום).',
    remove: 'list.remove(x) – מסירה מהרשימה את המופע הראשון של הערך x.',
    sum: 'sum(list) – מחשבת ומחזירה את סכום כל המספרים ברשימה.',
    max: 'max(list) – מחזירה את הערך הגדול ביותר ברשימה.',
    min: 'min(list) – מחזירה את הערך הקטן ביותר ברשימה.',
    range: 'range(start, stop, step) – מייצרת סדרת מספרים מ-start עד stop-1 בקפיצות של step.',
    split: 'str.split() – מפרקת מחרוזת לרשימת מילים (לפי רווחים או תו מפריד).',
    join: 'sep.join(list) – מחברת רשימת מחרוזות למחרוזת אחת עם המפריד sep ביניהן.',
    strip: 'str.strip() – מסירה רווחים מיותרים מתחילת המחרוזת ומסופה.',
    lower: 'str.lower() – מחזירה את המחרוזת כשהאותיות באנגלית מומרות לאותיות קטנות.',
    upper: 'str.upper() – מחזירה את המחרוזת כשהאותיות באנגלית מומרות לאותיות גדולות.',
    count: 'count(x) – סופרת ומחזירה כמה פעמים x מופיע במחרוזת או ברשימה.',
    isdigit: 'str.isdigit() – בודקת אם כל התווים במחרוזת הם ספרות (מחזירה True או False).',
    isalpha: 'str.isalpha() – בודקת אם כל התווים במחרוזת הם אותיות (מחזירה True או False).',
    find: 'str.find(sub) – מחזירה את האינדקס הראשון של תת-המחרוזת sub (או -1 אם לא נמצאה).',
    index: 'index(x) – מחזירה את האינדקס הראשון שבו מופיע הערך x.',
    replace: 'str.replace(old, new) – מחליפה את כל המופעים של old ב-new בתוך המחרוזת.',
    reverse: 'list.reverse() – הופכת את סדר האיברים ברשימה.',
    sort: 'list.sort() – ממיינת את איברי הרשימה בסדר עולה.',
    copy: 'list.copy() – יוצרת ומחזירה עותק חדש של הרשימה.',
    extend: 'list.extend(other) – מוסיפה את כל איברי הרשימה other לסוף הרשימה.'
  };

  const PYTHON_CMD_REGEX = new RegExp(
    `\\b(${Object.keys(PYTHON_COMMAND_TOOLTIPS).join('|')})(?=\\s*\\()`,
    'g'
  );

  const viewLogin = document.getElementById('view-login');
  const viewExam = document.getElementById('view-exam');
  const viewDisqualified = document.getElementById('view-disqualified');
  const viewSubmitted = document.getElementById('view-submitted');

  const examActiveHud = document.getElementById('exam-active-hud');
  const headerExamBadge = document.getElementById('header-exam-badge');
  const headerTeacherLink = document.getElementById('header-teacher-link');
  const hudStudentName = document.getElementById('hud-student-name');
  const hudSaveIndicator = document.getElementById('hud-save-indicator');
  const hudTimer = document.getElementById('hud-timer');
  const btnRequestExtension = document.getElementById('btn-request-extension');
  const hudExtensionBadge = document.getElementById('hud-extension-badge');

  const loginExamTitle = document.getElementById('login-exam-title');
  const cleanExamSubtitle = document.getElementById('clean-exam-subtitle');
  const examSelectorGroup = document.getElementById('exam-selector-group');
  const selectPublicExam = document.getElementById('select-public-exam');
  const inputStudentName = document.getElementById('input-student-name');
  const inputStudentId = document.getElementById('input-student-id');
  const inputStudentEmail = document.getElementById('input-student-email');
  const loginErrorBox = document.getElementById('login-error-box');
  const questionsContainer = document.getElementById('exam-questions-container');
  const dialogConfirmSubmit = document.getElementById('dialog-confirm-submit');

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showOnlyView(viewName) {
    viewLogin.classList.toggle('hidden', viewName !== 'login');
    viewExam.classList.toggle('hidden', viewName !== 'exam');
    viewDisqualified.classList.toggle('hidden', viewName !== 'disqualified');
    viewSubmitted.classList.toggle('hidden', viewName !== 'submitted');

    if (viewName === 'exam') {
      examActiveHud.classList.remove('hidden');
      headerTeacherLink.classList.add('hidden');
    } else {
      examActiveHud.classList.add('hidden');
      headerTeacherLink.classList.remove('hidden');
    }
  }

  function saveAttemptCredentials(attemptId, attemptToken, examId) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ attemptId, attemptToken, examId }));
    } catch (_) {}
  }

  function clearSavedAttemptCredentials() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function getSavedAttemptCredentials() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function enterFullscreenSafely() {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (_) {}
  }

  async function exitFullscreenSafely() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (_) {}
  }

  function showLoginError(msg) {
    loginErrorBox.textContent = msg;
    loginErrorBox.classList.remove('hidden');
  }

  async function loadTargetExamForEntry(urlExamId) {
    try {
      if (urlExamId) {
        const res = await fetch(`/api/public/exams/${encodeURIComponent(urlExamId)}`);
        if (res.ok) {
          const data = await res.json();
          state.examId = data.exam.id;
          loginExamTitle.textContent = data.exam.title;
          cleanExamSubtitle.textContent = `משך המבחן: ${data.exam.duration_minutes} דקות • הזינו שם ותעודת זהות להתחלה`;
          headerExamBadge.textContent = data.exam.title;
          headerExamBadge.classList.remove('hidden');
          examSelectorGroup.classList.add('hidden');
          return;
        }
      }

      // If no ?exam=ID in URL, load available exams from repository
      const res = await fetch('/api/public/exams');
      if (!res.ok) return;
      const data = await res.json();
      const exams = (data.exams || []).filter((e) => e.is_open);
      if (exams.length === 0) {
        showLoginError('אין כרגע מבחנים פתוחים במאגר.');
        return;
      }

      const defaultExam = exams[exams.length - 1];
      state.examId = defaultExam.id;
      loginExamTitle.textContent = defaultExam.title;
      cleanExamSubtitle.textContent = `משך המבחן: ${defaultExam.duration_minutes} דקות • הזינו שם ותעודת זהות להתחלה`;
      headerExamBadge.textContent = defaultExam.title;
      headerExamBadge.classList.remove('hidden');

      if (exams.length > 1) {
        selectPublicExam.innerHTML = exams
          .map((e) => `<option value="${e.id}" ${e.id === defaultExam.id ? 'selected' : ''}>${escapeHtml(e.title)} (${e.duration_minutes} דקות)</option>`)
          .join('');
        examSelectorGroup.classList.remove('hidden');
        selectPublicExam.addEventListener('change', () => {
          const chosen = exams.find((x) => String(x.id) === String(selectPublicExam.value));
          if (chosen) {
            state.examId = chosen.id;
            loginExamTitle.textContent = chosen.title;
            cleanExamSubtitle.textContent = `משך המבחן: ${chosen.duration_minutes} דקות • הזינו שם ותעודת זהות להתחלה`;
            headerExamBadge.textContent = chosen.title;
          }
        });
      }
    } catch (_) {}
  }

  // =========================================================
  // RENDER EXAM QUESTIONS
  // =========================================================
  function decoratePythonCommands(escapedCodeHtml) {
    if (!escapedCodeHtml) return '';
    return escapedCodeHtml.replace(PYTHON_CMD_REGEX, (match) => {
      const tip = PYTHON_COMMAND_TOOLTIPS[match];
      if (!tip) return match;
      return `<span class="py-cmd-tooltip" data-cmd="${escapeHtml(match)}" data-tip="${escapeHtml(tip)}" tabindex="0">${match}</span>`;
    });
  }

  function renderCodeBlock(code, caption = 'Python') {
    if (!code) return '';
    return `
      <div class="code-block-wrapper" dir="ltr" lang="en">
        <div class="code-block-header">
          <span>${escapeHtml(caption)}</span>
          <span>Python 3 • עמדו עם העכבר על פקודה להסבר</span>
        </div>
        <pre class="code-pre" role="region" aria-label="${escapeHtml(caption)}" tabindex="0"><code>${decoratePythonCommands(escapeHtml(code))}</code></pre>
      </div>
    `;
  }

  function renderNumberedLinesBlock(numberedLines, caption = 'Python – שורות ממוספרות') {
    if (!Array.isArray(numberedLines) || numberedLines.length === 0) return '';
    const linesHtml = numberedLines
      .map((item) => {
        let codeHtml = decoratePythonCommands(escapeHtml(item.code));
        codeHtml = codeHtml.replace(/\[השלמה\s*(\d+)\]/g, '<span class="blank-pill">[השלמה $1]</span>');
        return `
          <li class="numbered-code-line">
            <span class="line-num-badge">(${Number(item.line)})</span>
            <span class="line-code-text">${codeHtml}</span>
          </li>
        `;
      })
      .join('');

    return `
      <div class="code-block-wrapper" dir="ltr" lang="en">
        <div class="code-block-header">
          <span>${escapeHtml(caption)}</span>
          <span>שורות ממוספרות • עמדו עם העכבר על פקודה להסבר</span>
        </div>
        <ol class="numbered-code-list" tabindex="0" role="region" aria-label="${escapeHtml(caption)}">
          ${linesHtml}
        </ol>
      </div>
    `;
  }

  function renderExamWorkspace() {
    document.getElementById('exam-main-title').textContent = state.exam.title;
    document.getElementById('exam-main-desc').textContent = state.exam.description || '';
    hudStudentName.textContent = `👤 ${state.studentName}`;
    syncExtensionUiState();

    const sections = state.exam.sections || [];
    const questionsBySection = {};
    for (const q of state.questions) {
      const secId = q.section_id || 'default';
      if (!questionsBySection[secId]) questionsBySection[secId] = [];
      questionsBySection[secId].push(q);
    }

    let html = '';
    for (const sec of sections) {
      const secQuestions = questionsBySection[sec.id] || [];
      if (secQuestions.length === 0) continue;

      html += `
        <div class="exam-section-header">
          <div>
            <h2>${escapeHtml(sec.title)}</h2>
            ${sec.description ? `<div style="font-size: 0.88rem; opacity: 0.92; margin-block-start: 0.15rem;">${escapeHtml(sec.description)}</div>` : ''}
          </div>
          <span class="exam-section-badge">${escapeHtml(sec.subtitle || sec.maxPoints + ' נקודות')}</span>
        </div>
      `;

      for (const q of secQuestions) {
        html += renderSingleQuestionCard(q);
      }
    }

    const definedIds = new Set(sections.map((s) => s.id));
    for (const [secId, secQuestions] of Object.entries(questionsBySection)) {
      if (definedIds.has(secId)) continue;
      for (const q of secQuestions) {
        html += renderSingleQuestionCard(q);
      }
    }

    questionsContainer.innerHTML = html;
    bindAnswerInputs();
  }

  function renderSingleQuestionCard(q) {
    const cfg = q.student_config || {};
    const qAns = state.answers[q.id] || {};
    let bodyHtml = '';

    // 1. input_pair_yes_no
    if (q.question_type === 'input_pair_yes_no') {
      const items = cfg.items || [];
      const rowsHtml = items
        .map((item) => {
          const itemAns = (qAns.items && qAns.items[item.id]) || { yes: [], no: [] };
          const inputs = item.inputs || [{ name: 'val', label: 'קלט', type: 'str' }];

          const renderBranchInputs = (branch) =>
            inputs
              .map((inp, idx) => {
                const val = (itemAns[branch] && itemAns[branch][idx]) !== undefined ? itemAns[branch][idx] : '';
                return `
                  <div style="margin-block-end: 0.4rem;">
                    <label class="form-label" style="font-size: 0.8rem; margin-block-end: 0.15rem;">
                      <code>${escapeHtml(inp.name)}</code> (${inp.type === 'int' ? 'מספר שלם' : 'מחרוזת'}):
                    </label>
                    <input
                      type="text"
                      class="form-control input-ltr ans-input-yesno"
                      data-qid="${q.id}"
                      data-itemid="${escapeHtml(item.id)}"
                      data-branch="${branch}"
                      data-idx="${idx}"
                      placeholder="${escapeHtml(inp.placeholder || inp.name)}"
                      value="${escapeHtml(val)}"
                    >
                  </div>
                `;
              })
              .join('');

          return `
            <tr>
              <td style="font-weight: 700; white-space: nowrap;">
                ${escapeHtml(item.label)}
                <div style="font-size: 0.78rem; color: var(--text-muted); font-weight: 400;">(${item.points} נק')</div>
              </td>
              <td style="min-inline-size: 300px;">${renderCodeBlock(item.code, item.label)}</td>
              <td style="min-inline-size: 180px; background: #f0fdf4;">${renderBranchInputs('yes')}</td>
              <td style="min-inline-size: 180px; background: #fef2f2;">${renderBranchInputs('no')}</td>
            </tr>
          `;
        })
        .join('');

      bodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>סעיף</th>
                <th>קטע קוד בפייתון</th>
                <th>קלט שידפיס <code>"Yes"</code></th>
                <th>קלט שידפיס <code>"No"</code></th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }

    // 2. code_output & io_table
    else if (q.question_type === 'code_output' || q.question_type === 'io_table') {
      const items = cfg.items || [];
      const setupHtml = q.code_snippet ? renderCodeBlock(q.code_snippet, 'קוד השאלה / נתונים התחלתיים') : '';

      const rowsHtml = items
        .map((item) => {
          const val = (qAns.items && qAns.items[item.id]) !== undefined ? qAns.items[item.id] : '';
          const direction = item.direction || 'input_to_output';
          const answerMode = item.answerMode || 'text';
          const options = item.options || [];

          const renderControl = () => {
            if (answerMode === 'options' && options.length > 0) {
              const letters = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
              const radiosHtml = options
                .map((opt, idx) => {
                  const optVal = typeof opt === 'object' ? opt.value || opt.text : opt;
                  const checked = String(val) === String(optVal) ? 'checked' : '';
                  const letter = letters[idx] ? `${letters[idx]}.` : '';
                  return `
                    <label style="display: flex; align-items: safe center; gap: 0.5rem; padding: 0.45rem 0.65rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.35rem; cursor: pointer; background: #fff;">
                      <input
                        type="radio"
                        name="io-opt-${q.id}-${item.id}"
                        class="ans-code-output-radio"
                        data-qid="${q.id}"
                        data-itemid="${escapeHtml(item.id)}"
                        value="${escapeHtml(optVal)}"
                        ${checked}
                      >
                      <span style="font-weight: 700; color: var(--primary);">${letter}</span>
                      <code dir="ltr" style="font-family: var(--font-mono); font-size: 0.9rem;">${escapeHtml(optVal)}</code>
                    </label>
                  `;
                })
                .join('');
              return `<div>${radiosHtml}</div>`;
            }
            return `
              <input
                type="text"
                class="form-control input-ltr ans-code-output"
                data-qid="${q.id}"
                data-itemid="${escapeHtml(item.id)}"
                placeholder="${direction === 'output_to_input' ? 'הזינו את הקלט המתאים...' : 'הזינו את הפלט המדויק...'}"
                value="${escapeHtml(val)}"
              >
            `;
          };

          if (direction === 'output_to_input') {
            return `
              <tr>
                <td style="font-weight: 700; white-space: nowrap;">
                  ${escapeHtml(item.label)}
                  <div style="font-size: 0.78rem; color: var(--text-muted); font-weight: 400;">(${item.points} נק')</div>
                </td>
                <td style="min-inline-size: 240px;">
                  <label class="form-label" style="font-size: 0.8rem; color: var(--primary);">השלימו את הקלט (Input):</label>
                  ${renderControl()}
                </td>
                <td style="min-inline-size: 240px;">
                  <div style="font-size: 0.8rem; color: var(--text-secondary); margin-block-end: 0.25rem;">פלט נתון (Output):</div>
                  <code dir="ltr" style="display: inline-block; background: var(--bg-subtle); padding: 0.45rem 0.75rem; border-radius: 4px; font-weight: 700;">${escapeHtml(item.givenOutput || item.code || '')}</code>
                </td>
              </tr>
            `;
          }

          return `
            <tr>
              <td style="font-weight: 700; white-space: nowrap;">
                ${escapeHtml(item.label)}
                <div style="font-size: 0.78rem; color: var(--text-muted); font-weight: 400;">(${item.points} נק')</div>
              </td>
              <td style="min-inline-size: 300px;">
                ${renderCodeBlock(item.code || item.givenInput || '', item.label)}
              </td>
              <td style="min-inline-size: 240px;">
                <label class="form-label" style="font-size: 0.8rem;">השלימו את הפלט (Output):</label>
                ${renderControl()}
              </td>
            </tr>
          `;
        })
        .join('');

      bodyHtml = `
        ${setupHtml}
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>סעיף</th>
                <th>קלט / פקודות הקוד</th>
                <th>פלט התוכנית (Output)</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }

    // 3. code_trace_and_explain
    else if (q.question_type === 'code_trace_and_explain') {
      const numberedHtml = renderNumberedLinesBlock(cfg.numberedLines || []);
      const checkpoints = cfg.checkpoints || [];
      const letters = ['א', 'ב', 'ג', 'ד'];
      const cpRows = checkpoints
        .map((cp) => {
          const val = (qAns.checkpoints && qAns.checkpoints[cp.id]) !== undefined ? qAns.checkpoints[cp.id] : '';
          if (Array.isArray(cp.options) && cp.options.length > 0) {
            const radiosHtml = cp.options
              .map((optVal, idx) => {
                const checked = String(val) === String(optVal) ? 'checked' : '';
                return `
                  <label style="display: flex; align-items: safe center; gap: 0.5rem; padding: 0.45rem 0.65rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.35rem; cursor: pointer; background: #fff;">
                    <input
                      type="radio"
                      name="cp-opt-${q.id}-${cp.id}"
                      class="ans-trace-cp-radio"
                      data-qid="${q.id}"
                      data-cpid="${escapeHtml(cp.id)}"
                      value="${escapeHtml(optVal)}"
                      ${checked}
                    >
                    <span style="font-weight: 700; color: var(--primary);">${letters[idx] || ''}.</span>
                    <code dir="ltr" style="font-family: var(--font-mono); font-size: 0.9rem;">${escapeHtml(optVal)}</code>
                  </label>
                `;
              })
              .join('');
            return `
              <div class="form-group" style="background: var(--bg-subtle); padding: 0.85rem; border-radius: var(--radius-sm);">
                <label class="form-label">
                  ${escapeHtml(cp.label)} <span style="color: var(--text-muted); font-weight: 400;">(${cp.points} נק')</span>
                </label>
                ${radiosHtml}
              </div>
            `;
          }
          return `
            <div class="form-group" style="background: var(--bg-subtle); padding: 0.85rem; border-radius: var(--radius-sm);">
              <label class="form-label">
                ${escapeHtml(cp.label)} <span style="color: var(--text-muted); font-weight: 400;">(${cp.points} נק')</span>
              </label>
              <input
                type="text"
                class="form-control input-ltr ans-trace-cp"
                data-qid="${q.id}"
                data-cpid="${escapeHtml(cp.id)}"
                placeholder="הפלט בשורה (${cp.line})..."
                value="${escapeHtml(val)}"
              >
            </div>
          `;
        })
        .join('');

      const explainOptions = cfg.explainOptions || [];
      let explainSectionHtml = '';

      if (explainOptions.length > 0) {
        const selectedOpt = qAns.explainOptionId || '';
        const optsHtml = explainOptions
          .map((opt) => {
            const checked = selectedOpt === opt.id ? 'checked' : '';
            return `
              <label style="display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.65rem 0.85rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.45rem; cursor: pointer; background: #fff;">
                <input
                  type="radio"
                  name="trace-exp-opt-${q.id}"
                  class="ans-trace-explain-opt"
                  data-qid="${q.id}"
                  value="${escapeHtml(opt.id)}"
                  ${checked}
                  style="margin-block-start: 0.25rem;"
                >
                <span>${escapeHtml(opt.text)}</span>
              </label>
            `;
          })
          .join('');

        explainSectionHtml = `
          <div style="margin-block-start: 1.25rem; padding-block-start: 1rem; border-block-start: 1px solid var(--border-subtle);">
            <div class="form-label" style="margin-block-end: 0.5rem;">${escapeHtml(cfg.explainPrompt || "סעיף ב':")}</div>
            ${optsHtml}
          </div>
        `;
      } else {
        const explainVal = qAns.explanation !== undefined ? qAns.explanation : '';
        explainSectionHtml = `
          <div style="margin-block-start: 1.25rem; padding-block-start: 1rem; border-block-start: 1px solid var(--border-subtle);">
            <label class="form-label" for="explain-${q.id}">${escapeHtml(cfg.explainPrompt || "סעיף ב':")}</label>
            <textarea
              id="explain-${q.id}"
              class="form-control ans-trace-explain"
              data-qid="${q.id}"
              rows="3"
            >${escapeHtml(explainVal)}</textarea>
          </div>
        `;
      }

      bodyHtml = `
        ${numberedHtml}
        <div style="margin-block-start: 1rem;">
          <p style="font-weight: 700; margin-block-end: 0.65rem;">
            ${escapeHtml(cfg.tracePrompt || "סעיף א':")}
            ${cfg.traceInputDisplay ? `<code dir="ltr" style="background: #e2e8f0; padding: 0.15rem 0.45rem; border-radius: 4px;">${escapeHtml(cfg.traceInputDisplay)}</code>` : ''}
          </p>
          <div class="grid-2">${cpRows}</div>
        </div>
        ${explainSectionHtml}
      `;
    }

    // 4. bug_fix
    else if (q.question_type === 'bug_fix') {
      const subQuestions = cfg.subQuestions || [];
      bodyHtml = subQuestions
        .map((sq) => {
          const sqAns = (qAns.subQuestions && qAns.subQuestions[sq.id]) || {};
          const lines = sq.numberedLines || [];
          const fixOptions = sq.fixOptions || [];

          const lineSelectOptions = lines
            .map((l) => {
              const selected = String(sqAns.lineNumber) === String(l.line) ? 'selected' : '';
              return `<option value="${l.line}" ${selected}>שורה (${l.line}): ${escapeHtml(l.code.trim())}</option>`;
            })
            .join('');

          let fixControlHtml = '';
          if (fixOptions.length > 0) {
            const optsHtml = fixOptions
              .map((opt) => {
                const checked = sqAns.selectedFixOptionId === opt.id ? 'checked' : '';
                return `
                  <label style="display: flex; align-items: safe center; gap: 0.6rem; padding: 0.6rem 0.85rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.45rem; cursor: pointer; background: #fff;">
                    <input
                      type="radio"
                      name="bugfix-opt-${q.id}-${sq.id}"
                      class="ans-bugfix-opt"
                      data-qid="${q.id}"
                      data-sqid="${escapeHtml(sq.id)}"
                      value="${escapeHtml(opt.id)}"
                      ${checked}
                    >
                    <code dir="ltr" style="font-family: var(--font-mono); font-size: 0.9rem;">${escapeHtml(opt.code || opt.text)}</code>
                  </label>
                `;
              })
              .join('');

            fixControlHtml = `
              <div class="form-group" style="margin-block-top: 0.75rem; margin-block-end: 0;">
                <label class="form-label">2. בחרו את האפשרות הנכונה לתיקון השגיאה:</label>
                ${optsHtml}
              </div>
            `;
          } else {
            fixControlHtml = `
              <div class="form-group" style="margin-block-top: 0.75rem; margin-block-end: 0;">
                <label class="form-label">2. הקלידו את השורה המתוקנת:</label>
                <input
                  type="text"
                  class="form-control input-ltr ans-bugfix"
                  data-qid="${q.id}"
                  data-sqid="${escapeHtml(sq.id)}"
                  data-field="fixedCode"
                  placeholder="כתבו את השורה המתוקנת..."
                  value="${escapeHtml(sqAns.fixedCode || '')}"
                >
              </div>
            `;
          }

          return `
            <div style="background: var(--bg-subtle); padding: 1.1rem; border-radius: var(--radius-md); margin-block-end: 1rem;">
              <h3 style="margin-block: 0 0.35rem; font-size: 1.05rem;">${escapeHtml(sq.label)}</h3>
              <p style="margin-block: 0 0.65rem; font-size: 0.92rem; color: var(--text-secondary);">${escapeHtml(sq.description || '')}</p>
              ${renderNumberedLinesBlock(lines, sq.label)}
              <div class="form-group" style="margin-block-start: 0.75rem;">
                <label class="form-label">1. באיזו שורה נמצאת השגיאה הלוגית?</label>
                <select
                  class="form-control ans-bugfix"
                  data-qid="${q.id}"
                  data-sqid="${escapeHtml(sq.id)}"
                  data-field="lineNumber"
                >
                  <option value="">-- בחרו את מספר השורה השגויה --</option>
                  ${lineSelectOptions}
                </select>
              </div>
              ${fixControlHtml}
            </div>
          `;
        })
        .join('');
    }

    // 5. code_completion (השלמה בתוך תיבה משובצת ישירות על שורת הקוד עצמה עם תפריט 4 אפשרויות!)
    else if (q.question_type === 'code_completion') {
      const blanks = cfg.blanks || [];
      const blanksAns = qAns.blanks || {};
      const blankByNumber = {};
      for (const b of blanks) {
        blankByNumber[Number(b.number)] = b;
      }

      const renderInlineBlankControl = (num) => {
        const b = blankByNumber[Number(num)] || { id: 'b' + num, number: num, options: [] };
        const val = blanksAns[b.id] !== undefined ? String(blanksAns[b.id]) : '';
        if (Array.isArray(b.options) && b.options.length > 0) {
          const optsHtml = b.options
            .map((opt) => {
              const optStr = String(opt);
              const selected = val === optStr ? 'selected' : '';
              return `<option value="${escapeHtml(optStr)}" ${selected}>${escapeHtml(optStr)}</option>`;
            })
            .join('');
          return `<select class="inline-code-select ans-blank" data-qid="${q.id}" data-blankid="${escapeHtml(b.id)}" aria-label="השלמה ${Number(num)}"><option value="">[השלמה ${Number(num)} ▾]</option>${optsHtml}</select>`;
        }
        return `<input type="text" class="inline-code-input ans-blank" data-qid="${q.id}" data-blankid="${escapeHtml(b.id)}" placeholder="השלמה ${Number(num)}" value="${escapeHtml(val)}">`;
      };

      const numberedLines = cfg.numberedLines || [];
      const linesHtml = numberedLines
        .map((item) => {
          const rawCode = String(item.code || '');
          const parts = rawCode.split(/(\[השלמה\s*\d+\])/g);
          const withInlineControls = parts
            .map((part) => {
              const m = part.match(/^\[השלמה\s*(\d+)\]$/);
              if (m) {
                return renderInlineBlankControl(parseInt(m[1], 10));
              }
              return decoratePythonCommands(escapeHtml(part));
            })
            .join('');
          return `
            <li class="numbered-code-line" style="padding-block: 0.22rem;">
              <span class="line-num-badge">(${Number(item.line)})</span>
              <span class="line-code-text">${withInlineControls}</span>
            </li>
          `;
        })
        .join('');

      bodyHtml = `
        <div class="alert alert-info" style="font-size: 0.88rem; padding: 0.55rem 0.85rem; margin-block-end: 0.65rem;">
          💡 <strong>הנחיה:</strong> לחצו ישירות על כל תיבת <strong>[השלמה ▾]</strong> בתוך הקוד למטה ובחרו את ההשלמה הנכונה מתוך 4 האפשרויות שבתפריט.
        </div>
        <div class="code-block-wrapper" dir="ltr" lang="en">
          <div class="code-block-header">
            <span>Python 3 – השלימו ישירות בתוך תיבות הקוד</span>
            <span>Interactive Code</span>
          </div>
          <ol class="numbered-code-list" tabindex="0" role="region" aria-label="השלמת קוד">
            ${linesHtml}
          </ol>
        </div>
      `;
    }

    // 6. multiple_choice & boolean (תומך בשאלה בודדת או מספר סעיפים עם קוד + 4 אפשרויות)
    else if (q.question_type === 'multiple_choice') {
      const letters = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
      if (Array.isArray(cfg.items) && cfg.items.length > 0) {
        const itemsAns = qAns.items || {};
        bodyHtml = cfg.items
          .map((item) => {
            const selectedId = itemsAns[item.id] || '';
            const optsHtml = (item.options || [])
              .map((opt, idx) => {
                const checked = selectedId === opt.id ? 'checked' : '';
                const letter = letters[idx] ? `${letters[idx]}.` : '';
                return `
                  <label style="display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.65rem 0.9rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.45rem; cursor: pointer; background: #fff;">
                    <input
                      type="radio"
                      name="mc-sub-${q.id}-${item.id}"
                      class="ans-mc-sub"
                      data-qid="${q.id}"
                      data-itemid="${escapeHtml(item.id)}"
                      value="${escapeHtml(opt.id)}"
                      ${checked}
                      style="margin-block-start: 0.3rem;"
                    >
                    <div style="flex: 1; min-inline-size: 0;">
                      <div><strong>${letter}</strong> ${escapeHtml(opt.text)}</div>
                    </div>
                  </label>
                `;
              })
              .join('');

            return `
              <div style="background: var(--bg-subtle); padding: 1.1rem; border-radius: var(--radius-md); margin-block-end: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: safe center; margin-block-end: 0.4rem;">
                  <h4 style="margin: 0; font-size: 1.02rem;">${escapeHtml(item.label)}</h4>
                  <span style="font-size: 0.82rem; color: var(--text-muted);">(${item.points} נק')</span>
                </div>
                ${item.description ? `<p style="margin-block: 0 0.5rem; font-size: 0.92rem; color: var(--text-secondary);">${escapeHtml(item.description)}</p>` : ''}
                ${item.code ? renderCodeBlock(item.code, item.label) : ''}
                <div style="font-weight: 700; margin-block: 0.65rem 0.45rem;">${escapeHtml(item.questionText || 'בחרו את התשובה הנכונה:')}</div>
                <div>${optsHtml}</div>
              </div>
            `;
          })
          .join('');
      } else {
        const codeHtml = q.code_snippet ? renderCodeBlock(q.code_snippet) : '';
        const options = cfg.options || [];
        const selectedId = qAns.selectedOptionId || '';

        const optsHtml = options
          .map((opt, idx) => {
            const checked = selectedId === opt.id ? 'checked' : '';
            const letter = letters[idx] ? `${letters[idx]}.` : `תשובה ${idx + 1}:`;
            return `
              <label style="display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.75rem 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); margin-block-end: 0.5rem; cursor: pointer; background: #fff;">
                <input
                  type="radio"
                  name="mc-${q.id}"
                  class="ans-mc"
                  data-qid="${q.id}"
                  value="${escapeHtml(opt.id)}"
                  ${checked}
                  style="margin-block-start: 0.3rem;"
                >
                <div style="flex: 1; min-inline-size: 0;">
                  <div><strong>${letter}</strong> ${escapeHtml(opt.text)}</div>
                  ${opt.code ? renderCodeBlock(opt.code) : ''}
                </div>
              </label>
            `;
          })
          .join('');

        bodyHtml = `${codeHtml}<div style="margin-block-start: 0.75rem;">${optsHtml}</div>`;
      }
    } else if (q.question_type === 'boolean') {
      const codeHtml = q.code_snippet ? renderCodeBlock(q.code_snippet) : '';
      const val = qAns.value;
      bodyHtml = `
        ${codeHtml}
        <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
          <label style="display: flex; align-items: safe center; gap: 0.5rem; padding: 0.75rem 1.25rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); cursor: pointer;">
            <input type="radio" name="bool-${q.id}" class="ans-bool" data-qid="${q.id}" value="true" ${val === true ? 'checked' : ''}>
            <strong>${escapeHtml(cfg.trueLabel || 'נכון (True)')}</strong>
          </label>
          <label style="display: flex; align-items: safe center; gap: 0.5rem; padding: 0.75rem 1.25rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); cursor: pointer;">
            <input type="radio" name="bool-${q.id}" class="ans-bool" data-qid="${q.id}" value="false" ${val === false ? 'checked' : ''}>
            <strong>${escapeHtml(cfg.falseLabel || 'לא נכון (False)')}</strong>
          </label>
        </div>
      `;
    }

    return `
      <article class="card" id="question-card-${q.id}">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(q.title)}</h3>
          <span class="brand-badge">${Number(q.points)} נקודות</span>
        </div>
        <p style="margin-block: 0 0.85rem; white-space: pre-line; line-height: 1.65;">${escapeHtml(q.prompt)}</p>
        ${bodyHtml}
      </article>
    `;
  }

  function bindAnswerInputs() {
    document.querySelectorAll('.ans-input-yesno').forEach((el) => {
      el.addEventListener('input', () => {
        const qId = el.dataset.qid;
        const itemId = el.dataset.itemid;
        const branch = el.dataset.branch;
        const idx = parseInt(el.dataset.idx, 10);
        if (!state.answers[qId]) state.answers[qId] = { items: {} };
        if (!state.answers[qId].items) state.answers[qId].items = {};
        if (!state.answers[qId].items[itemId]) state.answers[qId].items[itemId] = { yes: [], no: [] };
        state.answers[qId].items[itemId][branch][idx] = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-code-output').forEach((el) => {
      const handler = () => {
        const qId = el.dataset.qid;
        const itemId = el.dataset.itemid;
        if (!state.answers[qId]) state.answers[qId] = { items: {} };
        if (!state.answers[qId].items) state.answers[qId].items = {};
        state.answers[qId].items[itemId] = el.value;
        scheduleDebouncedSave();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    document.querySelectorAll('.ans-trace-cp-radio').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        const cpId = el.dataset.cpid;
        if (!state.answers[qId]) state.answers[qId] = { checkpoints: {} };
        if (!state.answers[qId].checkpoints) state.answers[qId].checkpoints = {};
        state.answers[qId].checkpoints[cpId] = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-trace-cp').forEach((el) => {
      el.addEventListener('input', () => {
        const qId = el.dataset.qid;
        const cpId = el.dataset.cpid;
        if (!state.answers[qId]) state.answers[qId] = { checkpoints: {} };
        if (!state.answers[qId].checkpoints) state.answers[qId].checkpoints = {};
        state.answers[qId].checkpoints[cpId] = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-trace-explain-opt').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        if (!state.answers[qId]) state.answers[qId] = { checkpoints: {} };
        state.answers[qId].explainOptionId = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-trace-explain').forEach((el) => {
      el.addEventListener('input', () => {
        const qId = el.dataset.qid;
        if (!state.answers[qId]) state.answers[qId] = { checkpoints: {} };
        state.answers[qId].explanation = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-bugfix').forEach((el) => {
      const handler = () => {
        const qId = el.dataset.qid;
        const sqId = el.dataset.sqid;
        const field = el.dataset.field;
        if (!state.answers[qId]) state.answers[qId] = { subQuestions: {} };
        if (!state.answers[qId].subQuestions) state.answers[qId].subQuestions = {};
        if (!state.answers[qId].subQuestions[sqId]) state.answers[qId].subQuestions[sqId] = {};
        state.answers[qId].subQuestions[sqId][field] = el.value;
        scheduleDebouncedSave();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    document.querySelectorAll('.ans-bugfix-opt').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        const sqId = el.dataset.sqid;
        if (!state.answers[qId]) state.answers[qId] = { subQuestions: {} };
        if (!state.answers[qId].subQuestions) state.answers[qId].subQuestions = {};
        if (!state.answers[qId].subQuestions[sqId]) state.answers[qId].subQuestions[sqId] = {};
        state.answers[qId].subQuestions[sqId].selectedFixOptionId = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-blank').forEach((el) => {
      const handler = () => {
        const qId = el.dataset.qid;
        const blankId = el.dataset.blankid;
        if (!state.answers[qId]) state.answers[qId] = { blanks: {} };
        if (!state.answers[qId].blanks) state.answers[qId].blanks = {};
        state.answers[qId].blanks[blankId] = el.value;
        scheduleDebouncedSave();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    document.querySelectorAll('.ans-code-output-radio').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        const itemId = el.dataset.itemid;
        if (!state.answers[qId]) state.answers[qId] = { items: {} };
        if (!state.answers[qId].items) state.answers[qId].items = {};
        state.answers[qId].items[itemId] = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-mc-sub').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        const itemId = el.dataset.itemid;
        if (!state.answers[qId]) state.answers[qId] = { items: {} };
        if (!state.answers[qId].items) state.answers[qId].items = {};
        state.answers[qId].items[itemId] = el.value;
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-mc').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        state.answers[qId] = { selectedOptionId: el.value };
        scheduleDebouncedSave();
      });
    });

    document.querySelectorAll('.ans-bool').forEach((el) => {
      el.addEventListener('change', () => {
        const qId = el.dataset.qid;
        state.answers[qId] = { value: el.value === 'true' };
        scheduleDebouncedSave();
      });
    });
  }

  // =========================================================
  // AUTO-SAVE & TIMER
  // =========================================================
  let saveDebounceTimer = null;
  function scheduleDebouncedSave() {
    hudSaveIndicator.textContent = 'שומר...';
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(saveAnswersToServer, 900);
  }

  function syncExtensionUiState(justApprovedMins = 0, justDismissed = false) {
    if (!btnRequestExtension || !hudExtensionBadge) return;
    if (justApprovedMins > 0) {
      btnRequestExtension.classList.remove('hidden');
      btnRequestExtension.disabled = false;
      btnRequestExtension.textContent = '⏱️ בקש הארכת זמן';
      hudExtensionBadge.className = 'status-badge status-submitted';
      hudExtensionBadge.textContent = `✅ הבוחן אישר תוספת של ${justApprovedMins} דקות!`;
      hudExtensionBadge.classList.remove('hidden');
      setTimeout(() => {
        if (!state.extensionRequested) hudExtensionBadge.classList.add('hidden');
      }, 9000);
      return;
    }
    if (justDismissed) {
      btnRequestExtension.classList.remove('hidden');
      btnRequestExtension.disabled = false;
      btnRequestExtension.textContent = '⏱️ בקש הארכת זמן';
      hudExtensionBadge.className = 'status-badge status-disqualified';
      hudExtensionBadge.textContent = 'בקשת הארכת הזמן נדחתה על ידי הבוחן';
      hudExtensionBadge.classList.remove('hidden');
      setTimeout(() => {
        if (!state.extensionRequested) hudExtensionBadge.classList.add('hidden');
      }, 6000);
      return;
    }
    if (state.extensionRequested) {
      btnRequestExtension.disabled = true;
      btnRequestExtension.textContent = '⏳ ממתין לאישור הארכה מהבוחן...';
      hudExtensionBadge.classList.add('hidden');
    } else {
      btnRequestExtension.disabled = false;
      btnRequestExtension.textContent = '⏱️ בקש הארכת זמן';
    }
  }

  async function saveAnswersToServer() {
    if (state.status !== 'active' || !state.attemptId || !state.attemptToken) return;
    try {
      const res = await fetch(`/api/attempts/${state.attemptId}/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-token': state.attemptToken
        },
        body: JSON.stringify({ answers: state.answers })
      });
      const data = await res.json();
      if (res.ok && data.saved) {
        hudSaveIndicator.textContent = '✓ נשמר';
        if (typeof data.remainingSeconds === 'number') {
          state.remainingSeconds = data.remainingSeconds;
          updateTimerDisplay();
        }
        const prevGranted = Number(state.extensionGrantedMinutes || 0);
        const newGranted = Number(data.extensionGrantedMinutes || 0);
        const wasRequested = Boolean(state.extensionRequested);
        state.extensionRequested = Boolean(data.extensionRequested);
        state.extensionGrantedMinutes = newGranted;

        if (newGranted > prevGranted) {
          syncExtensionUiState(newGranted - prevGranted, false);
        } else if (wasRequested && !state.extensionRequested) {
          syncExtensionUiState(0, true);
        } else {
          syncExtensionUiState();
        }
      } else if (data.locked) {
        await refreshAttemptState();
      }
    } catch (_) {}
  }

  function startCountdownTimer() {
    stopCountdownTimer();
    updateTimerDisplay();

    state.timerInterval = setInterval(() => {
      if (state.status !== 'active') {
        stopCountdownTimer();
        return;
      }
      state.remainingSeconds = Math.max(0, state.remainingSeconds - 1);
      updateTimerDisplay();
      if (state.remainingSeconds <= 0) {
        stopCountdownTimer();
        submitExamFinal(true);
      }
    }, 1000);

    state.autoSaveInterval = setInterval(() => {
      if (state.status === 'active') saveAnswersToServer();
    }, 5000);
  }

  function stopCountdownTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    if (state.autoSaveInterval) clearInterval(state.autoSaveInterval);
    state.timerInterval = null;
    state.autoSaveInterval = null;
  }

  function updateTimerDisplay() {
    const mins = Math.floor(state.remainingSeconds / 60);
    const secs = state.remainingSeconds % 60;
    hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    hudTimer.classList.toggle('timer-urgent', state.remainingSeconds <= 300);
  }

  // =========================================================
  // PROCTORING
  // =========================================================
  async function reportViolation(violationType, details) {
    if (!state.proctoringEnabled || state.status !== 'active' || state.submitting) return;
    state.proctoringEnabled = false;
    stopCountdownTimer();

    try {
      const res = await fetch(`/api/attempts/${state.attemptId}/violation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-token': state.attemptToken
        },
        body: JSON.stringify({
          violationType,
          details,
          answers: state.answers
        })
      });
      const data = await res.json();
      if (data.status === 'disqualified' || data.locked) {
        state.status = 'disqualified';
        showDisqualifiedScreen(data.disqualification_reason || details);
      } else {
        state.proctoringEnabled = true;
        startCountdownTimer();
      }
    } catch (_) {
      state.status = 'disqualified';
      showDisqualifiedScreen(details || 'יציאה ממסך המבחן');
    }
  }

  const isMobileOrTouchDevice =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  document.addEventListener('fullscreenchange', () => {
    // On mobile phones, virtual keyboards and native <select> pickers can exit fullscreen automatically
    if (isMobileOrTouchDevice) return;
    if (state.proctoringEnabled && state.status === 'active' && !document.fullscreenElement) {
      reportViolation('fullscreen_exit', 'יציאה ממצב מסך מלא (Fullscreen Exit)');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (state.proctoringEnabled && state.status === 'active' && document.hidden) {
      reportViolation('visibility_hidden', 'מעבר ללשונית אחרת או יציאה מהדפדפן');
    }
  });

  window.addEventListener('blur', () => {
    // On mobile/touch devices, tapping an <input> or <select> can fire window.blur when the OS keyboard/picker opens.
    // Mobile proctoring relies on visibilitychange (switching apps/tabs or minimizing the browser).
    if (isMobileOrTouchDevice) return;
    if (state.proctoringEnabled && state.status === 'active') {
      setTimeout(() => {
        if (state.proctoringEnabled && state.status === 'active' && !document.hasFocus()) {
          reportViolation('window_blur', 'איבוד פוקוס מחלון המבחן');
        }
      }, 80);
    }
  });

  document.addEventListener('contextmenu', (e) => {
    if (state.status === 'active') e.preventDefault();
  });

  ['copy', 'cut', 'paste'].forEach((evtName) => {
    document.addEventListener(evtName, (e) => {
      if (state.status !== 'active') return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag !== 'input' && tag !== 'textarea') e.preventDefault();
    });
  });

  // =========================================================
  // DISQUALIFIED & FULL END-OF-EXAM REPORT SCREENS
  // =========================================================
  function showDisqualifiedScreen(reason) {
    state.proctoringEnabled = false;
    stopCountdownTimer();
    exitFullscreenSafely();

    document.getElementById('disqualified-reason-box').innerHTML = `
      <strong>סיבת הנעילה:</strong> ${escapeHtml(reason || 'יציאה ממסך המבחן')}
    `;
    document.getElementById('reopen-ready-banner').classList.add('hidden');
    showOnlyView('disqualified');

    if (state.reopenPollInterval) clearInterval(state.reopenPollInterval);
    state.reopenPollInterval = setInterval(checkIfReopenedByTeacher, 3500);
  }

  async function checkIfReopenedByTeacher() {
    if (!state.attemptId || !state.attemptToken) return;
    try {
      const res = await fetch(`/api/attempts/${state.attemptId}`, {
        headers: { 'x-attempt-token': state.attemptToken }
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === 'active') {
        if (state.reopenPollInterval) {
          clearInterval(state.reopenPollInterval);
          state.reopenPollInterval = null;
        }
        document.getElementById('reopen-ready-banner').classList.remove('hidden');
      }
    } catch (_) {}
  }

  function showSubmittedScreen(data) {
    state.proctoringEnabled = false;
    stopCountdownTimer();
    if (state.reopenPollInterval) {
      clearInterval(state.reopenPollInterval);
      state.reopenPollInterval = null;
    }
    exitFullscreenSafely();

    const isExpired = data.status === 'expired';
    document.getElementById('submitted-heading').textContent = isExpired
      ? 'זמן המבחן הסתיים – ציון סופי ודוח פתרונות'
      : 'המבחן הוגש – ציון סופי ודוח פתרונות מלא';
    const emailPart = (state.studentEmail || data.student_email)
      ? ` • אימייל: ${state.studentEmail || data.student_email}`
      : '';
    document.getElementById('submitted-subtitle').textContent = `תלמיד/ה: ${state.studentName || data.studentName || ''} (${state.studentIdNumber || data.studentIdNumber || ''})${emailPart}`;

    const emailStatusBox = document.getElementById('email-report-status-box');
    if (data.email_status && data.email_status.sent) {
      emailStatusBox.className = 'alert alert-success';
      emailStatusBox.textContent = '✉️ ' + data.email_status.message;
      emailStatusBox.classList.remove('hidden');
    } else {
      emailStatusBox.classList.add('hidden');
    }

    const sections = (data.sections || (state.exam && state.exam.sections) || []);
    const secScores = data.section_scores || {};

    const secRowsHtml = sections
      .map((s) => {
        const sc = secScores[s.id] || { score: 0, maxPoints: s.maxPoints };
        return `
          <tr>
            <td><strong>${escapeHtml(s.title)}</strong></td>
            <td>${escapeHtml(s.subtitle || '')}</td>
            <td style="font-weight: 700;">${Number(sc.score)} / ${Number(s.maxPoints)}</td>
          </tr>
        `;
      })
      .join('');

    document.getElementById('submitted-score-summary').innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; align-items: stretch; margin-block-end: 1.25rem;">
        <div class="stat-card" style="background: var(--primary-soft); border-color: #93c5fd; display: flex; flex-direction: column; justify-content: center;">
          <div class="stat-label" style="color: #1e3a8a; font-weight: 700;">ציון סופי במבחן</div>
          <div class="stat-value" style="font-size: 2.8rem; color: var(--primary);">${Number(data.total_score ?? 0)} <span style="font-size: 1.2rem; font-weight: 600;">/ 100</span></div>
        </div>
        ${
          secRowsHtml
            ? `<div class="table-responsive" style="grid-column: span 2;">
                 <table class="data-table">
                   <thead>
                     <tr>
                       <th>חלק במבחן</th>
                       <th>רמת קושי</th>
                       <th>ניקוד</th>
                     </tr>
                   </thead>
                   <tbody>${secRowsHtml}</tbody>
                 </table>
               </div>`
            : ''
        }
      </div>
    `;

    const reportList = data.full_report || [];
    const reportContainer = document.getElementById('submitted-detailed-report');

    if (reportList.length === 0) {
      reportContainer.innerHTML = '';
    } else {
      let reportHtml = `<h2 style="margin-block: 1.5rem 1rem;">📋 דוח מפורט: השוואת תשובות והסברים</h2>`;

      for (const qRep of reportList) {
        const itemsHtml = (qRep.items || [])
          .map((item) => {
            const isCorrect = item.status === 'correct';
            const isPartial = item.status === 'partial';

            const badgeHtml = isCorrect
              ? `<span class="status-badge status-submitted">✅ תשובה מדויקת (${item.score} / ${item.maxPoints} נק')</span>`
              : isPartial
              ? `<span class="status-badge status-expired">⚠️ כמעט מדויק – הורדה נקודה אחת (${item.score} / ${item.maxPoints} נק')</span>`
              : `<span class="status-badge status-disqualified">❌ טעות (${item.score} / ${item.maxPoints} נק')</span>`;

            const borderStyle = isCorrect
              ? 'border-inline-start: 4px solid var(--success);'
              : isPartial
              ? 'border-inline-start: 4px solid var(--warning); background: #fffbeb;'
              : 'border-inline-start: 4px solid var(--danger); background: #fff1f2;';

            const explanationBlock = !isCorrect
              ? `
                <div style="margin-block-start: 0.65rem; padding: 0.75rem; background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
                  <div style="color: var(--success); font-weight: 700; margin-block-end: 0.25rem;">
                    ✔ התשובה הנכונה: <code dir="ltr" style="color: #0f172a; background: #dcfce7; padding: 0.15rem 0.45rem; border-radius: 4px;">${escapeHtml(item.correctAnswerDisplay)}</code>
                  </div>
                  <div style="font-size: 0.9rem; color: var(--text-primary);">
                    <strong>💡 הסבר (למה):</strong> ${escapeHtml(item.explanation || '')}
                  </div>
                </div>
              `
              : `
                <div style="margin-block-start: 0.45rem; font-size: 0.86rem; color: var(--text-secondary);">
                  <strong>💡 הסבר:</strong> ${escapeHtml(item.explanation || '')}
                </div>
              `;

            return `
              <div style="padding: 1rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); margin-block-end: 0.75rem; ${borderStyle}">
                <div style="display: flex; justify-content: space-between; align-items: safe center; flex-wrap: wrap; gap: 0.5rem; margin-block-end: 0.5rem;">
                  <strong>${escapeHtml(item.label)}</strong>
                  ${badgeHtml}
                </div>
                ${item.code ? renderCodeBlock(item.code, item.label) : ''}
                <div style="font-size: 0.92rem; margin-block-top: 0.5rem;">
                  <strong>התשובה שלך:</strong>
                  <code dir="ltr" style="background: rgba(15,23,42,0.06); padding: 0.15rem 0.45rem; border-radius: 4px;">${escapeHtml(item.studentAnswerDisplay)}</code>
                </div>
                <div style="font-size: 0.88rem; color: var(--text-secondary); margin-block-top: 0.25rem;">
                  <strong>משוב בדיקה:</strong> ${escapeHtml(item.feedback || '')}
                </div>
                ${explanationBlock}
              </div>
            `;
          })
          .join('');

        reportHtml += `
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">${escapeHtml(qRep.title)}</h3>
              <span class="brand-badge">${Number(qRep.score)} / ${Number(qRep.maxPoints)} נקודות</span>
            </div>
            ${itemsHtml}
          </div>
        `;
      }

      reportContainer.innerHTML = reportHtml;
    }

    // Clear saved credentials once exam is finalized so reopening the shortcut icon on this computer always opens a fresh exam
    clearSavedAttemptCredentials();
    showOnlyView('submitted');
    const scrollToReportTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    scrollToReportTop();
    requestAnimationFrame(scrollToReportTop);
    setTimeout(scrollToReportTop, 80);
  }

  // =========================================================
  // SUBMIT & RESTORE
  // =========================================================
  async function submitExamFinal(isAutoExpire = false) {
    if (state.submitting || state.status !== 'active') return;
    state.submitting = true;
    state.proctoringEnabled = false;
    stopCountdownTimer();

    try {
      const res = await fetch(`/api/attempts/${state.attemptId}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-token': state.attemptToken
        },
        body: JSON.stringify({
          answers: state.answers,
          autoExpired: isAutoExpire
        })
      });
      const data = await res.json();
      state.submitting = false;

      if (data.status === 'disqualified') {
        state.status = 'disqualified';
        showDisqualifiedScreen(data.disqualification_reason);
        return;
      }

      state.status = data.status || 'submitted';
      showSubmittedScreen(data);
    } catch (_) {
      state.submitting = false;
      alert('שגיאת תקשורת בהגשת המבחן, נסו שנית.');
    }
  }

  async function refreshAttemptState(enterFullscreen = false) {
    if (!state.attemptId || !state.attemptToken) return;
    try {
      const res = await fetch(`/api/attempts/${state.attemptId}`, {
        headers: { 'x-attempt-token': state.attemptToken }
      });
      if (!res.ok) return;
      const data = await res.json();

      state.status = data.status;
      state.examId = data.examId || state.examId;
      state.examVersion = data.examVersion || state.examVersion || 1;
      state.studentName = data.studentName || state.studentName;
      state.studentIdNumber = data.studentIdNumber || state.studentIdNumber;
      if (data.exam && data.exam.title) {
        headerExamBadge.textContent = data.exam.title;
        headerExamBadge.classList.remove('hidden');
      }

      if (data.status === 'disqualified') {
        showDisqualifiedScreen(data.disqualification_reason);
        return;
      }

      if (data.status === 'submitted' || data.status === 'expired') {
        showSubmittedScreen({
          ...data,
          sections: data.exam ? data.exam.sections : []
        });
        return;
      }

      if (data.status === 'active') {
        if (enterFullscreen) await enterFullscreenSafely();
        state.exam = data.exam;
        state.questions = data.questions || [];
        state.answers = data.answers || {};
        state.remainingSeconds = data.remainingSeconds || 0;
        state.extensionRequested = Boolean(data.extensionRequested);
        state.extensionGrantedMinutes = Number(data.extensionGrantedMinutes || 0);

        renderExamWorkspace();
        showOnlyView('exam');
        startCountdownTimer();

        setTimeout(() => {
          state.proctoringEnabled = true;
        }, 350);
      }
    } catch (_) {}
  }

  // =========================================================
  // EVENTS
  // =========================================================
  document.getElementById('form-join-exam').addEventListener('submit', async (e) => {
    e.preventDefault();
    loginErrorBox.classList.add('hidden');

    const targetExamId = state.examId || 1;
    const studentName = inputStudentName.value.trim();
    const studentIdNumber = inputStudentId.value.trim();
    const studentEmail = inputStudentEmail ? inputStudentEmail.value.trim() : '';

    if (!studentName || !studentIdNumber) {
      showLoginError('יש למלא שם מלא ותעודת זהות.');
      return;
    }

    await enterFullscreenSafely();

    try {
      const res = await fetch(`/api/exams/${encodeURIComponent(targetExamId)}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          studentIdNumber,
          studentEmail,
          startFresh: true
        })
      });
      const data = await res.json();

      if (!res.ok) {
        await exitFullscreenSafely();
        showLoginError(data.error || 'לא ניתן להתחיל את המבחן.');
        return;
      }

      state.attemptId = data.attemptId;
      state.attemptToken = data.attemptToken;
      state.examId = targetExamId;
      state.examVersion = data.examVersion || 1;
      state.studentName = studentName;
      state.studentIdNumber = studentIdNumber;
      state.status = data.status;

      saveAttemptCredentials(data.attemptId, data.attemptToken, targetExamId);

      if (data.status === 'disqualified') {
        showDisqualifiedScreen(data.disqualification_reason);
        return;
      }

      if (data.status === 'submitted' || data.status === 'expired') {
        showSubmittedScreen(data);
        return;
      }

      state.exam = data.exam;
      state.questions = data.questions || [];
      state.answers = data.answers || {};
      state.remainingSeconds = data.remainingSeconds || 2400;
      state.extensionRequested = Boolean(data.extensionRequested);
      state.extensionGrantedMinutes = Number(data.extensionGrantedMinutes || 0);

      renderExamWorkspace();
      showOnlyView('exam');
      startCountdownTimer();

      setTimeout(() => {
        state.proctoringEnabled = true;
      }, 400);
    } catch (_) {
      await exitFullscreenSafely();
      showLoginError('שגיאת תקשורת עם השרת.');
    }
  });

  function openSubmitConfirmationModal() {
    if (dialogConfirmSubmit && typeof dialogConfirmSubmit.showModal === 'function') {
      dialogConfirmSubmit.showModal();
    } else if (confirm('האם להגיש את המבחן כעת?')) {
      submitExamFinal(false);
    }
  }

  if (btnRequestExtension) {
    btnRequestExtension.addEventListener('click', async () => {
      if (state.status !== 'active' || !state.attemptId || !state.attemptToken || state.extensionRequested) return;
      try {
        btnRequestExtension.disabled = true;
        btnRequestExtension.textContent = 'שולח בקשה לבוחן...';
        const res = await fetch(`/api/attempts/${state.attemptId}/request-extension`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-attempt-token': state.attemptToken
          }
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          state.extensionRequested = true;
          syncExtensionUiState();
        } else {
          btnRequestExtension.disabled = false;
          btnRequestExtension.textContent = '⏱️ בקש הארכת זמן';
        }
      } catch (_) {
        btnRequestExtension.disabled = false;
        btnRequestExtension.textContent = '⏱️ בקש הארכת זמן';
      }
    });
  }

  document.getElementById('btn-open-submit-modal').addEventListener('click', openSubmitConfirmationModal);
  document.getElementById('btn-bottom-submit').addEventListener('click', openSubmitConfirmationModal);

  dialogConfirmSubmit.addEventListener('close', () => {
    const choice = dialogConfirmSubmit.returnValue;
    dialogConfirmSubmit.returnValue = '';
    if (choice === 'confirm') {
      submitExamFinal(false);
    }
  });

  document.getElementById('btn-check-reopen-status').addEventListener('click', checkIfReopenedByTeacher);
  document.getElementById('btn-resume-after-reopen').addEventListener('click', async () => {
    await refreshAttemptState(true);
  });

  document.getElementById('btn-download-pdf-report').addEventListener('click', () => {
    if (state.attemptId && state.attemptToken) {
      window.open(
        `/api/attempts/${state.attemptId}/report-pdf?token=${encodeURIComponent(state.attemptToken)}`,
        '_blank'
      );
    } else {
      window.print();
    }
  });

  document.getElementById('btn-download-html-report').addEventListener('click', () => {
    if (state.attemptId && state.attemptToken) {
      window.open(
        `/api/attempts/${state.attemptId}/report-pdf?token=${encodeURIComponent(state.attemptToken)}&download=1`,
        '_blank'
      );
    }
  });

  document.getElementById('btn-email-report').addEventListener('click', async () => {
    if (!state.attemptId || !state.attemptToken) return;
    const defaultEmail = (inputStudentEmail && inputStudentEmail.value.trim()) || state.studentEmail || '';
    const email = prompt('הזינו את כתובת האימייל לשליחת דוח המבחן המלא:', defaultEmail);
    if (!email) return;

    const statusBox = document.getElementById('email-report-status-box');
    statusBox.className = 'alert alert-info';
    statusBox.textContent = 'שולח את דוח המבחן למייל...';
    statusBox.classList.remove('hidden');

    try {
      const res = await fetch(`/api/attempts/${state.attemptId}/email-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-token': state.attemptToken
        },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.sent) {
        statusBox.className = 'alert alert-success';
        statusBox.textContent = '✅ ' + data.message;
      } else {
        // Fallback: open mail client with score summary & download the report file automatically
        statusBox.className = 'alert alert-warning';
        statusBox.textContent = `ℹ️ ${data.reason || 'פותח תוכנת דוא"ל ומוריד את קובץ הדוח המלא...'}`;
        window.open(
          `/api/attempts/${state.attemptId}/report-pdf?token=${encodeURIComponent(state.attemptToken)}&download=1`,
          '_blank'
        );
      }
    } catch (_) {
      statusBox.className = 'alert alert-danger';
      statusBox.textContent = 'שגיאה בשליחת הדוח.';
    }
  });

  const btnShowStudentQr = document.getElementById('btn-show-student-qr');
  const dialogStudentQr = document.getElementById('dialog-student-qr');
  if (btnShowStudentQr && dialogStudentQr) {
    btnShowStudentQr.addEventListener('click', () => {
      const targetExamId = state.examId || 2;
      document.getElementById('student-qr-exam-title').textContent = loginExamTitle.textContent || 'מבחן בפייתון';
      document.getElementById('student-qr-img').src = `/api/public/qr?examId=${encodeURIComponent(targetExamId)}&t=${Date.now()}`;
      dialogStudentQr.showModal();
    });
  }

  document.getElementById('btn-new-student-session').addEventListener('click', () => {
    clearSavedAttemptCredentials();
    state.attemptId = null;
    state.attemptToken = null;
    state.status = null;
    inputStudentName.value = '';
    inputStudentId.value = '';
    showOnlyView('login');
  });

  // Floating Tooltip Controller for Python String/List Commands
  const floatingTooltip = document.createElement('div');
  floatingTooltip.id = 'py-floating-tooltip';
  floatingTooltip.className = 'py-floating-tooltip hidden';
  floatingTooltip.setAttribute('dir', 'rtl');
  document.body.appendChild(floatingTooltip);

  function showCommandTooltip(targetEl) {
    const tipText = targetEl.getAttribute('data-tip');
    if (!tipText) return;
    floatingTooltip.textContent = tipText;
    floatingTooltip.classList.remove('hidden');

    const rect = targetEl.getBoundingClientRect();
    const tipRect = floatingTooltip.getBoundingClientRect();
    let top = rect.top - tipRect.height - 8;
    if (top < 8) {
      top = rect.bottom + 8;
    }
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(10, Math.min(window.innerWidth - tipRect.width - 10, left));

    floatingTooltip.style.top = `${Math.round(top)}px`;
    floatingTooltip.style.left = `${Math.round(left)}px`;
  }

  function hideCommandTooltip() {
    floatingTooltip.classList.add('hidden');
  }

  document.addEventListener('mouseover', (e) => {
    const cmdEl = e.target && e.target.closest ? e.target.closest('.py-cmd-tooltip') : null;
    if (cmdEl) {
      showCommandTooltip(cmdEl);
    } else {
      hideCommandTooltip();
    }
  });

  document.addEventListener('click', (e) => {
    const cmdEl = e.target && e.target.closest ? e.target.closest('.py-cmd-tooltip') : null;
    if (cmdEl) {
      showCommandTooltip(cmdEl);
    } else {
      hideCommandTooltip();
    }
  });

  document.addEventListener('focusin', (e) => {
    const cmdEl = e.target && e.target.closest ? e.target.closest('.py-cmd-tooltip') : null;
    if (cmdEl) showCommandTooltip(cmdEl);
  });

  document.addEventListener('focusout', (e) => {
    const cmdEl = e.target && e.target.closest ? e.target.closest('.py-cmd-tooltip') : null;
    if (cmdEl) hideCommandTooltip();
  });

  window.addEventListener('scroll', hideCommandTooltip, { passive: true });

  (async function init() {
    const params = new URLSearchParams(window.location.search);
    const urlExamId = params.get('exam');
    const isFreshLaunch = params.get('new') === '1';

    if (isFreshLaunch) {
      clearSavedAttemptCredentials();
      state.forceNewAttempt = true;
    }

    await loadTargetExamForEntry(urlExamId);

    const saved = getSavedAttemptCredentials();
    if (!isFreshLaunch && saved && saved.attemptId && saved.attemptToken) {
      if (!urlExamId || String(urlExamId) === String(saved.examId)) {
        state.attemptId = saved.attemptId;
        state.attemptToken = saved.attemptToken;
        state.examId = saved.examId;
        await refreshAttemptState(false);
      }
    }
  })();
})();
