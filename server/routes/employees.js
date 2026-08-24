const express = require('express');
const db = require('../db');

const router = express.Router();
const employeeSelect = `
  SELECT employee_id AS employeeId, name, position, department, salary,
         employment_history AS employmentHistory, contact
  FROM employees`;

function validateEmployee(body) {
  const name = String(body.name || '').trim();
  const position = String(body.position || '').trim();
  const department = String(body.department || '').trim();
  const employmentHistory = String(body.employmentHistory || '').trim();
  const contact = String(body.contact || '').trim();
  const salary = Number(body.salary);

  if (!name) return { error: 'Employee name is required.' };
  if (!Number.isFinite(salary) || salary < 0) return { error: 'Salary must be a valid non-negative number.' };
  if (contact && contact.length > 100) return { error: 'Contact must be 100 characters or fewer.' };
  return { value: { name, position: position || null, department: department || null, salary, employmentHistory: employmentHistory || null, contact: contact || null } };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${employeeSelect} ORDER BY employee_id`);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${employeeSelect} WHERE employee_id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Employee not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const validation = validateEmployee(req.body || {});
  if (validation.error) return res.status(400).json({ success: false, message: validation.error });
  const e = validation.value;
  try {
    const [result] = await db.execute(
      `INSERT INTO employees (name, position, department, salary, employment_history, contact)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [e.name, e.position, e.department, e.salary, e.employmentHistory, e.contact]
    );
    const [rows] = await db.execute(`${employeeSelect} WHERE employee_id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  const validation = validateEmployee(req.body || {});
  if (validation.error) return res.status(400).json({ success: false, message: validation.error });
  const e = validation.value;
  try {
    const [result] = await db.execute(
      `UPDATE employees SET name = ?, position = ?, department = ?, salary = ?, employment_history = ?, contact = ?
       WHERE employee_id = ?`,
      [e.name, e.position, e.department, e.salary, e.employmentHistory, e.contact, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Employee not found.' });
    const [rows] = await db.execute(`${employeeSelect} WHERE employee_id = ?`, [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.execute('SELECT employee_id FROM employees WHERE employee_id = ?', [req.params.id]);
    if (!existing.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    await connection.execute('DELETE FROM attendance WHERE employee_id = ?', [req.params.id]);
    await connection.execute('DELETE FROM leave_requests WHERE employee_id = ?', [req.params.id]);
    await connection.execute('DELETE FROM payroll WHERE employee_id = ?', [req.params.id]);
    await connection.execute('DELETE FROM employee_reviews WHERE employee_id = ?', [req.params.id]);
    await connection.execute('DELETE FROM employees WHERE employee_id = ?', [req.params.id]);
    await connection.commit();
    res.json({ success: true, data: { employeeId: Number(req.params.id), deleted: true } });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

module.exports = router;
