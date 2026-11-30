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
 */
function syncExamShortcuts() {
  try {
    const port = parseInt(process.env.PORT || '3000', 10);
    if (!fs.existsSync(SHORTCUTS_DIR_PATH)) {
      fs.mkdirSync(SHORTCUTS_DIR_PATH, { recursive: true });
    }

    const exams = db.prepare('SELECT id, title FROM exams ORDER BY id ASC').all();
    const expectedFiles = new Set();
    const usedNames = new Set();

    for (const exam of exams) {
      let baseName = sanitizeFilename(exam.title, exam.id);
      if (usedNames.has(baseName.toLowerCase())) {
        baseName = `${baseName} (${exam.id})`;
      }
      usedNames.add(baseName.toLowerCase());

      const fileName = `${baseName}.url`;
      expectedFiles.add(fileName);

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
    }

    // Remove stale .url files if an exam was renamed or deleted
    const existingFiles = fs.readdirSync(SHORTCUTS_DIR_PATH);
    for (const file of existingFiles) {
      if (file.endsWith('.url') && !expectedFiles.has(file)) {
        try {
          fs.unlinkSync(path.join(SHORTCUTS_DIR_PATH, file));
        } catch (_) {}
      }
    }

    return {
      dirPath: SHORTCUTS_DIR_PATH,
      count: expectedFiles.size,
      files: Array.from(expectedFiles)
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
