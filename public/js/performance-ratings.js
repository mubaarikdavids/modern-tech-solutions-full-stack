const { request, escapeHtml, initials } = ModernTechAPI;
let employees = [];
let reviews = [];

function stars(value) {
  const rounded = Math.round(Number(value || 0));
  return '★'.repeat(Math.max(0, Math.min(5, rounded))) + '☆'.repeat(Math.max(0, 5 - rounded));
}
function showNotice(message, type = 'success') {
  const box = document.getElementById('ratingNotice');
  box.className = `rating-notice show ${type}`; box.textContent = message;
  clearTimeout(showNotice.timer); showNotice.timer = setTimeout(() => box.className = 'rating-notice', 3500);
}
function renderEmployeeOptions() {
  const select = document.getElementById('ratingEmployee');
  select.innerHTML = '<option value="">Select an employee</option>' + employees.map(e => `<option value="${e.employeeId}">${escapeHtml(e.name)} — ${escapeHtml(e.department || 'Unassigned')}</option>`).join('');
}
function renderReviews() {
  const list = document.getElementById('ratingList');
  if (!reviews.length) { list.innerHTML = '<p class="rating-empty">No performance ratings yet. Add the first one using the form.</p>'; return; }
  list.innerHTML = reviews.map(review => `<div class="rating-row">
    <div class="rating-person"><div class="rating-avatar">${initials(review.employeeName)}</div><div class="rating-meta"><strong>${escapeHtml(review.employeeName)}</strong><small>${escapeHtml(review.position || '')}${review.department ? ` • ${escapeHtml(review.department)}` : ''} • ${escapeHtml(String(review.createdAt).slice(0,10))}</small><p>${escapeHtml(review.reviewText)}</p></div></div>
    <div class="rating-score"><strong>${Number(review.rating).toFixed(1)}/5</strong><div class="stars" aria-label="${Number(review.rating).toFixed(1)} out of 5">${stars(review.rating)}</div><div class="rating-actions"><button type="button" data-action="edit" data-id="${review.reviewId}">Edit</button><button type="button" class="delete-review" data-action="delete" data-id="${review.reviewId}">Delete</button></div></div>
  </div>`).join('');
}
async function renderSummary() {
  const summary = await request('/api/reviews/summary/overview');
  const rated = new Set(reviews.map(r => r.employeeId)).size;
  document.getElementById('summaryAverage').textContent = `${Number(summary.averageRating || 0).toFixed(1)}/5`;
  document.getElementById('summaryReviews').textContent = summary.totalReviews || 0;
  document.getElementById('summaryRatedEmployees').textContent = rated;
  const leader = summary.leaders?.[0];
  document.getElementById('summaryLeader').textContent = leader?.name || '—';
  document.getElementById('summaryLeaderScore').textContent = leader ? `${Number(leader.averageRating).toFixed(1)}/5 average` : 'No ratings yet';
}
async function loadData() {
  const [employeeResult, reviewResult] = await Promise.allSettled([
    request('/api/employees'),
    request('/api/reviews')
  ]);

  if (employeeResult.status === 'fulfilled') {
    employees = employeeResult.value;
    renderEmployeeOptions();
  } else {
    employees = [];
    const select = document.getElementById('ratingEmployee');
    select.innerHTML = '<option value="">Unable to load employees</option>';
    showNotice(`Unable to load employees: ${employeeResult.reason.message}`, 'error');
  }

  if (reviewResult.status === 'fulfilled') {
    reviews = reviewResult.value;
    renderReviews();
    try {
      await renderSummary();
    } catch (error) {
      showNotice(`Ratings loaded, but the summary failed: ${error.message}`, 'error');
    }
  } else {
    reviews = [];
    document.getElementById('ratingList').innerHTML = `<p class="rating-empty" style="color:#fca5a5;">Unable to load ratings: ${escapeHtml(reviewResult.reason.message)}</p>`;
  }
}
function resetForm() {
  document.getElementById('ratingForm').reset();
  document.getElementById('reviewId').value = '';
  document.getElementById('ratingScore').value = '4.0';
  document.getElementById('ratingFormTitle').textContent = 'Rate an employee';
  document.getElementById('saveRatingBtn').textContent = 'Save rating';
  document.getElementById('cancelRatingBtn').style.display = 'none';
}
function editReview(review) {
  document.getElementById('reviewId').value = review.reviewId;
  document.getElementById('ratingEmployee').value = review.employeeId;
  document.getElementById('ratingScore').value = Number(review.rating).toFixed(1);
  document.getElementById('ratingFeedback').value = review.reviewText;
  document.getElementById('ratingFormTitle').textContent = `Edit ${review.employeeName}'s rating`;
  document.getElementById('saveRatingBtn').textContent = 'Update rating';
  document.getElementById('cancelRatingBtn').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('ratingForm').addEventListener('submit', async event => {
  event.preventDefault();
  const reviewId = document.getElementById('reviewId').value;
  const payload = { employeeId: Number(document.getElementById('ratingEmployee').value), rating: Number(document.getElementById('ratingScore').value), reviewText: document.getElementById('ratingFeedback').value.trim() };
  const save = document.getElementById('saveRatingBtn'); save.disabled = true;
  try {
    await request(reviewId ? `/api/reviews/${reviewId}` : '/api/reviews', { method: reviewId ? 'PUT' : 'POST', body: payload });
    showNotice(reviewId ? 'Performance rating updated.' : 'Performance rating saved.'); resetForm(); await loadData();
  } catch (error) { showNotice(error.message, 'error'); }
  finally { save.disabled = false; }
});
document.getElementById('cancelRatingBtn').addEventListener('click', resetForm);
document.getElementById('ratingList').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]'); if (!button) return;
  const review = reviews.find(r => r.reviewId === Number(button.dataset.id)); if (!review) return;
  if (button.dataset.action === 'edit') return editReview(review);
  if (!confirm(`Delete the performance rating for ${review.employeeName}?`)) return;
  try { await request(`/api/reviews/${review.reviewId}`, { method: 'DELETE' }); showNotice('Performance rating deleted.'); await loadData(); }
  catch (error) { showNotice(error.message, 'error'); }
});

loadData();
