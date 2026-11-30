const fs = require('fs');
const path = require('path');
const { db } = require('../db/database');

const SHORTCUTS_DIR_NAME = 'אייקונים למבחנים';
const SHORTCUTS_DIR_PATH = path.join(__dirname, '..', SHORTCUTS_DIR_NAME);

function sanitizeFilename(title, fallbackId) {
  const cleaned = String(title || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || `מבחן ${fallbackId}`;
}

/**
 * Synchronizes the "אייקונים למבחנים" folder so that every exam in the database
 * has its own named Windows shortcut (.url) that launches a fresh exam session.
 * If the user manually renamed a .url file in Windows Explorer, preserves their custom filename
 * unless forceUpdateExamId is passed (when renaming the exam inside the Teacher UI).
 */
function syncExamShortcuts(forceUpdateExamId = null) {
  try {
    const port = parseInt(process.env.PORT || '3000', 10);
    if (!fs.existsSync(SHORTCUTS_DIR_PATH)) {
      fs.mkdirSync(SHORTCUTS_DIR_PATH, { recursive: true });
    }

    const exams = db.prepare('SELECT id, title FROM exams ORDER BY id ASC').all();
    const validExamIds = new Set(exams.map((e) => e.id));

    // Map existing .url files by examId found inside their URL=... line
    const existingByExamId = new Map();
    for (const file of fs.readdirSync(SHORTCUTS_DIR_PATH)) {
      if (!file.endsWith('.url')) continue;
      const fullPath = path.join(SHORTCUTS_DIR_PATH, file);
      try {
        const raw = fs.readFileSync(fullPath, 'utf8');
        const m = raw.match(/[?&]exam=(\d+)/i);
        if (m) {
          const exId = parseInt(m[1], 10);
          if (!validExamIds.has(exId)) {
            // Exam was deleted -> remove its shortcut
            fs.unlinkSync(fullPath);
          } else {
            existingByExamId.set(exId, file);
          }
        }
      } catch (_) {}
    }

    const usedNames = new Set();
    const activeFiles = [];

    for (const exam of exams) {
      let existingFile = existingByExamId.get(exam.id);
      const shouldRenameFromTitle = !existingFile || Number(forceUpdateExamId) === Number(exam.id);

      let fileName;
      if (!shouldRenameFromTitle && existingFile) {
        fileName = existingFile;
        usedNames.add(fileName.replace(/\.url$/i, '').toLowerCase());
      } else {
        if (existingFile) {
          try {
            fs.unlinkSync(path.join(SHORTCUTS_DIR_PATH, existingFile));
          } catch (_) {}
        }
        let baseName = sanitizeFilename(exam.title, exam.id);
        if (usedNames.has(baseName.toLowerCase())) {
          baseName = `${baseName} (${exam.id})`;
        }
        usedNames.add(baseName.toLowerCase());
        fileName = `${baseName}.url`;
      }

      const filePath = path.join(SHORTCUTS_DIR_PATH, fileName);
      const targetUrl = `http://localhost:${port}/?exam=${exam.id}&new=1`;
      const content = [
        '[InternetShortcut]',
        `URL=${targetUrl}`,
        'IconIndex=13',
        'IconFile=C:\\Windows\\System32\\shell32.dll',
        ''
      ].join('\r\n');

      fs.writeFileSync(filePath, content, 'utf8');
      activeFiles.push(fileName);
    }

    return {
      dirPath: SHORTCUTS_DIR_PATH,
      count: activeFiles.length,
      files: activeFiles
    };
  } catch (err) {
    console.warn('Could not sync exam shortcuts:', err.message);
    return { dirPath: SHORTCUTS_DIR_PATH, count: 0, files: [] };
  }
}

module.exports = {
  SHORTCUTS_DIR_NAME,
  SHORTCUTS_DIR_PATH,
  syncExamShortcuts
};
