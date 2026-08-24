const express = require('express');
const db = require('../db');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [employeeRows] = await db.execute('SELECT COUNT(*) AS totalEmployees, COUNT(DISTINCT department) AS totalDepartments FROM employees');
    const [payrollRows] = await db.execute('SELECT COALESCE(SUM(final_salary), 0) AS totalPayroll, COALESCE(AVG(final_salary), 0) AS averagePayroll FROM payroll');
    const [attendanceRows] = await db.execute(`
      SELECT COUNT(*) AS totalAttendance,
             SUM(status = 'Present') AS presentCount,
             SUM(status = 'Absent') AS absentCount
      FROM attendance`);
    const [leaveRows] = await db.execute(`
      SELECT SUM(status = 'Approved') AS approvedLeave,
             SUM(status = 'Pending') AS pendingLeave,
             SUM(status = 'Denied') AS deniedLeave
      FROM leave_requests`);
    const [reviewRows] = await db.execute('SELECT COUNT(*) AS totalReviews, COALESCE(AVG(rating), 0) AS averageRating FROM employee_reviews');
    const [recentReviews] = await db.execute(`
      SELECT r.review_id AS reviewId, r.employee_id AS employeeId, e.name AS employeeName,
             e.department, r.rating, r.review_text AS reviewText, r.created_at AS createdAt
      FROM employee_reviews r JOIN employees e ON e.employee_id = r.employee_id
      ORDER BY r.created_at DESC, r.review_id DESC LIMIT 5`);
    const [departmentPerformance] = await db.execute(`
      SELECT e.department,
             COUNT(DISTINCT e.employee_id) AS employees,
             ROUND(AVG(r.rating), 1) AS averageRating,
             ROUND(COALESCE(AVG(r.rating), 0) / 5 * 100) AS performancePercent
      FROM employees e
      LEFT JOIN employee_reviews r ON r.employee_id = e.employee_id
      WHERE e.department IS NOT NULL
      GROUP BY e.department
      ORDER BY performancePercent DESC, e.department
      LIMIT 6`);

    const employees = employeeRows[0] || {};
    const payroll = payrollRows[0] || {};
    const attendance = attendanceRows[0] || {};
    const leave = leaveRows[0] || {};
    const reviews = reviewRows[0] || {};
    const totalAttendance = Number(attendance.totalAttendance || 0);
    const presentCount = Number(attendance.presentCount || 0);
    const attendanceRate = totalAttendance ? (presentCount / totalAttendance) * 100 : 0;

    res.json({
      success: true,
      data: {
        totalEmployees: Number(employees.totalEmployees || 0),
        totalDepartments: Number(employees.totalDepartments || 0),
        totalPayroll: Number(payroll.totalPayroll || 0),
        averagePayroll: Number(payroll.averagePayroll || 0),
        totalAttendance,
        presentCount,
        absentCount: Number(attendance.absentCount || 0),
        attendanceRate: Number(attendanceRate.toFixed(1)),
        approvedLeave: Number(leave.approvedLeave || 0),
        pendingLeave: Number(leave.pendingLeave || 0),
        deniedLeave: Number(leave.deniedLeave || 0),
        totalReviews: Number(reviews.totalReviews || 0),
        averageRating: Number(Number(reviews.averageRating || 0).toFixed(1)),
        recentReviews,
        departmentPerformance
      }
    });
  } catch (error) { next(error); }
});

module.exports = router;
