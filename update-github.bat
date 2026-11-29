@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   Updating GitHub Repository: hillelezra/python-exam-system
echo ============================================================

:: Ensure Git trusts this folder (especially on Google Drive G:\)
git config --global --add safe.directory "*" >nul 2>&1

:: Export current exams and questions from SQLite to db/exams-backup.json before committing
node -e "try { const { db } = require('./db/database'); const fs = require('fs'); const exams = db.prepare('SELECT * FROM exams').all().map(e => ({ ...e, questions: db.prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC').all(e.id) })); fs.writeFileSync('./db/exams-backup.json', JSON.stringify(exams, null, 2), 'utf8'); console.log('✓ גיבוי מאגר המבחנים נשמר לקובץ db/exams-backup.json'); } catch (e) {}"

git add -A

git diff --cached --quiet
if %ERRORLEVEL% EQU 0 (
    echo.
    echo ℹ️ אין שינויים חדשים להעלאה - הכל כבר מעודכן ב-GitHub!
) else (
    git commit -m "Auto update from local folder (%date% %time%)"
    git push origin main
    if %ERRORLEVEL% EQU 0 (
        echo.
        echo ✅ כל השינויים ומאגר המבחנים הועלו בהצלחה ל-GitHub!
        echo 🔗 https://github.com/hillelezra/python-exam-system
    ) else (
        echo.
        echo ❌ אירעה שגיאה בהעלאה ל-GitHub. בדקו את החיבור לאינטרנט.
    )
)

echo.
pause
