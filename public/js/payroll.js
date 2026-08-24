const { request, formatMoney, escapeHtml } = ModernTechAPI;
let payrollRecords = [];

function setSummary(records) {
  const total = records.reduce((sum, row) => sum + Number(row.finalSalary || 0), 0);
  const average = records.length ? total / records.length : 0;
  const leaves = records.reduce((sum, row) => sum + Number(row.leaveDeductions || 0), 0);
  document.getElementById('totalPayroll').textContent = formatMoney(total);
  document.getElementById('averageSalary').textContent = formatMoney(average);
  document.getElementById('totalLeaves').textContent = `${leaves} days`;
}

function getDeduction(record) {
  return Math.max(0, Number(record.baseSalary || 0) - Number(record.finalSalary || 0));
}

function createPayslipText(record) {
  return [
    'ModernTech Solutions', 'HR Payroll Payslip', '------------------------',
    `Employee: ${record.employeeName}`, `Employee ID: ${record.employeeId}`,
    `Position: ${record.position || 'N/A'}`, `Department: ${record.department || 'N/A'}`,
    `Hours Worked: ${record.hoursWorked}`, `Leave Deductions: ${record.leaveDeductions} days`,
    `Gross Salary: ${formatMoney(record.baseSalary)}`, `Recorded Deduction: ${formatMoney(getDeduction(record))}`,
    `Net Pay: ${formatMoney(record.finalSalary)}`, '------------------------',
    'This digital payslip was generated from live ModernTech HR database records.'
  ].join('\n');
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'application/msword' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = filename; document.body.appendChild(link); link.click();
  URL.revokeObjectURL(link.href); link.remove();
}
function generatePayslip(record) { downloadTextFile(`payslip-${record.employeeId}-${record.employeeName.replace(/\s+/g, '-').toLowerCase()}.doc`, createPayslipText(record)); }
function generatePayrollSummary(records) {
  const lines = records.flatMap(record => [
    `${record.employeeName} (#${record.employeeId})`, `  Hours Worked: ${record.hoursWorked}`,
    `  Leave Deductions: ${record.leaveDeductions} days`, `  Gross Salary: ${formatMoney(record.baseSalary)}`,
    `  Deduction: ${formatMoney(getDeduction(record))}`, `  Net Pay: ${formatMoney(record.finalSalary)}`, ''
  ]);
  downloadTextFile('ModernTech-payroll-summary.doc', ['ModernTech Payroll Summary', '=========================', '', ...lines].join('\n'));
}

function renderPayrollTable(records) {
  const body = document.getElementById('payrollBody');
  if (!records.length) { body.innerHTML = '<tr><td colspan="7" class="loading-row">No payroll records found.</td></tr>'; return; }
  body.innerHTML = records.map(record => `<tr>
    <td data-label="Employee">${escapeHtml(record.employeeName)} <small style="color:#94a3b8;">#${record.employeeId}</small></td>
    <td data-label="Hours">${record.hoursWorked}</td><td data-label="Leaves">${record.leaveDeductions}</td>
    <td data-label="Gross">${formatMoney(record.baseSalary)}</td><td data-label="Deduction" class="deduction-value">${formatMoney(getDeduction(record))}</td>
    <td data-label="Net Pay">${formatMoney(record.finalSalary)}</td><td data-label="Action"><button class="text-button" data-id="${record.id}">Generate</button></td>
  </tr>`).join('');
}

async function loadPayrollData() {
  try {
    payrollRecords = await request('/api/payroll'); setSummary(payrollRecords); renderPayrollTable(payrollRecords);
  } catch (error) {
    document.getElementById('payrollBody').innerHTML = `<tr><td colspan="7" class="error-row">Unable to load payroll: ${escapeHtml(error.message)}</td></tr>`;
  }
}

document.getElementById('payrollBody').addEventListener('click', e => {
  const button = e.target.closest('.text-button[data-id]'); if (!button) return;
  const record = payrollRecords.find(r => r.id === Number(button.dataset.id)); if (record) generatePayslip(record);
});
document.getElementById('generateOne').addEventListener('click', () => { if (payrollRecords.length) generatePayslip(payrollRecords[0]); else alert('No payroll records are available.'); });
document.getElementById('downloadAll').addEventListener('click', () => { if (payrollRecords.length) generatePayrollSummary(payrollRecords); else alert('No payroll records are available.'); });

const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');
document.getElementById('menuToggle')?.addEventListener('click', () => { sidebar?.classList.add('show'); overlay?.classList.add('show'); });
document.getElementById('closeSidebar')?.addEventListener('click', () => { sidebar?.classList.remove('show'); overlay?.classList.remove('show'); });
overlay?.addEventListener('click', () => { sidebar?.classList.remove('show'); overlay.classList.remove('show'); });

loadPayrollData();
