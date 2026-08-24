const { request, escapeHtml, initials } = ModernTechAPI;
let employees = [];
let attendanceRecords = [];
let leaveRequests = [];
let currentEmployee = null;
let activeYear;
let activeMonth;
let selectedDate = null;

const avatarColors = ['green', 'pink', 'orange', 'blue', 'purple', 'yellow', 'cyan'];

function deriveActiveMonth() {
  const dates = attendanceRecords.map(r => r.date).filter(Boolean).sort();
  const latest = dates[dates.length - 1] || new Date().toISOString().slice(0, 10);
  const [year, month] = latest.split('-').map(Number);
  activeYear = year; activeMonth = month - 1;
}

function recordsForEmployee(employeeId) {
  return attendanceRecords.filter(r => r.employeeId === employeeId);
}
function leaveForEmployee(employeeId) {
  return leaveRequests.filter(r => r.employeeId === employeeId);
}
function monthKey(date) { return String(date || '').slice(0, 7); }
function activeMonthKey() { return `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}`; }

function renderEmployees() {
  const container = document.getElementById('employeeList');
  container.innerHTML = employees.map((employee, index) => `
    <div class="employee ${employee.employeeId === currentEmployee?.employeeId ? 'active' : ''}" data-id="${employee.employeeId}" tabindex="0">
      <div class="employee-avatar ${avatarColors[index % avatarColors.length]}">${initials(employee.name)}</div>
      <div class="employee-info"><h4>${escapeHtml(employee.name)}</h4><p>${escapeHtml(employee.position || 'Employee')}</p></div>
    </div>`).join('');
}

function renderStats() {
  if (!currentEmployee) return;
  const key = activeMonthKey();
  const attendance = recordsForEmployee(currentEmployee.employeeId).filter(r => monthKey(r.date) === key);
  const leaves = leaveForEmployee(currentEmployee.employeeId).filter(r => monthKey(r.date) === key && r.status === 'Approved');
  document.getElementById('presentDays').textContent = attendance.filter(r => r.status === 'Present').length;
  document.getElementById('absentDays').textContent = attendance.filter(r => r.status === 'Absent').length;
  document.getElementById('lateDays').textContent = '0';
  document.getElementById('leaveDays').textContent = leaves.length;
}

function renderCalendar() {
  if (!currentEmployee) return;
  const calendar = document.getElementById('calendar');
  calendar.innerHTML = '';
  const days = new Date(activeYear, activeMonth + 1, 0).getDate();
  const firstDay = new Date(activeYear, activeMonth, 1).getDay();
  const attendanceMap = new Map(recordsForEmployee(currentEmployee.employeeId).map(r => [r.date, r]));
  const approvedLeaveDates = new Set(leaveForEmployee(currentEmployee.employeeId).filter(r => r.status === 'Approved').map(r => r.date));
  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div'); empty.className = 'day'; calendar.appendChild(empty);
  }
  for (let day = 1; day <= days; day++) {
    const date = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dateObj = new Date(activeYear, activeMonth, day);
    const record = attendanceMap.get(date);
    let status = '';
    if (approvedLeaveDates.has(date)) status = 'leave';
    else if (record) status = record.status.toLowerCase();
    else if ([0, 6].includes(dateObj.getDay())) status = 'weekend';
    const cell = document.createElement('div');
    cell.className = `day ${status}${selectedDate === date ? ' selected' : ''}`;
    cell.dataset.date = date; cell.textContent = day;
    cell.title = `${currentEmployee.name} • ${record?.status || (status ? status[0].toUpperCase() + status.slice(1) : 'No record')}`;
    calendar.appendChild(cell);
  }
  const label = new Intl.DateTimeFormat('en-ZA', { month: 'long', year: 'numeric' }).format(new Date(activeYear, activeMonth, 1));
  document.getElementById('calendarTitle').textContent = `${label.toUpperCase()} CALENDAR`;
  document.getElementById('attendanceSubtitle').textContent = `${label} — Tracking ${employees.length} employees`;
}

function updateEmployeeHeader() {
  if (!currentEmployee) return;
  document.getElementById('employeeAvatar').textContent = initials(currentEmployee.name);
  document.getElementById('employeeName').textContent = currentEmployee.name;
  document.getElementById('employeeRole').textContent = `${currentEmployee.position || 'Employee'} • ${currentEmployee.department || 'Unassigned'}`;
}

function renderLeave() {
  const counts = { Approved: 0, Pending: 0, Denied: 0 };
  leaveRequests.forEach(r => { if (counts[r.status] !== undefined) counts[r.status] += 1; });
  document.getElementById('approvedLeave').textContent = counts.Approved;
  document.getElementById('pendingLeave').textContent = counts.Pending;
  document.getElementById('deniedLeave').textContent = counts.Denied;
  document.getElementById('notificationCount').textContent = counts.Pending;
  const body = document.getElementById('leaveTableBody');
  body.innerHTML = leaveRequests.length ? leaveRequests.map(r => `
    <tr><td>${escapeHtml(r.employeeName)}</td><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.reason)}</td><td><span class="status ${r.status.toLowerCase()}">${escapeHtml(r.status)}</span></td>
    <td>${r.status === 'Pending' ? `<div class="leave-actions"><button class="leave-action" data-action="Approved" data-id="${r.id}">Approve</button><button class="leave-action deny" data-action="Denied" data-id="${r.id}">Deny</button></div>` : '—'}</td></tr>`).join('') : '<tr><td colspan="5">No leave requests found.</td></tr>';
}

function selectEmployee(id) {
  currentEmployee = employees.find(e => e.employeeId === Number(id)) || employees[0];
  selectedDate = null;
  renderEmployees(); updateEmployeeHeader(); renderStats(); renderCalendar();
}

function selectDate(date) {
  selectedDate = date;
  document.getElementById('attendanceDate').value = date;
  const record = attendanceRecords.find(r => r.employeeId === currentEmployee.employeeId && r.date === date);
  if (record) document.getElementById('attendanceStatus').value = record.status;
  setMessage(record ? `Editing existing ${record.status.toLowerCase()} record.` : 'No attendance record exists for this date yet. Saving will create one.');
  renderCalendar();
}

function setMessage(message, type = '') {
  const box = document.getElementById('attendanceMessage');
  box.className = `attendance-message ${type}`; box.textContent = message;
}

async function refreshAll(preserveEmployeeId = currentEmployee?.employeeId) {
  [employees, attendanceRecords, leaveRequests] = await Promise.all([
    request('/api/employees'), request('/api/attendance'), request('/api/leave')
  ]);
  deriveActiveMonth();
  currentEmployee = employees.find(e => e.employeeId === preserveEmployeeId) || employees[0] || null;
  renderEmployees(); updateEmployeeHeader(); renderStats(); renderCalendar(); renderLeave();
}

document.getElementById('employeeList').addEventListener('click', e => {
  const item = e.target.closest('.employee[data-id]'); if (item) selectEmployee(item.dataset.id);
});
document.getElementById('calendar').addEventListener('click', e => {
  const cell = e.target.closest('.day[data-date]'); if (cell) selectDate(cell.dataset.date);
});

document.getElementById('attendanceForm').addEventListener('submit', async e => {
  e.preventDefault(); if (!currentEmployee) return;
  const date = document.getElementById('attendanceDate').value;
  const status = document.getElementById('attendanceStatus').value;
  const existing = attendanceRecords.find(r => r.employeeId === currentEmployee.employeeId && r.date === date);
  try {
    await request(existing ? `/api/attendance/${existing.id}` : '/api/attendance', { method: existing ? 'PUT' : 'POST', body: { employeeId: currentEmployee.employeeId, date, status } });
    selectedDate = date; setMessage(existing ? 'Attendance updated successfully.' : 'Attendance added successfully.', 'success');
    await refreshAll(currentEmployee.employeeId);
  } catch (error) { setMessage(error.message, 'error'); }
});

document.getElementById('deleteAttendanceBtn').addEventListener('click', async () => {
  if (!currentEmployee) return;
  const date = document.getElementById('attendanceDate').value;
  const existing = attendanceRecords.find(r => r.employeeId === currentEmployee.employeeId && r.date === date);
  if (!existing) return setMessage('There is no attendance record to remove for that date.', 'error');
  if (!confirm(`Remove the attendance record for ${currentEmployee.name} on ${date}?`)) return;
  try { await request(`/api/attendance/${existing.id}`, { method: 'DELETE' }); selectedDate = date; setMessage('Attendance record removed.', 'success'); await refreshAll(currentEmployee.employeeId); }
  catch (error) { setMessage(error.message, 'error'); }
});

document.getElementById('leaveTableBody').addEventListener('click', async e => {
  const button = e.target.closest('button[data-action]'); if (!button) return;
  const record = leaveRequests.find(r => r.id === Number(button.dataset.id)); if (!record) return;
  try {
    await request(`/api/leave/${record.id}`, { method: 'PUT', body: { employeeId: record.employeeId, date: record.date, reason: record.reason, status: button.dataset.action } });
    await refreshAll(currentEmployee?.employeeId);
  } catch (error) { alert(error.message); }
});

refreshAll().catch(error => {
  document.getElementById('employeeList').innerHTML = `<p style="padding:1rem;color:#fca5a5;">${escapeHtml(error.message)}</p>`;
  setMessage(`Unable to load attendance data: ${error.message}`, 'error');
});
