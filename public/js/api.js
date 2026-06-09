/* ═══════════════════════════════════════════════════════════════
   api.js – shared API client and UI utilities
   ═══════════════════════════════════════════════════════════════ */

// ── API Client ────────────────────────────────────────────────────────────────
const API = {
  async request(method, path, body) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch('/api' + path, opts);
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { data, status: res.status });
    return data;
  },
  get:    (path)        => API.request('GET',    path),
  post:   (path, body)  => API.request('POST',   path, body),
  patch:  (path, body)  => API.request('PATCH',  path, body),
  delete: (path)        => API.request('DELETE', path),
};

// ── Auth State ────────────────────────────────────────────────────────────────
const Auth = {
  _user: null,
  get user() { return this._user; },

  async load() {
    try {
      const d = await API.get('/auth/me');
      this._user = d.user;
    } catch { this._user = null; }
    return this._user;
  },

  can(...roles) {
    return this._user && roles.includes(this._user.role);
  },

  async logout() {
    await API.post('/auth/logout');
    window.location.href = '/index.html';
  },
};

// ── Toast ─────────────────────────────────────────────────────────────────────
const Toast = {
  container: null,
  init() {
    if (this.container) return;
    this.container = document.createElement('div');
    this.container.className = 'toast-container';
    document.body.appendChild(this.container);
  },
  show(msg, type = 'info', duration = 4000) {
    this.init();
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span class="toast-icon">${icons[type]||'ℹ'}</span><span class="toast-msg">${msg}</span>`;
    this.container.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      t.addEventListener('transitionend', () => t.remove());
    }, duration);
  },
  success: (m) => Toast.show(m, 'success'),
  error:   (m) => Toast.show(m, 'error'),
  info:    (m) => Toast.show(m, 'info'),
};

// ── Modal ─────────────────────────────────────────────────────────────────────
const Modal = {
  open(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  },
  close(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  },
  closeAll() {
    document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
  },
};

// Close modal on backdrop click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-backdrop')) Modal.closeAll();
});

// ── Button Loading State ──────────────────────────────────────────────────────
function btnLoading(btn, state) {
  if (state) {
    btn.disabled = true;
    btn.classList.add('btn-loading');
    btn._text = btn.innerHTML;
    btn.innerHTML = '&nbsp;';
  } else {
    btn.disabled = false;
    btn.classList.remove('btn-loading');
    if (btn._text) btn.innerHTML = btn._text;
  }
}

// ── Form Helper ───────────────────────────────────────────────────────────────
function formData(formEl) {
  const out = {};
  new FormData(formEl).forEach((v, k) => {
    if (v !== '') out[k] = isNaN(v) || v === '' ? v : Number(v);
  });
  return out;
}

// ── Populate Select ───────────────────────────────────────────────────────────
function fillSelect(sel, items, valueKey = '_id', labelKey = 'name', placeholder = '-- select --') {
  sel.innerHTML = `<option value="">${placeholder}</option>` +
    items.map(i => `<option value="${i[valueKey]}">${i[labelKey]}</option>`).join('');
}

// ── Date Format ───────────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '–';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Initials ─────────────────────────────────────────────────────────────────
function initials(name) {
  return (name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

// ── Role badge ────────────────────────────────────────────────────────────────
function roleBadge(role) {
  const map = { admin: 'badge-red', coordinator: 'badge-amber', lecturer: 'badge-blue' };
  return `<span class="badge ${map[role]||'badge-grey'}">${role}</span>`;
}

// ── Protect page ─────────────────────────────────────────────────────────────
async function requireAuth(...allowedRoles) {
  const user = await Auth.load();
  if (!user) { window.location.href = '/index.html'; return null; }
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    window.location.href = '/dashboard.html';
    return null;
  }
  // Wire up sidebar user info
  const nameEl  = document.getElementById('sidebar-user-name');
  const roleEl  = document.getElementById('sidebar-user-role');
  const initEl  = document.getElementById('sidebar-user-avatar');
  const logoutBtn = document.getElementById('btn-logout');
  if (nameEl)  nameEl.textContent  = user.name;
  if (roleEl)  roleEl.textContent  = user.role;
  if (initEl)  initEl.textContent  = initials(user.name);
  if (logoutBtn) logoutBtn.onclick = () => Auth.logout();
  // Mark active nav item
  const path = window.location.pathname.split('/').pop();
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === path);
  });
  return user;
}

// ── Tabs helper ───────────────────────────────────────────────────────────────
function initTabs(container) {
  const btns   = container.querySelectorAll('.tab-btn');
  const panels = container.querySelectorAll('.tab-panel');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });
}
