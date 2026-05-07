const STORAGE_KEY = 'team_requests';
let currentFilter = 'all';
let lastSubmitterName = '';
let pendingCancelId = null;

// ── Storage ──────────────────────────────────────────
function loadRequests() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRequests(requests) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── View Routing ──────────────────────────────────────
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  window.scrollTo(0, 0);
}

function enterAsTeamMember() {
  showView('member');
}

function enterAsManager() {
  showView('dashboard');
  renderDashboard();
}

// ── Team Member: Submit Form ──────────────────────────
function handleSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('req-name').value.trim();
  const detail = document.getElementById('req-detail').value.trim();
  const urgency = document.getElementById('req-urgency').value;
  const category = document.getElementById('req-category').value;

  if (!name || !detail || !urgency || !category) return;

  const requests = loadRequests();
  requests.unshift({
    id: generateId(),
    name,
    detail,
    urgency,
    category,
    status: 'รอดำเนินการ',
    createdAt: new Date().toISOString(),
  });
  saveRequests(requests);

  lastSubmitterName = name;

  document.getElementById('request-form').reset();
  const msg = document.getElementById('success-msg');
  msg.classList.remove('hidden');
  setTimeout(() => msg.classList.add('hidden'), 4000);
}

// ── Team Member: My Requests ──────────────────────────
function showMyRequests() {
  const nameInput = document.getElementById('req-name').value.trim() || lastSubmitterName;
  if (!nameInput) {
    alert('กรุณากรอกชื่อของคุณในฟอร์มก่อน');
    return;
  }
  const section = document.getElementById('my-requests-section');
  section.classList.remove('hidden');

  const requests = loadRequests().filter(r => r.name === nameInput);
  const list = document.getElementById('my-requests-list');

  if (requests.length === 0) {
    list.innerHTML = '<div class="empty-state"><span class="empty-icon">📭</span><p>ยังไม่มีคำขอจากคุณ</p></div>';
    return;
  }
  list.innerHTML = requests.map(r => buildMemberCard(r)).join('');
}

function hideMyRequests() {
  document.getElementById('my-requests-section').classList.add('hidden');
}

function buildMemberCard(r) {
  const cat = r.category || 'อื่นๆ';
  return `
    <div class="request-card urgency-${r.urgency}">
      <div class="card-header">
        <div class="card-name">${escHtml(r.detail.slice(0, 60))}${r.detail.length > 60 ? '…' : ''}</div>
        <div class="card-badges">
          <span class="badge-category">${categoryIcon(cat)} ${cat}</span>
          <span class="badge-urgency ${r.urgency}">${urgencyIcon(r.urgency)} ${r.urgency}</span>
          <span class="badge-status ${r.status}">${statusIcon(r.status)} ${r.status}</span>
        </div>
      </div>
      <div class="card-footer">
        <span class="card-date">📅 ${formatDate(r.createdAt)}</span>
      </div>
    </div>`;
}

// ── Manager Dashboard ─────────────────────────────────
function setFilter(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderDashboard();
}

function renderDashboard() {
  const requests = loadRequests();
  const urgencyFilter = document.getElementById('urgency-filter').value;
  const categoryFilter = document.getElementById('category-filter').value;

  updateSummary(requests);

  let filtered = requests;
  if (currentFilter !== 'all') {
    filtered = filtered.filter(r => r.status === currentFilter);
  }
  if (urgencyFilter !== 'all') {
    filtered = filtered.filter(r => r.urgency === urgencyFilter);
  }
  if (categoryFilter !== 'all') {
    filtered = filtered.filter(r => (r.category || 'อื่นๆ') === categoryFilter);
  }

  const list = document.getElementById('dashboard-list');
  const empty = document.getElementById('dashboard-empty');

  if (filtered.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  list.innerHTML = filtered.map(r => buildManagerCard(r)).join('');
}

function updateSummary(requests) {
  document.getElementById('count-total').textContent = requests.length;
  document.getElementById('count-pending').textContent = requests.filter(r => r.status === 'รอดำเนินการ').length;
  document.getElementById('count-inprogress').textContent = requests.filter(r => r.status === 'กำลังทำ').length;
  document.getElementById('count-done').textContent = requests.filter(r => r.status === 'เสร็จแล้ว').length;
  document.getElementById('count-cancelled').textContent = requests.filter(r => r.status === 'ยกเลิก').length;
}

function buildManagerCard(r) {
  const statuses = ['รอดำเนินการ', 'กำลังทำ', 'เสร็จแล้ว', 'ยกเลิก'];
  const isCancelled = r.status === 'ยกเลิก';
  const cat = r.category || 'อื่นๆ';

  const statusButtons = statuses.map(s => {
    const isActive = r.status === s;
    const disabled = isCancelled ? 'disabled' : '';
    const activeClass = isActive ? 'active' : '';
    const onclick = s === 'ยกเลิก'
      ? `openCancelModal('${r.id}')`
      : `updateStatus('${r.id}', '${s}')`;
    return `<button class="status-btn ${s} ${activeClass}" ${disabled} onclick="${onclick}">${statusIcon(s)} ${s}</button>`;
  }).join('');

  return `
    <div class="request-card urgency-${r.urgency}${isCancelled ? ' status-ยกเลิก' : ''}" id="card-${r.id}">
      <div class="card-header">
        <div class="card-name">${escHtml(r.name)}</div>
        <div class="card-badges">
          <span class="badge-category">${categoryIcon(cat)} ${cat}</span>
          <span class="badge-urgency ${r.urgency}">${urgencyIcon(r.urgency)} ${r.urgency}</span>
          <span class="badge-status ${r.status}">${statusIcon(r.status)} ${r.status}</span>
        </div>
      </div>
      <div class="card-detail">${escHtml(r.detail)}</div>
      <div class="card-footer">
        <span class="card-date">📅 ${formatDate(r.createdAt)}</span>
        <div class="status-buttons">${statusButtons}</div>
      </div>
    </div>`;
}

function updateStatus(id, newStatus) {
  const requests = loadRequests();
  const idx = requests.findIndex(r => r.id === id);
  if (idx === -1) return;

  requests[idx].status = newStatus;
  saveRequests(requests);
  updateSummary(requests);

  if (currentFilter !== 'all' && currentFilter !== newStatus) {
    const card = document.getElementById('card-' + id);
    if (card) {
      card.style.opacity = '0';
      card.style.transform = 'translateX(16px)';
      card.style.transition = 'opacity 0.3s, transform 0.3s';
      setTimeout(() => renderDashboard(), 350);
    }
  } else {
    const card = document.getElementById('card-' + id);
    if (card) {
      card.outerHTML = buildManagerCard(requests[idx]);
    }
  }
}

function openCancelModal(id) {
  pendingCancelId = id;
  document.getElementById('cancel-modal').classList.remove('hidden');
}

function closeCancelModal() {
  pendingCancelId = null;
  document.getElementById('cancel-modal').classList.add('hidden');
}

function confirmCancel() {
  if (pendingCancelId) updateStatus(pendingCancelId, 'ยกเลิก');
  closeCancelModal();
}

// ── Helpers ───────────────────────────────────────────
function categoryIcon(c) {
  return { เอกสาร: '📄', IT: '💻', การเงิน: '💰', ขอลา: '🏖️', Training: '📚', อื่นๆ: '📌' }[c] || '📌';
}

function urgencyIcon(u) {
  return { สูง: '🔴', กลาง: '🟡', ต่ำ: '🟢' }[u] || '';
}

function statusIcon(s) {
  return { 'รอดำเนินการ': '⏳', 'กำลังทำ': '🔄', 'เสร็จแล้ว': '✅', 'ยกเลิก': '❌' }[s] || '';
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('th-TH', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
