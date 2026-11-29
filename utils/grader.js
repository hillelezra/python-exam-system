const { runPythonCode } = require('./pythonRunner');

/**
 * Compares a student's text/code answer against an expected answer (and optional accepted variants).
 * Implements the 1-point deduction rule for minor errors:
 * - גרשיים (quotes: missing quotes, extra quotes, or single vs double quotes)
 * - אותיות גדולות וקטנות (case sensitivity: e.g. true vs True, P25 vs p25)
 * - ירידת שורה (newlines: multi-line vs single-line output)
 * - הזחות / רווחים (indentation or spacing differences)
 */
function evaluateWithMinorPenalty(studentRaw, config = {}, maxPoints = 5) {
  const raw = String(studentRaw ?? '').replace(/\r\n/g, '\n');
  if (raw.trim() === '') {
    return {
      status: 'wrong',
      isCorrect: false,
      partialCredit: false,
      score: 0,
      maxPoints,
      deduction: maxPoints,
      deductionReasons: [],
      feedback: 'לא הוזנה תשובה.'
    };
  }

  const expectedPrimary = String(config.expectedOutput ?? config.expectedAnswer ?? '').replace(/\r\n/g, '\n');
  const exactCandidates = [expectedPrimary];
  if (Array.isArray(config.acceptedOutputs)) {
    for (const c of config.acceptedOutputs) exactCandidates.push(String(c).replace(/\r\n/g, '\n'));
  }
  if (Array.isArray(config.acceptedAnswers)) {
    for (const c of config.acceptedAnswers) exactCandidates.push(String(c).replace(/\r\n/g, '\n'));
  }
  const validCandidates = exactCandidates.filter((c) => c !== '');

  // Check if indentation is explicitly required (e.g., code line with leading spaces)
  const expectedIndent = config.expectedIndent !== undefined ? String(config.expectedIndent) : null;
  const studentLeadingIndent = (raw.match(/^([ \t]*)/) || ['', ''])[1];
  const indentMismatch = expectedIndent !== null && studentLeadingIndent !== expectedIndent;

  // 1. Check strict exact match (trimmed of outer newlines, preserving case, quotes, internal newlines)
  const studentTrimmedOuter = raw.replace(/^\n+|\n+$/g, '').trim();
  const isExactContentMatch = validCandidates.some(
    (cand) => studentTrimmedOuter === cand.replace(/^\n+|\n+$/g, '').trim()
  );

  if (isExactContentMatch && !indentMismatch) {
    return {
      status: 'correct',
      isCorrect: true,
      partialCredit: false,
      score: maxPoints,
      maxPoints,
      deduction: 0,
      deductionReasons: [],
      feedback: 'תשובה מדויקת!'
    };
  }

  // If content is exact but leading indentation was wrong -> 1 point deduction
  if (isExactContentMatch && indentMismatch) {
    const score = Math.max(0, maxPoints - 1);
    return {
      status: 'partial',
      isCorrect: false,
      partialCredit: true,
      score,
      maxPoints,
      deduction: 1,
      deductionReasons: ['הזחה (Indentation)'],
      feedback: 'התשובה נכונה אך הורדה נקודה אחת (1-) עקב הזחה שגויה.'
    };
  }

  // 2. Check if the answer matches when normalizing quotes, case, newlines, or indentation/spaces
  const stripQuotes = (s) => s.replace(/['"`]/g, '');
  const flattenNewlines = (s) => s.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const removeAllSpacesAndNewlines = (s) => s.replace(/\s+/g, '');

  const canonicalLoose = (s) => removeAllSpacesAndNewlines(stripQuotes(s)).toLowerCase();

  const studentCanonical = canonicalLoose(studentTrimmedOuter);
  const matchedCandidate = validCandidates.find((cand) => canonicalLoose(cand) === studentCanonical);

  if (matchedCandidate && studentCanonical.length > 0) {
    const reasons = [];
    const candTrim = matchedCandidate.trim();

    // Detect specific minor error categories:
    // A. Quotes difference
    const studentHasQuotes = /['"`]/.test(studentTrimmedOuter);
    const candHasQuotes = /['"`]/.test(candTrim);
    const quotesDiffer =
      studentHasQuotes !== candHasQuotes ||
      (studentHasQuotes &&
        candHasQuotes &&
        studentTrimmedOuter.replace(/["`]/g, "'") !== candTrim.replace(/["`]/g, "'")) ||
      stripQuotes(studentTrimmedOuter) === stripQuotes(candTrim);

    if (quotesDiffer && studentTrimmedOuter !== candTrim) {
      reasons.push('גרשיים');
    }

    // B. Case difference (uppercase / lowercase)
    if (
      stripQuotes(studentTrimmedOuter) !== stripQuotes(candTrim) &&
      stripQuotes(studentTrimmedOuter).toLowerCase() === stripQuotes(candTrim).toLowerCase()
    ) {
      reasons.push('אותיות גדולות/קטנות');
    }

    // C. Newline difference
    const studentLines = studentTrimmedOuter.split('\n').length;
    const candLines = candTrim.split('\n').length;
    if (studentLines !== candLines) {
      reasons.push('ירידת שורה');
    }

    // D. Indentation / spacing difference
    if (
      indentMismatch ||
      (flattenNewlines(stripQuotes(studentTrimmedOuter)).toLowerCase() !==
        flattenNewlines(stripQuotes(candTrim)).toLowerCase() &&
        reasons.length === 0)
    ) {
      reasons.push('הזחה / רווחים');
    }

    if (reasons.length === 0) {
      reasons.push('עיצוב / רווחים');
    }

    const score = Math.max(0, maxPoints - 1);
    return {
      status: 'partial',
      isCorrect: false,
      partialCredit: true,
      score,
      maxPoints,
      deduction: 1,
      deductionReasons: reasons,
      feedback: `התשובה נכונה במהותה, אך הורדה נקודה אחת (1-) עקב טעות ב: ${reasons.join(', ')}.`
    };
  }

  // 3. Optional regex check
  if (config.regex) {
    try {
      const reExact = new RegExp(config.regex);
      if (reExact.test(studentTrimmedOuter)) {
        return {
          status: 'correct',
          isCorrect: true,
          partialCredit: false,
          score: maxPoints,
          maxPoints,
          deduction: 0,
          deductionReasons: [],
          feedback: 'תשובה נכונה!'
        };
      }
      const reCase = new RegExp(config.regex, 'i');
      if (reCase.test(studentTrimmedOuter)) {
        const score = Math.max(0, maxPoints - 1);
        return {
          status: 'partial',
          isCorrect: false,
          partialCredit: true,
          score,
          maxPoints,
          deduction: 1,
          deductionReasons: ['אותיות גדולות/קטנות'],
          feedback: 'הורדה נקודה אחת (1-) עקב טעות באותיות גדולות/קטנות.'
        };
      }
    } catch (_) {}
  }

  return {
    status: 'wrong',
    isCorrect: false,
    partialCredit: false,
    score: 0,
    maxPoints,
    deduction: maxPoints,
    deductionReasons: [],
    feedback: 'תשובה שגויה.'
  };
}

/**
 * Helper to evaluate a Python execution where student provides stdin inputs to produce a target output
 * (e.g. "Yes" / "No" in input_pair_yes_no, or finding input for a given output in io_table).
 * Applies 1-point deduction if the student's input only failed because of surrounding quotes or uppercase/lowercase!
 */
async function evaluateInputAgainstPython(code, rawInputsArray, targetOutput, maxPoints) {
  const cleanValues = rawInputsArray.map((v) => String(v ?? ''));
  const hasAll = cleanValues.length > 0 && cleanValues.every((v) => v.trim() !== '');

  if (!hasAll) {
    return {
      status: 'wrong',
      isCorrect: false,
      partialCredit: false,
      score: 0,
      maxPoints,
      deduction: maxPoints,
      actualOutput: '',
      error: '',
      feedback: 'לא הוזן קלט.'
    };
  }

  const targetTrim = String(targetOutput).trim();

  // 1. Exact run with student's input
  const stdinExact = cleanValues.map((v) => v.trim()).join('\n') + '\n';
  const resExact = await runPythonCode(code, stdinExact);
  const outExact = (resExact.stdout || '').trim();

  if (resExact.ok && outExact.toUpperCase() === targetTrim.toUpperCase()) {
    return {
      status: 'correct',
      isCorrect: true,
      partialCredit: false,
      score: maxPoints,
      maxPoints,
      deduction: 0,
      actualOutput: outExact,
      error: '',
      feedback: `מעולה! הקלט הדפיס "${outExact}" כנדרש.`
    };
  }

  // 2. Check if stripping accidental surrounding quotes or fixing uppercase/lowercase makes it print targetOutput!
  const unquotedValues = cleanValues.map((v) => v.trim().replace(/^['"]+|['"]+$/g, ''));
  const lowerValues = unquotedValues.map((v) => v.toLowerCase());

  const hadQuotes = cleanValues.some((v, idx) => v.trim() !== unquotedValues[idx]);
  if (hadQuotes) {
    const stdinUnquoted = unquotedValues.join('\n') + '\n';
    const resUnq = await runPythonCode(code, stdinUnquoted);
    if (resUnq.ok && (resUnq.stdout || '').trim().toUpperCase() === targetTrim.toUpperCase()) {
      const score = Math.max(0, maxPoints - 1);
      return {
        status: 'partial',
        isCorrect: false,
        partialCredit: true,
        score,
        maxPoints,
        deduction: 1,
        deductionReasons: ['גרשיים מיותרים בקלט'],
        actualOutput: outExact,
        error: '',
        feedback: `הקלט נכון אך הוספת גרשיים מיותרים סביב הקלט (ב-input() בפייתון מקלידים את המחרוזת ללא גרשיים). הורדה נקודה אחת (1-).`
      };
    }
  }

  const hadUpper = unquotedValues.some((v, idx) => v !== lowerValues[idx]);
  if (hadUpper) {
    const stdinLower = lowerValues.join('\n') + '\n';
    const resLow = await runPythonCode(code, stdinLower);
    if (resLow.ok && (resLow.stdout || '').trim().toUpperCase() === targetTrim.toUpperCase()) {
      const score = Math.max(0, maxPoints - 1);
      return {
        status: 'partial',
        isCorrect: false,
        partialCredit: true,
        score,
        maxPoints,
        deduction: 1,
        deductionReasons: ['אותיות גדולות/קטנות'],
        actualOutput: outExact,
        error: '',
        feedback: `הקלט כמעט נכון אך הייתה אי-התאמה של אותיות גדולות/קטנות (Case Sensitivity). הורדה נקודה אחת (1-).`
      };
    }
  }

  const errMsg = !resExact.ok ? (resExact.stderr || '').trim() : '';
  return {
    status: 'wrong',
    isCorrect: false,
    partialCredit: false,
    score: 0,
    maxPoints,
    deduction: maxPoints,
    actualOutput: outExact,
    error: errMsg,
    feedback: errMsg
      ? `הרצת הקוד עם הקלט שהזנת גרמה לשגיאת זמן-ריצה בפייתון: ${errMsg.split('\n').slice(-1)[0]}`
      : `הקלט שהזנת הדפיס "${outExact}" במקום "${targetTrim}".`
  };
}

/**
 * Grades a single question and generates a detailed student-facing report object
 * (which is only sent AFTER the exam is submitted).
 */
async function gradeQuestion(question, studentAnswer, examVersion = 1) {
  const qType = question.question_type;
  const maxPoints = Number(question.points || 0);
  const rawStudentConfig = typeof question.student_config_json === 'string'
    ? JSON.parse(question.student_config_json || '{}')
    : (question.student_config || {});
  const rawGradingConfig = typeof question.grading_config_json === 'string'
    ? JSON.parse(question.grading_config_json || '{}')
    : (question.grading_config || {});
  const verKey = String(examVersion || 1);
  const studentConfig = (rawStudentConfig.versions && rawStudentConfig.versions[verKey])
    ? rawStudentConfig.versions[verKey]
    : rawStudentConfig;
  const gradingConfig = (rawGradingConfig.versions && rawGradingConfig.versions[verKey])
    ? rawGradingConfig.versions[verKey]
    : rawGradingConfig;
  const ans = studentAnswer || {};

  // ====================================================
  // 1. input_pair_yes_no (קוד + הזנת דוגמה ל-Yes ודוגמה ל-No)
  // ====================================================
  if (qType === 'input_pair_yes_no') {
    const items = gradingConfig.items || [];
    const studentItemsCfg = studentConfig.items || [];
    const maxBest = Number(
      gradingConfig.maxBestItems ||
        studentConfig.maxBestItems ||
        (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length)
    );
    const redistributedItemMax = maxBest > 0 ? Math.round((maxPoints / maxBest) * 100) / 100 : 5;

    let totalScore = 0;
    const itemDetails = {};
    const reportItems = [];

    for (const item of items) {
      const sCfgItem = studentItemsCfg.find((x) => x.id === item.id) || {};
      const itemMax = redistributedItemMax;
      const halfPoints = Math.round((itemMax / 2) * 100) / 100;
      const studentItem = (ans.items && ans.items[item.id]) || {};
      const yesValues = Array.isArray(studentItem.yes) ? studentItem.yes : [];
      const noValues = Array.isArray(studentItem.no) ? studentItem.no : [];
      const inputCount = (item.inputTypes && item.inputTypes.length) || 1;

      const paddedYes = Array.from({ length: inputCount }, (_, idx) => yesValues[idx] ?? '');
      const paddedNo = Array.from({ length: inputCount }, (_, idx) => noValues[idx] ?? '');

      const yesEval = await evaluateInputAgainstPython(item.code, paddedYes, 'Yes', halfPoints);
      const noEval = await evaluateInputAgainstPython(item.code, paddedNo, 'No', halfPoints);

      const itemScore = Math.round((yesEval.score + noEval.score) * 100) / 100;

      itemDetails[item.id] = {
        score: itemScore,
        maxPoints: itemMax,
        yesEval,
        noEval
      };

      reportItems.push({
        id: item.id,
        label: sCfgItem.label || item.id,
        code: item.code,
        score: itemScore,
        maxPoints: itemMax,
        isFullItem: yesEval.status === 'correct' && noEval.status === 'correct',
        status:
          yesEval.status === 'correct' && noEval.status === 'correct'
            ? 'correct'
            : itemScore > 0
            ? 'partial'
            : 'wrong',
        studentAnswerDisplay: `קלט ל-YES: (${paddedYes.join(', ') || 'ריק'}) | קלט ל-NO: (${paddedNo.join(', ') || 'ריק'})`,
        correctAnswerDisplay: item.sampleCorrectAnswer || `דוגמה ל-YES: ${item.sampleYes || ''} | דוגמה ל-NO: ${item.sampleNo || ''}`,
        explanation: item.explanation || 'הקוד בודק את התנאי הלוגי על הקלטים ומדפיס YES אם התנאי מתקיים או NO אחרת.',
        feedback: `בדיקת YES: ${yesEval.feedback} | בדיקת NO: ${noEval.feedback}`
      });
    }

    const sortedItems = reportItems.slice().sort((a, b) => b.score - a.score);
    const topItems = sortedItems.slice(0, maxBest);
    const allTopFull = topItems.length >= maxBest && topItems.every((it) => it.isFullItem);
    totalScore = allTopFull
      ? maxPoints
      : Math.min(maxPoints, Math.round(topItems.reduce((acc, it) => acc + it.score, 0) * 100) / 100);

    return {
      score: Math.round(totalScore * 100) / 100,
      maxPoints,
      needsManualReview: false,
      details: { items: itemDetails },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score: Math.round(totalScore * 100) / 100,
        maxPoints,
        items: reportItems
      }
    };
  }

  // ====================================================
  // 2. code_output & io_table (קוד + טבלת קלט/פלט דו-כיוונית עם תמיכה בהקלדה או בחירה מרשימה)
  // ====================================================
  if (qType === 'code_output' || qType === 'io_table') {
    const items = gradingConfig.items || [];
    const studentItemsCfg = studentConfig.items || [];
    const maxBest = Number(
      gradingConfig.maxBestItems ||
        studentConfig.maxBestItems ||
        (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length)
    );
    const redistributedItemMax = maxBest > 0 ? Math.round((maxPoints / maxBest) * 100) / 100 : 5;

    let totalScore = 0;
    const itemDetails = {};
    const reportItems = [];

    for (const item of items) {
      const sCfgItem = studentItemsCfg.find((x) => x.id === item.id) || {};
      const itemMax = redistributedItemMax;
      const studentVal = ans.items && ans.items[item.id] !== undefined ? ans.items[item.id] : '';
      const direction = item.direction || sCfgItem.direction || 'input_to_output';
      const answerMode = item.answerMode || sCfgItem.answerMode || 'text';

      let evalRes;

      if (answerMode === 'options') {
        const isRight = String(studentVal).trim() !== '' && String(studentVal).trim() === String(item.expectedOutput ?? item.expectedInput ?? '').trim();
        evalRes = {
          status: isRight ? 'correct' : 'wrong',
          isCorrect: isRight,
          partialCredit: false,
          score: isRight ? itemMax : 0,
          maxPoints: itemMax,
          deduction: isRight ? 0 : itemMax,
          feedback: isRight ? 'בחירה נכונה!' : 'האפשרות שנבחרה אינה נכונה.'
        };
      } else if (direction === 'output_to_input' && (item.pythonCode || question.code_snippet)) {
        const codeToRun = item.pythonCode || question.code_snippet;
        const targetOut = item.givenOutput ?? item.expectedOutput ?? '';
        const inputLines = String(studentVal).split(',').map((s) => s.trim());
        evalRes = await evaluateInputAgainstPython(codeToRun, inputLines, targetOut, itemMax);
        if (evalRes.status === 'wrong' && item.expectedInput) {
          evalRes = evaluateWithMinorPenalty(studentVal, { expectedAnswer: item.expectedInput, acceptedAnswers: item.acceptedInputs }, itemMax);
        }
      } else {
        evalRes = evaluateWithMinorPenalty(studentVal, item, itemMax);
      }

      itemDetails[item.id] = {
        ...evalRes,
        studentAnswer: studentVal,
        expectedOutput: item.expectedOutput ?? item.expectedInput
      };

      reportItems.push({
        id: item.id,
        label: sCfgItem.label || item.id,
        code: sCfgItem.code || item.code || sCfgItem.givenInput || '',
        score: evalRes.score,
        maxPoints: itemMax,
        isFullItem: evalRes.status === 'correct',
        status: evalRes.status,
        studentAnswerDisplay: String(studentVal || '(לא נבחרה/הוזנה תשובה)'),
        correctAnswerDisplay: String(item.expectedOutput ?? item.expectedInput ?? ''),
        explanation: item.explanation || 'פייתון מבצע את הפקודה ומדפיס את התוצאה.',
        feedback: evalRes.feedback
      });
    }

    const sortedItems = reportItems.slice().sort((a, b) => b.score - a.score);
    const topItems = sortedItems.slice(0, maxBest);
    const allTopFull = topItems.length >= maxBest && topItems.every((it) => it.isFullItem);
    totalScore = allTopFull
      ? maxPoints
      : Math.min(maxPoints, Math.round(topItems.reduce((acc, it) => acc + it.score, 0) * 100) / 100);

    return {
      score: Math.round(totalScore * 100) / 100,
      maxPoints,
      needsManualReview: false,
      details: { items: itemDetails },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score: Math.round(totalScore * 100) / 100,
        maxPoints,
        items: reportItems
      }
    };
  }

  // ====================================================
  // 3. code_trace_and_explain (מעקב קוד ממוספר + שאלת הבנה אוטומטית)
  // ====================================================
  if (qType === 'code_trace_and_explain') {
    const checkpoints = gradingConfig.checkpoints || [];
    const studentCheckpoints = studentConfig.checkpoints || [];
    let totalScore = 0;
    const cpDetails = {};
    const reportItems = [];

    for (const cp of checkpoints) {
      const sCp = studentCheckpoints.find((x) => x.id === cp.id) || {};
      const cpMax = Number(cp.points || 2);
      const studentVal = ans.checkpoints && ans.checkpoints[cp.id] !== undefined ? ans.checkpoints[cp.id] : '';
      const evalRes = evaluateWithMinorPenalty(studentVal, cp, cpMax);

      totalScore += evalRes.score;
      cpDetails[cp.id] = {
        ...evalRes,
        studentAnswer: studentVal,
        expectedOutput: cp.expectedOutput
      };

      reportItems.push({
        id: cp.id,
        label: sCp.label || cp.id,
        code: `שורה (${sCp.line || ''})`,
        score: evalRes.score,
        maxPoints: cpMax,
        status: evalRes.status,
        studentAnswerDisplay: String(studentVal || '(לא הוזנה תשובה)'),
        correctAnswerDisplay: String(cp.expectedOutput),
        explanation: cp.explanation || '',
        feedback: evalRes.feedback
      });
    }

    const explainCfg = gradingConfig.explain || { points: 4 };
    const explainMax = Number(explainCfg.points || 4);
    let explainScore = 0;
    let explainStatus = 'wrong';
    let explainStudentDisplay = '';
    let explainFeedback = '';

    // Support both multiple-choice auto-graded explanation AND keyword auto-graded open explanation!
    if (ans.explainOptionId && explainCfg.correctOptionId) {
      const sOpts = (studentConfig.explainOptions || []);
      const chosenOpt = sOpts.find((o) => o.id === ans.explainOptionId);
      const rightOpt = sOpts.find((o) => o.id === explainCfg.correctOptionId);
      explainStudentDisplay = chosenOpt ? chosenOpt.text : ans.explainOptionId;

      if (ans.explainOptionId === explainCfg.correctOptionId) {
        explainScore = explainMax;
        explainStatus = 'correct';
        explainFeedback = 'בחירה נכונה ומדויקת!';
      } else {
        explainScore = 0;
        explainStatus = 'wrong';
        explainFeedback = `תשובה שגויה. התשובה הנכונה היא: ${rightOpt ? rightOpt.text : explainCfg.sampleAnswer}`;
      }
    } else {
      const explainText = String(ans.explanation || '').trim();
      explainStudentDisplay = explainText || '(לא הוזנה תשובה)';
      if (explainText.length >= 6) {
        const lower = explainText.toLowerCase();
        const hasPalindromeConcept =
          lower.includes('פלינדרום') ||
          lower.includes('palindrome') ||
          lower.includes('הפוך') ||
          lower.includes('הפוכה') ||
          lower.includes('משני הכיוונים') ||
          lower.includes('מימין לשמאל');
        const hasCleanConcept =
          lower.includes('רווח') || lower.includes('אותיות קטנות') || lower.includes('lower') || lower.includes('split');

        if (hasPalindromeConcept && hasCleanConcept) {
          explainScore = explainMax;
          explainStatus = 'correct';
          explainFeedback = 'הסבר מלא ומדויק!';
        } else if (hasPalindromeConcept) {
          explainScore = Math.max(0, explainMax - 1);
          explainStatus = 'partial';
          explainFeedback = 'זיהית נכון שמדובר בבדיקת פלינדרום, אך חסר ציון של הסרת הרווחים והמרה לאותיות קטנות (1- נק\').';
        } else if (hasCleanConcept) {
          explainScore = Math.round(explainMax * 0.5 * 10) / 10;
          explainStatus = 'partial';
          explainFeedback = 'ציינת הסרת רווחים/אותיות קטנות, אך חסר ההסבר ששורה (8) בודקת אם המחרוזת היא פלינדרום (שווה להיפוכה).';
        } else {
          explainFeedback = 'ההסבר אינו מתאר את בדיקת הפלינדרום בשורות (7)-(8).';
        }
      } else {
        explainFeedback = 'לא הוזן הסבר.';
      }
    }

    totalScore += explainScore;
    reportItems.push({
      id: 'explain_part',
      label: "סעיף ב' – מה בודקות ומדפיסות פקודות (7)–(8)",
      code: '(7) raw = "".join(text.lower().split())\n(8) print(raw == raw[::-1])',
      score: explainScore,
      maxPoints: explainMax,
      status: explainStatus,
      studentAnswerDisplay: explainStudentDisplay,
      correctAnswerDisplay: explainCfg.sampleAnswer || '',
      explanation: explainCfg.explanation || explainCfg.sampleAnswer || '',
      feedback: explainFeedback
    });

    return {
      score: Math.round(totalScore * 100) / 100,
      maxPoints,
      needsManualReview: false,
      details: {
        checkpoints: cpDetails,
        explanation: {
          studentText: explainStudentDisplay,
          score: explainScore,
          maxPoints: explainMax,
          sampleAnswer: explainCfg.sampleAnswer || '',
          pendingTeacherApproval: false
        }
      },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score: Math.round(totalScore * 100) / 100,
        maxPoints,
        items: reportItems
      }
    };
  }

  // ====================================================
  // 4. bug_fix (איתור השורה השגויה + בחירת התיקון מתוך אפשרויות או הקלדת קוד מתוקן)
  // ====================================================
  if (qType === 'bug_fix') {
    const subQuestions = gradingConfig.subQuestions || [];
    const studentSubQs = studentConfig.subQuestions || [];
    let totalScore = 0;
    const subDetails = {};
    const reportItems = [];

    for (const sq of subQuestions) {
      const sSq = studentSubQs.find((x) => x.id === sq.id) || {};
      const sqMax = Number(sq.points || 5);
      const linePts = Number(sq.linePoints ?? sqMax * 0.35);
      const fixPts = Number(sq.fixPoints ?? (sqMax - linePts));
      const studentSq = (ans.subQuestions && ans.subQuestions[sq.id]) || {};

      const rawLine1 = String(studentSq.lineNumber ?? '').trim();
      const selectedFixOptionId = String(studentSq.selectedFixOptionId ?? '').trim();
      const rawCode1 = String(studentSq.fixedCode ?? '').trim();
      const rawLine2 = String(studentSq.secondLineNumber ?? '').trim();
      const rawCode2 = String(studentSq.secondFixedCode ?? '').trim();

      const validLines = (sq.validBuggyLines || []).map((v) => String(v).trim());
      const lineCorrect =
        rawLine1 !== '' &&
        (validLines.includes(rawLine1) ||
          (rawLine2 !== '' && validLines.includes(`${rawLine1},${rawLine2}`)));

      let fixScore = 0;
      let fixStatus = 'wrong';
      let fixFeedback = '';
      let studentFixDisplay = '';

      // Mode A: Student chose from multiple-choice fix options (or question is configured with fixOptions)
      if (selectedFixOptionId && sq.correctFixOptionId) {
        const fixOpts = sSq.fixOptions || [];
        const chosenObj = fixOpts.find((o) => o.id === selectedFixOptionId);
        studentFixDisplay = chosenObj ? chosenObj.code || chosenObj.text : selectedFixOptionId;

        if (selectedFixOptionId === sq.correctFixOptionId) {
          fixScore = fixPts;
          fixStatus = 'correct';
          fixFeedback = 'בחרת בתיקון הנכון!';
        } else {
          fixScore = 0;
          fixStatus = 'wrong';
          fixFeedback = 'האפשרות שנבחרה לתיקון הקוד אינה פותרת את הבאג הלוגי.';
        }
      }
      // Mode B: Student typed the fixed code line
      else if (rawCode1 !== '') {
        studentFixDisplay = rawCode2 ? `${rawCode1} | שורה ${rawLine2}: ${rawCode2}` : rawCode1;
        let passedPythonTests = false;
        const lineNum1 = parseInt(rawLine1, 10);
        const lineNum2 = parseInt(rawLine2, 10);

        if (
          Array.isArray(sq.originalLines) &&
          Array.isArray(sq.testCases) &&
          sq.testCases.length > 0 &&
          !Number.isNaN(lineNum1) &&
          lineNum1 >= 1 &&
          lineNum1 <= sq.originalLines.length
        ) {
          const applyLineReplacement = (linesArr, targetLineNum, newCodeStr) => {
            const origLine = linesArr[targetLineNum - 1] || '';
            const leadingIndent = (origLine.match(/^(\s*)/) || ['', ''])[1];
            const strippedNew = newCodeStr.replace(/^\(\d+\)\s*/, '').trim();
            linesArr[targetLineNum - 1] = leadingIndent + strippedNew;
          };

          let allPassed = true;
          for (const tc of sq.testCases) {
            const candidateLines = sq.originalLines.slice();
            if (tc.overrideLines) {
              for (const [lnStr, ovCode] of Object.entries(tc.overrideLines)) {
                const ln = parseInt(lnStr, 10);
                if (ln >= 1 && ln <= candidateLines.length) candidateLines[ln - 1] = ovCode;
              }
            }
            applyLineReplacement(candidateLines, lineNum1, rawCode1);
            if (!Number.isNaN(lineNum2) && lineNum2 >= 1 && lineNum2 <= candidateLines.length && rawCode2 !== '') {
              applyLineReplacement(candidateLines, lineNum2, rawCode2);
            } else if (sq.autoCompletePartnerLine && sq.autoCompletePartnerLine[lineNum1]) {
              const partner = sq.autoCompletePartnerLine[lineNum1];
              candidateLines[partner.partnerLine - 1] = partner.partnerCode;
            }
            const pyRes = await runPythonCode(candidateLines.join('\n'), tc.stdin || '');
            if (!pyRes.ok || (pyRes.stdout || '').trim() !== String(tc.expectedOutput || '').trim()) {
              allPassed = false;
            }
          }
          if (allPassed) passedPythonTests = true;
        }

        if (passedPythonTests) {
          fixScore = fixPts;
          fixStatus = 'correct';
          fixFeedback = 'הקוד המתוקן עבר בהצלחה את כל בדיקות ההרצה בפייתון!';
        } else {
          const cleanedFix = rawCode1.replace(/^\(\d+\)\s*/, '').trim();
          const evalText = evaluateWithMinorPenalty(
            cleanedFix,
            { acceptedAnswers: sq.acceptedFixes || [], regex: sq.regex },
            fixPts
          );
          fixScore = evalText.score;
          fixStatus = evalText.status;
          fixFeedback = evalText.feedback;
        }
      } else {
        studentFixDisplay = '(לא נבחר/הוקלד תיקון)';
        fixFeedback = 'לא נבחר תיקון לשורה השגויה.';
      }

      const earnedLinePts = (lineCorrect || fixStatus === 'correct') ? linePts : 0;
      const sqScore = Math.round((earnedLinePts + fixScore) * 100) / 100;
      totalScore += sqScore;

      const overallStatus =
        sqScore === sqMax ? 'correct' : sqScore > 0 ? 'partial' : 'wrong';

      subDetails[sq.id] = {
        score: sqScore,
        maxPoints: sqMax,
        lineCorrect,
        fixStatus,
        studentLineNumber: rawLine1,
        studentFixDisplay
      };

      reportItems.push({
        id: sq.id,
        label: sSq.label || sq.id,
        code: (sSq.numberedLines || []).map((l) => `(${l.line}) ${l.code}`).join('\n'),
        score: sqScore,
        maxPoints: sqMax,
        status: overallStatus,
        studentAnswerDisplay: `שורה שגויה שנבחרה: ${rawLine1 || 'לא נבחרה'} | תיקון: ${studentFixDisplay}`,
        correctAnswerDisplay: sq.correctAnswerDisplay || `שורה שגויה: (${validLines[0]}) | תיקון: ${(sq.acceptedFixes && sq.acceptedFixes[0]) || ''}`,
        explanation: sq.explanation || '',
        feedback: `${lineCorrect ? '✓ זיהית נכון את השורה השגויה.' : '✗ מספר השורה השגויה אינו נכון.'} ${fixFeedback}`
      });
    }

    return {
      score: Math.round(totalScore * 100) / 100,
      maxPoints,
      needsManualReview: false,
      details: { subQuestions: subDetails },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score: Math.round(totalScore * 100) / 100,
        maxPoints,
        items: reportItems
      }
    };
  }

  // ====================================================
  // 5. code_completion (השלמת קוד חסר עם תיבות בחירה של 4 אפשרויות על הקוד עצמו ומשקל זהה לכל השלמה)
  // ====================================================
  if (qType === 'code_completion') {
    const blanks = gradingConfig.blanks || [];
    const studentBlanksCfg = studentConfig.blanks || [];
    const studentBlanks = (ans && ans.blanks) || {};
    const blankDetails = {};
    const reportItems = [];
    let totalScore = 0;
    const equalBlankMax = blanks.length > 0 ? Math.round((maxPoints / blanks.length) * 100) / 100 : 2;
    let allBlanksCorrect = blanks.length > 0;

    for (const b of blanks) {
      const sBlank = studentBlanksCfg.find((x) => x.id === b.id) || {};
      const bMax = equalBlankMax;
      const studentVal = String(studentBlanks[b.id] ?? '');

      const evalRes = evaluateWithMinorPenalty(
        studentVal,
        {
          expectedAnswer: b.acceptedAnswers && b.acceptedAnswers[0],
          acceptedAnswers: b.acceptedAnswers || [],
          regex: b.regex
        },
        bMax
      );

      if (evalRes.status !== 'correct') {
        allBlanksCorrect = false;
      }
      totalScore += evalRes.score;
      blankDetails[b.id] = {
        ...evalRes,
        studentAnswer: studentVal,
        acceptedAnswers: b.acceptedAnswers
      };

      reportItems.push({
        id: b.id,
        label: sBlank.label || `השלמה ${b.number}`,
        code: sBlank.codeContext || `[השלמה ${b.number}]`,
        score: evalRes.score,
        maxPoints: bMax,
        status: evalRes.status,
        studentAnswerDisplay: studentVal.trim() || '(לא נבחרה השלמה)',
        correctAnswerDisplay: (b.acceptedAnswers || []).join(' או '),
        explanation: b.explanation || '',
        feedback: evalRes.feedback
      });
    }

    const finalQuestionScore = allBlanksCorrect
      ? maxPoints
      : Math.min(maxPoints, Math.round(totalScore * 100) / 100);

    return {
      score: finalQuestionScore,
      maxPoints,
      needsManualReview: false,
      details: { blanks: blankDetails },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score: finalQuestionScore,
        maxPoints,
        items: reportItems
      }
    };
  }

  // ====================================================
  // 6. multiple_choice & boolean (תומך בשאלה בודדת או מספר סעיפים אמריקאיים עם קוד)
  // ====================================================
  if (qType === 'multiple_choice') {
    if (Array.isArray(gradingConfig.items) && gradingConfig.items.length > 0) {
      const items = gradingConfig.items;
      const studentItemsCfg = studentConfig.items || [];
      const maxBest = Number(
        gradingConfig.maxBestItems ||
          studentConfig.maxBestItems ||
          (items.length >= 3 ? Math.floor((items.length * 2) / 3) : items.length)
      );
      const redistributedItemMax = maxBest > 0 ? Math.round((maxPoints / maxBest) * 100) / 100 : 3;

      const itemDetails = {};
      const reportItems = [];

      for (const item of items) {
        const sItem = studentItemsCfg.find((x) => x.id === item.id) || {};
        const itemMax = redistributedItemMax;
        const selected = String((ans.items && ans.items[item.id]) ?? '').trim();
        const correctId = String(item.correctOptionId ?? '').trim();
        const isCorrect = selected !== '' && selected === correctId;
        const score = isCorrect ? itemMax : 0;

        const opts = sItem.options || [];
        const chosenOpt = opts.find((o) => o.id === selected);
        const correctOpt = opts.find((o) => o.id === correctId);

        itemDetails[item.id] = { isCorrect, score, maxPoints: itemMax, selectedOptionId: selected, correctOptionId: correctId };
        reportItems.push({
          id: item.id,
          label: sItem.label || item.id,
          code: sItem.code || '',
          score,
          maxPoints: itemMax,
          isFullItem: isCorrect,
          status: isCorrect ? 'correct' : 'wrong',
          studentAnswerDisplay: chosenOpt ? chosenOpt.text : '(לא נבחרה תשובה)',
          correctAnswerDisplay: correctOpt ? correctOpt.text : correctId,
          explanation: item.explanation || '',
          feedback: isCorrect ? 'תשובה נכונה!' : 'האפשרות שנבחרה אינה נכונה.'
        });
      }

      const sortedItems = reportItems.slice().sort((a, b) => b.score - a.score);
      const topItems = sortedItems.slice(0, maxBest);
      const allTopFull = topItems.length >= maxBest && topItems.every((it) => it.isFullItem);
      const totalScore = allTopFull
        ? maxPoints
        : Math.min(maxPoints, Math.round(topItems.reduce((acc, it) => acc + it.score, 0) * 100) / 100);

      return {
        score: Math.round(totalScore * 100) / 100,
        maxPoints,
        needsManualReview: false,
        details: { items: itemDetails },
        report: {
          questionId: question.id,
          title: question.title,
          questionType: qType,
          score: Math.round(totalScore * 100) / 100,
          maxPoints,
          items: reportItems
        }
      };
    }

    const selected = String(ans.selectedOptionId ?? '').trim();
    const correctId = String(gradingConfig.correctOptionId ?? '').trim();
    const isCorrect = selected !== '' && selected === correctId;
    const score = isCorrect ? maxPoints : 0;

    const options = studentConfig.options || [];
    const chosenOpt = options.find((o) => o.id === selected);
    const correctOpt = options.find((o) => o.id === correctId);

    return {
      score,
      maxPoints,
      needsManualReview: false,
      details: {
        isCorrect,
        selectedOptionId: selected,
        correctOptionId: correctId
      },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score,
        maxPoints,
        items: [
          {
            id: 'mc_main',
            label: question.title,
            code: question.code_snippet || '',
            score,
            maxPoints,
            status: isCorrect ? 'correct' : 'wrong',
            studentAnswerDisplay: chosenOpt ? chosenOpt.text : '(לא נבחרה תשובה)',
            correctAnswerDisplay: correctOpt ? correctOpt.text : correctId,
            explanation: gradingConfig.explanation || 'זוהי האפשרות המתאימה להתנהגות הקוד בפייתון.',
            feedback: isCorrect ? 'תשובה נכונה!' : 'האפשרות שבחרת אינה נכונה.'
          }
        ]
      }
    };
  }

  if (qType === 'boolean') {
    const selected = ans.value;
    const correctVal = Boolean(gradingConfig.correctBoolean);
    const isCorrect = typeof selected === 'boolean' && selected === correctVal;
    const score = isCorrect ? maxPoints : 0;

    return {
      score,
      maxPoints,
      needsManualReview: false,
      details: { isCorrect, selectedValue: selected, correctValue: correctVal },
      report: {
        questionId: question.id,
        title: question.title,
        questionType: qType,
        score,
        maxPoints,
        items: [
          {
            id: 'bool_main',
            label: question.title,
            code: question.code_snippet || '',
            score,
            maxPoints,
            status: isCorrect ? 'correct' : 'wrong',
            studentAnswerDisplay: selected === true ? 'נכון (True)' : selected === false ? 'לא נכון (False)' : '(לא נבחר)',
            correctAnswerDisplay: correctVal ? 'נכון (True)' : 'לא נכון (False)',
            explanation: gradingConfig.explanation || '',
            feedback: isCorrect ? 'תשובה נכונה!' : 'תשובה שגויה.'
          }
        ]
      }
    };
  }

  return {
    score: 0,
    maxPoints,
    needsManualReview: false,
    details: { error: 'Unsupported question type: ' + qType },
    report: {
      questionId: question.id,
      title: question.title,
      questionType: qType,
      score: 0,
      maxPoints,
      items: []
    }
  };
}

/**
 * Grades an entire exam attempt across all questions and sections.
 * Returns { autoScore, totalScore, sectionScores, questionDetails, fullReport, needsManualReview }
 */
async function gradeExamAttempt(questions, answersMap, manualScoreAdjust = 0, examVersion = 1) {
  let autoScore = 0;
  let needsManualReview = false;
  const sectionScores = {};
  const questionDetails = {};
  const fullReport = [];

  for (const q of questions) {
    const qAns = answersMap[q.id] || answersMap[String(q.id)] || {};
    const qResult = await gradeQuestion(q, qAns, examVersion);

    autoScore += qResult.score;
    if (qResult.needsManualReview) {
      needsManualReview = true;
    }

    const secId = q.section_id || 'default';
    if (!sectionScores[secId]) {
      sectionScores[secId] = { score: 0, maxPoints: 0 };
    }
    sectionScores[secId].score = Math.round((sectionScores[secId].score + qResult.score) * 100) / 100;
    sectionScores[secId].maxPoints = Math.round((sectionScores[secId].maxPoints + qResult.maxPoints) * 100) / 100;

    questionDetails[q.id] = {
      questionId: q.id,
      title: q.title,
      sectionId: secId,
      questionType: q.question_type,
      score: qResult.score,
      maxPoints: qResult.maxPoints,
      needsManualReview: qResult.needsManualReview,
      details: qResult.details,
      report: qResult.report
    };

    if (qResult.report) {
      fullReport.push({
        ...qResult.report,
        sectionId: secId
      });
    }
  }

  autoScore = Math.round(autoScore * 100) / 100;
  const totalScore = Math.max(0, Math.min(100, Math.round((autoScore + Number(manualScoreAdjust || 0)) * 100) / 100));

  return {
    autoScore,
    totalScore,
    sectionScores,
    questionDetails,
    fullReport,
    needsManualReview
  };
}

module.exports = {
  evaluateWithMinorPenalty,
  gradeQuestion,
  gradeExamAttempt
};
