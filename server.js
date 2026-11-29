require('dotenv').config();
const path = require('path');
const express = require('express');
const { initDb } = require('./db/database');
const { seedDefaultExamIfNeeded } = require('./db/seed');
const { checkPythonStatus } = require('./utils/pythonRunner');
const studentRoutes = require('./routes/studentRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

initDb();
seedDefaultExamIfNeeded(false);

app.use('/api', studentRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', async (req, res) => {
  const pyStatus = await checkPythonStatus();
  res.json({
    ok: true,
    pythonInstalled: pyStatus.installed,
    pythonMessage: pyStatus.message
  });
});

app.use(express.static(path.join(__dirname, 'public')));

app.get('/teacher', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'teacher.html'));
});

app.get('/exam', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, async () => {
    console.log('============================================================');
    console.log(`🚀 מערכת מבחנים בפייתון רצה בכתובת: http://localhost:${PORT}`);
    console.log(`👩‍🎓 קישור ישיר לתלמיד: http://localhost:${PORT}/?exam=1`);
    console.log(`👨‍🏫 מאגר המבחנים למרצה: http://localhost:${PORT}/teacher.html`);
    const pyStatus = await checkPythonStatus();
    if (pyStatus.installed) {
      console.log(`🐍 ${pyStatus.message}`);
    } else {
      console.warn(`⚠️  ${pyStatus.message}`);
    }
    console.log('============================================================');
  });
}

module.exports = app;
