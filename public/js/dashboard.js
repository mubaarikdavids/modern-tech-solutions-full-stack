const { request, escapeHtml, formatMoney } = ModernTechAPI;

function compactMoney(value) {
  const amount = Number(value || 0);
  if (amount >= 1_000_000) return `R${(amount / 1_000_000).toFixed(1)}m`;
  if (amount >= 1_000) return `R${Math.round(amount / 1_000)}k`;
  return formatMoney(amount);
}

async function loadDashboard() {
  try {
    const data = await request('/api/dashboard');
    document.getElementById('heroAttendance').textContent = `${data.attendanceRate.toFixed(1)}%`;
    document.getElementById('heroPulse').textContent = `${data.averageRating.toFixed(1)}/5`;
    document.getElementById('heroEmployees').textContent = data.totalEmployees;
    document.getElementById('totalEmployees').textContent = data.totalEmployees;
    document.getElementById('departmentCount').textContent = `${data.totalDepartments} active departments`;
    document.getElementById('averageRating').textContent = `${data.averageRating.toFixed(1)}/5`;
    document.getElementById('reviewCount').textContent = `${data.totalReviews} performance reviews`;
    document.getElementById('pendingLeave').textContent = data.pendingLeave;
    document.getElementById('totalPayroll').textContent = compactMoney(data.totalPayroll);

    const performance = document.getElementById('departmentPerformance');
    performance.innerHTML = data.departmentPerformance.length
      ? data.departmentPerformance.map(item => {
          const percent = Math.max(0, Math.min(100, Number(item.performancePercent || 0)));
          return `<div class="progress-item"><div class="row-label"><span>${escapeHtml(item.department)}</span><strong>${percent}%</strong></div><div class="bar"><span style="width:${percent}%"></span></div></div>`;
        }).join('')
      : '<p class="small-label">Add performance ratings to see department performance.</p>';

    const reviews = document.getElementById('recentReviews');
    reviews.innerHTML = data.recentReviews.length
      ? data.recentReviews.map(review => `<div class="review-item"><div><strong>${escapeHtml(review.employeeName)}</strong><p>“${escapeHtml(review.reviewText)}”</p></div><span class="pill">${Number(review.rating).toFixed(1)}</span></div>`).join('')
      : '<p class="small-label">No performance reviews have been recorded yet.</p>';
  } catch (error) {
    const box = document.getElementById('dashboardError');
    box.textContent = `Unable to load dashboard data: ${error.message}`;
    box.style.display = 'block';
  }
}

function summaryRow(label, value) {
  return new docx.TableRow({ children: [bodyCell(label, true), bodyCell(String(value))] });
}
function headerCell(value) {
  return new docx.TableCell({ children: [new docx.Paragraph({ children: [new docx.TextRun({ text: String(value), bold: true })] })] });
}
function bodyCell(value, bold = false) {
  return new docx.TableCell({ children: [new docx.Paragraph({ children: [new docx.TextRun({ text: String(value ?? ''), bold })] })] });
}

async function createReport() {
  const button = document.getElementById('createReportBtn');
  button.disabled = true;
  button.textContent = 'Creating report…';
  try {
    const [employees, attendance, payroll, dashboard] = await Promise.all([
      request('/api/employees'), request('/api/attendance'), request('/api/payroll'), request('/api/dashboard')
    ]);
    const attendanceMap = new Map();
    attendance.forEach(row => {
      const existing = attendanceMap.get(row.employeeId) || { present: 0, absent: 0 };
      if (row.status === 'Present') existing.present += 1; else existing.absent += 1;
      attendanceMap.set(row.employeeId, existing);
    });
    const payrollMap = new Map(payroll.map(row => [row.employeeId, row]));
    const departmentCounts = employees.reduce((acc, employee) => {
      const department = employee.department || 'Unassigned';
      acc[department] = (acc[department] || 0) + 1;
      return acc;
    }, {});

    const summaryTable = new docx.Table({ width: { size: 100, type: docx.WidthType.PERCENTAGE }, rows: [
      summaryRow('Total Employees', dashboard.totalEmployees), summaryRow('Departments', dashboard.totalDepartments),
      summaryRow('Total Payroll', formatMoney(dashboard.totalPayroll)), summaryRow('Attendance Rate', `${dashboard.attendanceRate}%`),
      summaryRow('Average Performance Rating', `${dashboard.averageRating}/5`), summaryRow('Pending Leave Requests', dashboard.pendingLeave)
    ]});
    const departmentRows = [new docx.TableRow({ children: [headerCell('Department'), headerCell('Employees')] })];
    Object.entries(departmentCounts).forEach(([department, count]) => departmentRows.push(new docx.TableRow({ children: [bodyCell(department), bodyCell(count)] })));
    const employeeRows = [new docx.TableRow({ children: ['Employee','Department','Position','Base Salary','Final Salary','Present','Absent'].map(headerCell) })];
    employees.forEach(employee => {
      const pay = payrollMap.get(employee.employeeId);
      const att = attendanceMap.get(employee.employeeId) || { present: 0, absent: 0 };
      employeeRows.push(new docx.TableRow({ children: [
        bodyCell(employee.name), bodyCell(employee.department || ''), bodyCell(employee.position || ''), bodyCell(formatMoney(employee.salary)),
        bodyCell(pay ? formatMoney(pay.finalSalary) : 'No payroll record'), bodyCell(att.present), bodyCell(att.absent)
      ] }));
    });

    const documentFile = new docx.Document({ sections: [{ children: [
      new docx.Paragraph({ heading: docx.HeadingLevel.TITLE, children: [new docx.TextRun({ text: 'ModernTech Company Overview Report', bold: true })] }),
      new docx.Paragraph({ children: [new docx.TextRun({ text: `Generated: ${new Date().toLocaleDateString('en-ZA')}`, italics: true })] }),
      new docx.Paragraph({ heading: docx.HeadingLevel.HEADING_1, text: 'Company Summary' }), summaryTable,
      new docx.Paragraph({ heading: docx.HeadingLevel.HEADING_1, text: 'Department Breakdown' }),
      new docx.Table({ width: { size: 65, type: docx.WidthType.PERCENTAGE }, rows: departmentRows }),
      new docx.Paragraph({ heading: docx.HeadingLevel.HEADING_1, text: 'Employee Overview' }),
      new docx.Table({ width: { size: 100, type: docx.WidthType.PERCENTAGE }, rows: employeeRows }),
      new docx.Paragraph({ children: [new docx.TextRun({ text: 'Generated by ModernTech HR Central Portal', italics: true })] })
    ] }] });
    const blob = await docx.Packer.toBlob(documentFile);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'ModernTech-HR-Report.docx'; document.body.appendChild(link); link.click(); link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    alert(`Unable to create report: ${error.message}`);
  } finally {
    button.disabled = false;
    button.textContent = '+ Create report';
  }
}

document.getElementById('createReportBtn').addEventListener('click', createReport);
loadDashboard();
