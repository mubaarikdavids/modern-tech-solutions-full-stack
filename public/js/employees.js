const { request, escapeHtml, formatMoney } = ModernTechAPI;
let employees = [];
const modal = new bootstrap.Modal(document.getElementById('employeeModal'));

function showNotice(message, type = 'success') {
  const box = document.getElementById('employeeNotice');
  box.className = `notice ${type}`;
  box.textContent = message;
  clearTimeout(showNotice.timer);
  showNotice.timer = setTimeout(() => { box.className = 'notice'; }, 3500);
}

function renderDepartmentOptions() {
  const select = document.getElementById('departmentFilter');
  const current = select.value;
  const departments = [...new Set(employees.map(e => e.department).filter(Boolean))].sort();
  select.innerHTML = '<option value="">All departments</option>' + departments.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
  if (departments.includes(current)) select.value = current;
}

function renderEmployees() {
  const search = document.getElementById('employeeSearch').value.trim().toLowerCase();
  const department = document.getElementById('departmentFilter').value;
  const filtered = employees.filter(employee => {
    const haystack = `${employee.name} ${employee.position || ''} ${employee.department || ''} ${employee.contact || ''}`.toLowerCase();
    return (!search || haystack.includes(search)) && (!department || employee.department === department);
  });
  const grid = document.getElementById('employeeGrid');
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state">No employees match the current search or filter.</div>';
    return;
  }
  grid.innerHTML = filtered.map(employee => `
    <div class="employee-block">
      <span class="employee-id">#${String(employee.employeeId).padStart(2, '0')}</span>
      <div class="mb-3">
        <h5 class="fw-bold text-white mb-1">${escapeHtml(employee.name)}</h5>
        <div class="text-info small fw-medium mb-2">${escapeHtml(employee.position || 'No position set')}</div>
        <span class="badge badge-dept rounded-pill px-2 py-1">${escapeHtml(employee.department || 'Unassigned')}</span>
      </div>
      <div class="border-top pt-2 mt-2" style="border-color:var(--border)!important;">
        <div class="d-flex justify-content-between mb-1"><span class="small text-white-50">Salary:</span><span class="fw-semibold small">${formatMoney(employee.salary)}</span></div>
        <p class="small text-white-50 mb-3" style="font-size:.8rem;min-height:38px;">${escapeHtml(employee.employmentHistory || 'No employment history recorded.')}</p>
        ${employee.contact ? `<a href="mailto:${escapeHtml(employee.contact)}" class="contact-link text-decoration-none d-block text-truncate"><i class="fa-regular fa-envelope me-2"></i>${escapeHtml(employee.contact)}</a>` : '<span class="contact-link">No contact details</span>'}
        <div class="card-actions"><button type="button" data-action="edit" data-id="${employee.employeeId}"><i class="fa-solid fa-pen me-1"></i>Edit</button><button type="button" class="delete-btn" data-action="delete" data-id="${employee.employeeId}"><i class="fa-solid fa-trash me-1"></i>Delete</button></div>
      </div>
    </div>`).join('');
}

async function loadEmployees() {
  try {
    employees = await request('/api/employees');
    renderDepartmentOptions();
    renderEmployees();
  } catch (error) {
    document.getElementById('employeeGrid').innerHTML = `<div class="empty-state">Unable to load employees: ${escapeHtml(error.message)}</div>`;
  }
}

function openEmployeeModal(employee = null) {
  document.getElementById('employeeModalTitle').textContent = employee ? 'Edit Employee' : 'Add New Employee';
  document.getElementById('employeeId').value = employee?.employeeId || '';
  document.getElementById('employeeNameInput').value = employee?.name || '';
  document.getElementById('employeeContactInput').value = employee?.contact || '';
  document.getElementById('employeePositionInput').value = employee?.position || '';
  document.getElementById('employeeDepartmentInput').value = employee?.department || '';
  document.getElementById('employeeSalaryInput').value = employee?.salary ?? '';
  document.getElementById('employeeHistoryInput').value = employee?.employmentHistory || '';
  modal.show();
}

document.getElementById('addEmployeeBtn').addEventListener('click', () => openEmployeeModal());
document.getElementById('employeeSearch').addEventListener('input', renderEmployees);
document.getElementById('departmentFilter').addEventListener('change', renderEmployees);
document.getElementById('employeeGrid').addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const employee = employees.find(item => item.employeeId === Number(button.dataset.id));
  if (!employee) return;
  if (button.dataset.action === 'edit') return openEmployeeModal(employee);
  if (button.dataset.action === 'delete') {
    if (!confirm(`Delete ${employee.name}? Their attendance, leave, payroll and performance records will also be removed.`)) return;
    try {
      await request(`/api/employees/${employee.employeeId}`, { method: 'DELETE' });
      showNotice(`${employee.name} was deleted.`);
      await loadEmployees();
    } catch (error) { showNotice(error.message, 'error'); }
  }
});

document.getElementById('employeeForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = document.getElementById('employeeId').value;
  const payload = {
    name: document.getElementById('employeeNameInput').value.trim(),
    contact: document.getElementById('employeeContactInput').value.trim(),
    position: document.getElementById('employeePositionInput').value.trim(),
    department: document.getElementById('employeeDepartmentInput').value.trim(),
    salary: Number(document.getElementById('employeeSalaryInput').value),
    employmentHistory: document.getElementById('employeeHistoryInput').value.trim()
  };
  const save = document.getElementById('saveEmployeeBtn');
  save.disabled = true;
  try {
    await request(id ? `/api/employees/${id}` : '/api/employees', { method: id ? 'PUT' : 'POST', body: payload });
    modal.hide();
    showNotice(id ? 'Employee updated successfully.' : 'Employee added successfully.');
    await loadEmployees();
  } catch (error) { showNotice(error.message, 'error'); }
  finally { save.disabled = false; }
});

loadEmployees();
