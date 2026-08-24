const express = require('express');
const db = require('../db');
const router = express.Router();

const attendanceSelect = `
  SELECT a.id, a.employee_id AS employeeId, e.name AS employeeName,
         e.position, e.department, a.date, a.status
  FROM attendance a JOIN employees e ON e.employee_id = a.employee_id`;

async function employeeExists(employeeId) {
  const [rows] = await db.execute('SELECT employee_id FROM employees WHERE employee_id = ?', [employeeId]);
  return rows.length > 0;
}

function validate(body) {
  const employeeId = Number(body.employeeId);
  const date = String(body.date || '').trim();
  const status = String(body.status || '').trim();
  if (!Number.isInteger(employeeId) || employeeId <= 0) return { error: 'A valid employee is required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Date is required in YYYY-MM-DD format.' };
  if (!['Present', 'Absent'].includes(status)) return { error: 'Status must be Present or Absent.' };
  return { value: { employeeId, date, status } };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${attendanceSelect} ORDER BY a.date DESC, a.employee_id`);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/employee/:employeeId', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${attendanceSelect} WHERE a.employee_id = ? ORDER BY a.date`, [req.params.employeeId]);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${attendanceSelect} WHERE a.id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Attendance record not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('INSERT INTO attendance (employee_id, date, status) VALUES (?, ?, ?)', [v.value.employeeId, v.value.date, v.value.status]);
    const [rows] = await db.execute(`${attendanceSelect} WHERE a.id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('UPDATE attendance SET employee_id = ?, date = ?, status = ? WHERE id = ?', [v.value.employeeId, v.value.date, v.value.status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Attendance record not found.' });
    const [rows] = await db.execute(`${attendanceSelect} WHERE a.id = ?`, [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM attendance WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Attendance record not found.' });
    res.json({ success: true, data: { id: Number(req.params.id), deleted: true } });
  } catch (error) { next(error); }
});

module.exports = router;
