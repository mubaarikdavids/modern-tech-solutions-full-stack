const express = require('express');
const db = require('../db');
const router = express.Router();

const leaveSelect = `
  SELECT l.id, l.employee_id AS employeeId, e.name AS employeeName,
         l.date, l.reason, l.status
  FROM leave_requests l JOIN employees e ON e.employee_id = l.employee_id`;

async function employeeExists(employeeId) {
  const [rows] = await db.execute('SELECT employee_id FROM employees WHERE employee_id = ?', [employeeId]);
  return rows.length > 0;
}

function validate(body) {
  const employeeId = Number(body.employeeId);
  const date = String(body.date || '').trim();
  const reason = String(body.reason || '').trim();
  const status = String(body.status || 'Pending').trim();
  if (!Number.isInteger(employeeId) || employeeId <= 0) return { error: 'A valid employee is required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Date is required in YYYY-MM-DD format.' };
  if (!reason) return { error: 'Leave reason is required.' };
  if (!['Approved', 'Denied', 'Pending'].includes(status)) return { error: 'Status must be Approved, Denied or Pending.' };
  return { value: { employeeId, date, reason, status } };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${leaveSelect} ORDER BY l.date DESC, l.id DESC`);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/employee/:employeeId', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${leaveSelect} WHERE l.employee_id = ? ORDER BY l.date DESC`, [req.params.employeeId]);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${leaveSelect} WHERE l.id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Leave request not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('INSERT INTO leave_requests (employee_id, date, reason, status) VALUES (?, ?, ?, ?)', [v.value.employeeId, v.value.date, v.value.reason, v.value.status]);
    const [rows] = await db.execute(`${leaveSelect} WHERE l.id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('UPDATE leave_requests SET employee_id = ?, date = ?, reason = ?, status = ? WHERE id = ?', [v.value.employeeId, v.value.date, v.value.reason, v.value.status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Leave request not found.' });
    const [rows] = await db.execute(`${leaveSelect} WHERE l.id = ?`, [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM leave_requests WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Leave request not found.' });
    res.json({ success: true, data: { id: Number(req.params.id), deleted: true } });
  } catch (error) { next(error); }
});

module.exports = router;
