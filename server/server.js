const path = require('path');
const express = require('express');
require('dotenv').config();

const db = require('./db');
const employeesRouter = require('./routes/employees');
const attendanceRouter = require('./routes/attendance');
const leaveRouter = require('./routes/leave');
const payrollRouter = require('./routes/payroll');
const reviewsRouter = require('./routes/reviews');
const dashboardRouter = require('./routes/dashboard');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ success: true, data: { status: 'ok', database: 'connected' } });
  } catch (error) {
    console.error('Health check database error:', error.message);
    res.status(503).json({ success: false, message: 'Server is running but the database is unavailable.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const adminUsername = process.env.ADMIN_USERNAME || 'Modtech';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Tech150';
  if (username === adminUsername && password === adminPassword) {
    return res.json({ success: true, data: { username: adminUsername, role: 'HR Administrator' } });
  }
  return res.status(401).json({ success: false, message: 'Incorrect username or password.' });
});

app.use('/api/employees', employeesRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/leave', leaveRouter);
app.use('/api/payroll', payrollRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/dashboard', dashboardRouter);

const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));
app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

app.use((error, req, res, next) => {
  console.error('Unhandled server error:', error);
  res.status(500).json({ success: false, message: 'An unexpected server error occurred.' });
});

app.listen(PORT, () => {
  console.log(`ModernTech HR running at http://localhost:${PORT}`);
});
