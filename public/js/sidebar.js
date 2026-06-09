/* sidebar.js – injects the sidebar markup into any page that includes it */
function renderSidebar() {
  const html = `
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-logo">
      <div class="sidebar-logo-icon">📅</div>
      <div class="sidebar-logo-text">TimetableIQ</div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section">
        <div class="nav-section-label">Overview</div>
        <div class="nav-item" data-page="dashboard.html" onclick="location.href='/dashboard.html'"><span class="nav-item-icon">⊞</span> Dashboard</div>
      </div>
      <div class="nav-section">
        <div class="nav-section-label">Scheduling</div>
        <div class="nav-item" data-page="timetables.html" onclick="location.href='/timetables.html'"><span class="nav-item-icon">📋</span> Timetables</div>
        <div class="nav-item nav-ac" data-page="generate.html" onclick="location.href='/generate.html'"><span class="nav-item-icon">⚡</span> Generate</div>
      </div>
      <div class="nav-section">
        <div class="nav-section-label">Data</div>
        <div class="nav-item" data-page="courses.html" onclick="location.href='/courses.html'"><span class="nav-item-icon">📚</span> Courses</div>
        <div class="nav-item" data-page="lecturers.html" onclick="location.href='/lecturers.html'"><span class="nav-item-icon">👤</span> Lecturers</div>
        <div class="nav-item" data-page="venues.html" onclick="location.href='/venues.html'"><span class="nav-item-icon">🏛</span> Venues</div>
        <div class="nav-item" data-page="departments.html" onclick="location.href='/departments.html'"><span class="nav-item-icon">🏢</span> Departments</div>
        <div class="nav-item" data-page="timeslots.html" onclick="location.href='/timeslots.html'"><span class="nav-item-icon">🕐</span> Time Slots</div>
        <div class="nav-item" data-page="student-groups.html" onclick="location.href='/student-groups.html'"><span class="nav-item-icon">👥</span> Student Groups</div>
        <div class="nav-item" data-page="sessions.html" onclick="location.href='/sessions.html'"><span class="nav-item-icon">🗓</span> Academic Sessions</div>
      </div>
      <div class="nav-section nav-admin">
        <div class="nav-section-label">Administration</div>
        <div class="nav-item" data-page="users.html" onclick="location.href='/users.html'"><span class="nav-item-icon">🔐</span> User Accounts</div>
        <div class="nav-item" data-page="audit.html" onclick="location.href='/audit.html'"><span class="nav-item-icon">📜</span> Audit Logs</div>
      </div>
      <div class="nav-section nav-lecturer">
        <div class="nav-section-label">My Profile</div>
        <div class="nav-item" data-page="my-profile.html" onclick="location.href='/my-profile.html'"><span class="nav-item-icon">✏️</span> My Availability</div>
      </div>
    </nav>
    <div class="sidebar-user">
      <div class="user-avatar" id="sidebar-user-avatar">?</div>
      <div class="user-info">
        <div class="user-name" id="sidebar-user-name">Loading…</div>
        <div class="user-role" id="sidebar-user-role"></div>
      </div>
      <button class="btn-logout" id="btn-logout" title="Logout">⏻</button>
    </div>
  </aside>`;

  const target = document.getElementById('sidebar-mount');
  if (target) target.innerHTML = html;

  // Apply role-based nav visibility (called after requireAuth sets Auth._user)
  window.applyRoleNav = function(role) {
    document.querySelectorAll('.nav-admin').forEach(el =>
      el.style.display = role === 'admin' ? '' : 'none');
    document.querySelectorAll('.nav-ac').forEach(el =>
      el.style.display = ['admin','coordinator'].includes(role) ? '' : 'none');
    document.querySelectorAll('.nav-lecturer').forEach(el =>
      el.style.display = role === 'lecturer' ? '' : 'none');
  };
}
