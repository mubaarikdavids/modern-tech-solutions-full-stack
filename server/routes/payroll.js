const express = require('express');
const db = require('../db');
const router = express.Router();

const payrollSelect = `
  SELECT p.id, p.employee_id AS employeeId, e.name AS employeeName,
         e.position, e.department, e.salary AS baseSalary,
         p.hours_worked AS hoursWorked, p.leave_deductions AS leaveDeductions,
         p.final_salary AS finalSalary
  FROM payroll p JOIN employees e ON e.employee_id = p.employee_id`;

async function employeeExists(employeeId) {
  const [rows] = await db.execute('SELECT employee_id FROM employees WHERE employee_id = ?', [employeeId]);
  return rows.length > 0;
}

function validate(body) {
  const employeeId = Number(body.employeeId);
  const hoursWorked = Number(body.hoursWorked);
  const leaveDeductions = Number(body.leaveDeductions);
  const finalSalary = Number(body.finalSalary);
  if (!Number.isInteger(employeeId) || employeeId <= 0) return { error: 'A valid employee is required.' };
  if (!Number.isFinite(hoursWorked) || hoursWorked < 0) return { error: 'Hours worked must be a valid non-negative number.' };
  if (!Number.isFinite(leaveDeductions) || leaveDeductions < 0) return { error: 'Leave deductions must be a valid non-negative number.' };
  if (!Number.isFinite(finalSalary) || finalSalary < 0) return { error: 'Final salary must be a valid non-negative number.' };
  return { value: { employeeId, hoursWorked, leaveDeductions, finalSalary } };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${payrollSelect} ORDER BY p.employee_id`);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/employee/:employeeId', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${payrollSelect} WHERE p.employee_id = ? ORDER BY p.id DESC`, [req.params.employeeId]);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${payrollSelect} WHERE p.id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('INSERT INTO payroll (employee_id, hours_worked, leave_deductions, final_salary) VALUES (?, ?, ?, ?)', [v.value.employeeId, v.value.hoursWorked, v.value.leaveDeductions, v.value.finalSalary]);
    const [rows] = await db.execute(`${payrollSelect} WHERE p.id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('UPDATE payroll SET employee_id = ?, hours_worked = ?, leave_deductions = ?, final_salary = ? WHERE id = ?', [v.value.employeeId, v.value.hoursWorked, v.value.leaveDeductions, v.value.finalSalary, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    const [rows] = await db.execute(`${payrollSelect} WHERE p.id = ?`, [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM payroll WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    res.json({ success: true, data: { id: Number(req.params.id), deleted: true } });
  } catch (error) { next(error); }
});

module.exports = router;
