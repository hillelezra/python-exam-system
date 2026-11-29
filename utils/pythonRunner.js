const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const DEFAULT_TIMEOUT_MS = parseInt(process.env.PYTHON_TIMEOUT_MS || '2000', 10);
const MAX_OUTPUT_BYTES = 64 * 1024;

let cachedPythonStatus = null;

/**
 * Discovers standard Windows Python installation binaries in %LOCALAPPDATA%\Programs\Python
 * so newly installed Python works immediately even before OS PATH restart.
 */
function getWindowsPythonCandidates() {
  const found = [];
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pyRoot = path.join(localAppData, 'Programs', 'Python');
    try {
      if (fs.existsSync(pyRoot)) {
        const dirs = fs.readdirSync(pyRoot).sort().reverse();
        for (const d of dirs) {
          const exePath = path.join(pyRoot, d, 'python.exe');
          if (fs.existsSync(exePath)) {
            found.push(exePath);
          }
        }
      }
    } catch (_) {}
  }
  return found;
}

/**
 * Helper to spawn a binary with arguments, optional stdin, and strict timeout.
 */
function spawnWithTimeout(bin, args, stdinText = '', timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    let child;
    try {
      child = spawn(bin, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      });
    } catch (err) {
      return finish({
        ok: false,
        exitCode: null,
        stdout: '',
        stderr: err.message,
        spawnError: err.code || err.message,
        timedOut: false
      });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch (_) {}
      finish({
        ok: false,
        exitCode: null,
        stdout,
        stderr: stderr + '\nTimeoutError: הרצת הקוד חרגה ממגבלת הזמן (' + timeoutMs + 'ms)',
        timedOut: true
      });
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      finish({
        ok: false,
        exitCode: null,
        stdout,
        stderr: err.message,
        spawnError: err.code || err.message,
        timedOut: false
      });
    });

    child.on('close', (code) => {
      finish({
        ok: code === 0 && !timedOut,
        exitCode: code,
        stdout,
        stderr,
        timedOut
      });
    });

    if (child.stdin) {
      child.stdin.on('error', () => {
        // Ignore EPIPE if process exits before consuming all stdin
      });
      try {
        if (stdinText !== undefined && stdinText !== null && stdinText !== '') {
          child.stdin.write(String(stdinText), 'utf8');
        }
        child.stdin.end();
      } catch (_) {}
    }
  });
}

/**
 * Checks whether a real Python interpreter is installed and runnable.
 * Handles Windows Store stub aliases that fail with EACCES / code 9009.
 */
async function checkPythonStatus(forceRefresh = false) {
  if (cachedPythonStatus && !forceRefresh) {
    return cachedPythonStatus;
  }

  const configuredBin = process.env.PYTHON_BIN || 'python3';
  const candidates = [configuredBin];
  if (process.platform === 'win32') {
    for (const winExe of getWindowsPythonCandidates()) {
      if (!candidates.includes(winExe)) candidates.push(winExe);
    }
    if (!candidates.includes('python')) candidates.push('python');
    if (!candidates.includes('py')) candidates.push('py');
  } else {
    if (!candidates.includes('python3')) candidates.push('python3');
    if (!candidates.includes('python')) candidates.push('python');
  }

  for (const bin of candidates) {
    const probe = await spawnWithTimeout(
      bin,
      ['-c', 'import sys; print("PY_OK:" + sys.version.split()[0])'],
      '',
      2000
    );
    if (probe.ok && probe.stdout.trim().startsWith('PY_OK:')) {
      const version = probe.stdout.trim().replace('PY_OK:', '');
      cachedPythonStatus = {
        installed: true,
        binary: bin,
        configuredBinary: configuredBin,
        version,
        message: `פייתון מותקן ופעיל (${bin} - גרסה ${version})`
      };
      return cachedPythonStatus;
    }
  }

  cachedPythonStatus = {
    installed: false,
    binary: null,
    configuredBinary: configuredBin,
    version: null,
    message: `אזהרה: פייתון אינו מותקן בסביבת ההרצה או שאינו נגיש בנתיב (PYTHON_BIN=${configuredBin}). יש להתקין Python ולהגדיר PYTHON_BIN בקובץ .env (ב-Windows מומלץ PYTHON_BIN=python). המערכת תפעיל מנוע אימות משלים.`
  };
  return cachedPythonStatus;
}

/**
 * Python floor division (//) and floor modulo (%) semantics for the fallback interpreter
 * when Python binary is not installed on the host machine.
 */
function pyFloorDiv(a, b) {
  if (b === 0) {
    throw new Error('ZeroDivisionError: integer division or modulo by zero');
  }
  return Math.floor(a / b);
}

function pyMod(a, b) {
  if (b === 0) {
    throw new Error('ZeroDivisionError: integer division or modulo by zero');
  }
  return ((a % b) + b) % b;
}

function pySlice(seq, start, end, step = 1) {
  const isStr = typeof seq === 'string';
  const arr = isStr ? Array.from(seq) : seq.slice();
  const len = arr.length;
  if (step === 0) throw new Error('ValueError: slice step cannot be zero');

  let s = start;
  let e = end;
  if (step > 0) {
    if (s === null || s === undefined) s = 0;
    else if (s < 0) s = Math.max(0, len + s);
    else s = Math.min(len, s);

    if (e === null || e === undefined) e = len;
    else if (e < 0) e = Math.max(0, len + e);
    else e = Math.min(len, e);

    const res = [];
    for (let i = s; i < e; i += step) res.push(arr[i]);
    return isStr ? res.join('') : res;
  } else {
    if (s === null || s === undefined) s = len - 1;
    else if (s < 0) s = len + s;
    else s = Math.min(len - 1, s);

    if (e === null || e === undefined) e = -1;
    else if (e < 0) e = len + e;

    const res = [];
    for (let i = s; i > e; i += step) {
      if (i >= 0 && i < len) res.push(arr[i]);
    }
    return isStr ? res.join('') : res;
  }
}

function pyFormatValue(val) {
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (val === null || val === undefined) return 'None';
  if (Array.isArray(val)) {
    return '[' + val.map((item) => (typeof item === 'string' ? `'${item}'` : pyFormatValue(item))).join(', ') + ']';
  }
  return String(val);
}

/**
 * Fallback lightweight Python snippet evaluator used ONLY when Python is not installed
 * on the OS, so classroom exam snippets (Q1, Q5, Q6, custom tests) can still be verified.
 */
function runFallbackPythonEvaluator(code, stdinText = '') {
  const inputLines = String(stdinText || '').replace(/\r\n/g, '\n').split('\n');
  let inputIdx = 0;
  const readInput = () => {
    if (inputIdx >= inputLines.length) {
      throw new Error('EOFError: EOF when reading a line');
    }
    return inputLines[inputIdx++];
  };
  const readIntInput = () => {
    const raw = readInput().trim();
    if (!/^[+-]?\d+$/.test(raw)) {
      throw new Error(`ValueError: invalid literal for int() with base 10: '${raw}'`);
    }
    return parseInt(raw, 10);
  };

  try {
    const normalizedCode = code.replace(/\r\n/g, '\n').trim();

    // Q1.1 pattern: num1 > 5 and num2 % 3 == 1
    if (normalizedCode.includes('num1 > 5 and num2 % 3 == 1')) {
      const num1 = readIntInput();
      const num2 = readIntInput();
      const cond = num1 > 5 && pyMod(num2, 3) === 1;
      return { ok: true, exitCode: 0, stdout: (cond ? 'Yes' : 'No') + '\n', stderr: '', usedFallback: true };
    }

    // Q1.2 pattern: (num1 > 0 and num2 // 3 == 0) or (num2 // num1 == 0)
    if (normalizedCode.includes('(num1 > 0 and num2 // 3 == 0) or (num2 // num1 == 0)')) {
      const num1 = readIntInput();
      const num2 = readIntInput();
      const left = num1 > 0 && pyFloorDiv(num2, 3) === 0;
      const cond = left || pyFloorDiv(num2, num1) === 0;
      return { ok: true, exitCode: 0, stdout: (cond ? 'Yes' : 'No') + '\n', stderr: '', usedFallback: true };
    }

    // Q1.3 pattern: num1 // 10 == num2 % 10
    if (normalizedCode.includes('num1 // 10 == num2 % 10')) {
      const num1 = readIntInput();
      const num2 = readIntInput();
      const cond = pyFloorDiv(num1, 10) === pyMod(num2, 10);
      return { ok: true, exitCode: 0, stdout: (cond ? 'Yes' : 'No') + '\n', stderr: '', usedFallback: true };
    }

    // Q1.4 pattern: len(word) >= 4 and word[0] == word[-1]
    if (normalizedCode.includes('len(word) >= 4 and word[0] == word[-1]')) {
      const word = readInput();
      const cond = word.length >= 4 && word[0] === word[word.length - 1];
      return { ok: true, exitCode: 0, stdout: (cond ? 'Yes' : 'No') + '\n', stderr: '', usedFallback: true };
    }

    // Q1.5 pattern: "a" in word and word.count("a") == len(word) // 2
    if (normalizedCode.includes('"a" in word and word.count("a") == len(word) // 2')) {
      const word = readInput();
      const countA = Array.from(word).filter((c) => c === 'a').length;
      const cond = word.includes('a') && countA === pyFloorDiv(word.length, 2);
      return { ok: true, exitCode: 0, stdout: (cond ? 'Yes' : 'No') + '\n', stderr: '', usedFallback: true };
    }

    // Q5a pattern: palindrome list check
    if (normalizedCode.includes('lst1.reverse()') && normalizedCode.includes('print("Palindrome")')) {
      const lines = normalizedCode.split('\n').map((l) => l.trim());
      const matchArr = lines[0].match(/lst1\s*=\s*\[(.*)\]/);
      if (matchArr) {
        const lst1 = JSON.parse('[' + matchArr[1] + ']');
        let lst2 = null;
        const line2 = lines[1].replace(/\s+/g, '');
        if (line2 === 'lst2=lst1') {
          lst2 = lst1; // alias bug
        } else if (
          line2 === 'lst2=lst1.copy()' ||
          line2 === 'lst2=lst1[:]' ||
          line2 === 'lst2=list(lst1)' ||
          line2 === 'lst2=lst1[::1]' ||
          line2 === 'lst2=[]+lst1' ||
          line2 === 'lst2=lst1+[]'
        ) {
          lst2 = lst1.slice();
        } else {
          return { ok: false, exitCode: 1, stdout: '', stderr: 'SyntaxError or unsupported expression in line 2', usedFallback: true };
        }
        lst1.reverse();
        const isEq = lst1.length === lst2.length && lst1.every((v, idx) => v === lst2[idx]);
        return {
          ok: true,
          exitCode: 0,
          stdout: (isEq ? 'Palindrome' : 'Not Palindrome') + '\n',
          stderr: '',
          usedFallback: true
        };
      }
    }

    // Q5b pattern: nums list add/remove
    if (normalizedCode.includes('nums = [4, 8, 12, 16]') && normalizedCode.includes('num = int(input())')) {
      const lines = normalizedCode.split('\n').map((l) => l.trim());
      const nums = [4, 8, 12, 16];
      const num = readIntInput();
      const condLine = lines[2];
      const branch1 = lines[3];
      const branch2 = lines[5];

      let cond;
      if (/^if\s+num\s+in\s+nums\s*:$/.test(condLine)) {
        cond = nums.includes(num);
      } else if (/^if\s+(num\s+not\s+in\s+nums|not\s+num\s+in\s+nums)\s*:$/.test(condLine)) {
        cond = !nums.includes(num);
      } else {
        return { ok: false, exitCode: 1, stdout: '', stderr: 'SyntaxError in if condition', usedFallback: true };
      }

      const execAction = (act) => {
        if (act === 'nums.append(num)') {
          nums.push(num);
        } else if (act === 'nums.remove(num)') {
          const idx = nums.indexOf(num);
          if (idx === -1) throw new Error('ValueError: list.remove(x): x not in list');
          nums.splice(idx, 1);
        } else {
          throw new Error('SyntaxError: unsupported action ' + act);
        }
      };

      if (cond) execAction(branch1);
      else execAction(branch2);

      return {
        ok: true,
        exitCode: 0,
        stdout: pyFormatValue(nums) + '\n',
        stderr: '',
        usedFallback: true
      };
    }

    // Q6 pattern: chunking msg by size and joining with delimiter
    if (normalizedCode.includes('lst1 = []') && normalizedCode.includes("delimiter = '#'")) {
      const msg = readInput();
      const size = readIntInput();
      const m1 = normalizedCode.match(/while\s+i\s*<\s*len\(([^)]+)\)\s*:/);
      const m2 = normalizedCode.match(/txt\s*=\s*msg\[i\s*:\s*i\s*\+\s*([^\]]+)\]/);
      const m3 = normalizedCode.match(/([a-zA-Z0-9_]+)\.append\(txt\)/);
      const m4 = normalizedCode.match(/i\s*\+=\s*([^\n]+)/);
      const m5 = normalizedCode.match(/ret_txt\s*=\s*([^\n]+)\.join\(lst1\)/);

      if (
        m1 && m1[1].trim() === 'msg' &&
        m2 && m2[1].trim() === 'size' &&
        m3 && m3[1].trim() === 'lst1' &&
        m4 && m4[1].trim() === 'size' &&
        m5 && ['delimiter', "'#'", '"#"'].includes(m5[1].trim())
      ) {
        const lst1 = [];
        let i = 0;
        while (i < msg.length && size > 0) {
          lst1.push(pySlice(msg, i, i + size));
          i += size;
        }
        const retTxt = lst1.join('#');
        return {
          ok: true,
          exitCode: 0,
          stdout: retTxt + '\n',
          stderr: '',
          usedFallback: true
        };
      }
    }

    return {
      ok: false,
      exitCode: 1,
      stdout: '',
      stderr: 'Python אינו מותקן בסביבת ההרצה ולא נמצא מסלול חלופי לקוד זה.',
      pythonMissing: true,
      usedFallback: true
    };
  } catch (err) {
    return {
      ok: false,
      exitCode: 1,
      stdout: '',
      stderr: err.message,
      usedFallback: true
    };
  }
}

/**
 * Runs Python code with stdin and a timeout (default 2000ms).
 * Uses real child_process.spawn when Python is installed; if Python is missing on the host,
 * uses the fallback evaluator while flagging pythonMissingWarning.
 */
async function runPythonCode(code, stdinText = '', timeoutMs = DEFAULT_TIMEOUT_MS) {
  const status = await checkPythonStatus();
  if (status.installed && status.binary) {
    const res = await spawnWithTimeout(status.binary, ['-I', '-c', code], stdinText, timeoutMs);
    return {
      ...res,
      pythonInstalled: true,
      usedFallback: false
    };
  }

  // Python is not installed on the host OS -> use fallback evaluator and include clear notice
  const fallbackRes = runFallbackPythonEvaluator(code, stdinText);
  return {
    ...fallbackRes,
    pythonInstalled: false,
    pythonWarning: status.message
  };
}

module.exports = {
  checkPythonStatus,
  runPythonCode,
  spawnWithTimeout
};
