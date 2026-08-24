const express = require('express');
const db = require('../db');
const router = express.Router();

const reviewSelect = `
  SELECT r.review_id AS reviewId, r.employee_id AS employeeId,
         e.name AS employeeName, e.position, e.department,
         r.rating, r.review_text AS reviewText, r.created_at AS createdAt
  FROM employee_reviews r JOIN employees e ON e.employee_id = r.employee_id`;

async function employeeExists(employeeId) {
  const [rows] = await db.execute('SELECT employee_id FROM employees WHERE employee_id = ?', [employeeId]);
  return rows.length > 0;
}

function validate(body) {
  const employeeId = Number(body.employeeId);
  const rating = Number(body.rating);
  const reviewText = String(body.reviewText || '').trim();
  if (!Number.isInteger(employeeId) || employeeId <= 0) return { error: 'A valid employee is required.' };
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return { error: 'Rating must be between 1 and 5.' };
  if (!reviewText) return { error: 'Performance feedback is required.' };
  if (reviewText.length > 5000) return { error: 'Performance feedback is too long.' };
  return { value: { employeeId, rating: Math.round(rating * 10) / 10, reviewText } };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${reviewSelect} ORDER BY r.created_at DESC, r.review_id DESC`);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/summary/overview', async (req, res, next) => {
  try {
    const [[totals]] = await db.execute(`
      SELECT COUNT(*) AS totalReviews, COALESCE(AVG(rating), 0) AS averageRating
      FROM employee_reviews`);
    const [leaders] = await db.execute(`
      SELECT e.employee_id AS employeeId, e.name, COUNT(r.review_id) AS reviewCount,
             ROUND(AVG(r.rating), 1) AS averageRating
      FROM employees e
      JOIN employee_reviews r ON r.employee_id = e.employee_id
      GROUP BY e.employee_id, e.name
      ORDER BY averageRating DESC, reviewCount DESC, e.name
      LIMIT 5`);
    res.json({ success: true, data: { ...totals, leaders } });
  } catch (error) { next(error); }
});

router.get('/employee/:employeeId', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${reviewSelect} WHERE r.employee_id = ? ORDER BY r.created_at DESC`, [req.params.employeeId]);
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${reviewSelect} WHERE r.review_id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Performance rating not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('INSERT INTO employee_reviews (employee_id, rating, review_text) VALUES (?, ?, ?)', [v.value.employeeId, v.value.rating, v.value.reviewText]);
    const [rows] = await db.execute(`${reviewSelect} WHERE r.review_id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.put('/:id', async (req, res, next) => {
  const v = validate(req.body || {});
  if (v.error) return res.status(400).json({ success: false, message: v.error });
  try {
    if (!(await employeeExists(v.value.employeeId))) return res.status(400).json({ success: false, message: 'Employee does not exist.' });
    const [result] = await db.execute('UPDATE employee_reviews SET employee_id = ?, rating = ?, review_text = ? WHERE review_id = ?', [v.value.employeeId, v.value.rating, v.value.reviewText, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Performance rating not found.' });
    const [rows] = await db.execute(`${reviewSelect} WHERE r.review_id = ?`, [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM employee_reviews WHERE review_id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Performance rating not found.' });
    res.json({ success: true, data: { reviewId: Number(req.params.id), deleted: true } });
  } catch (error) { next(error); }
});

module.exports = router;
