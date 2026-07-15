/* ==========================================================================
   MAIN APPLICATION ROUTER & NAVIGATION CONTROLLER
   Fly High Institute Management System
   ========================================================================== */

const app = {
  currentView: 'dashboard',
  params: {},

  async init() {
    console.log('[App] Initializing Fly High Institute Management System...');
    
    // 1. Initialize DB State from LocalStorage or seed students.json
    await db.init();

    // 2. Initialize Auth
    auth.init();

    // 3. Initialize Theme
    if (typeof settings !== 'undefined') {
      settings.applyTheme();
    }

    // 4. Setup Global Event Listeners & Navigation
    this.setupEventListeners();

    // 5. Setup Auto Backup Interval
    if (typeof backup !== 'undefined') {
      backup.initAutoBackup();
    }

    // 6. Check Auth & Load Initial View
    if (!auth.isLoggedIn()) {
      auth.requireLogin();
    } else {
      this.navigateTo('dashboard');
    }

    // Update notification bell center count
    this.updateNotificationsCount();
  },

  setupEventListeners() {
    // Sidebar items click
    document.querySelectorAll('.sidebar .nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = item.getAttribute('data-view');
        if (view) this.navigateTo(view);
      });
    });

    // Bottom nav items click
    document.querySelectorAll('.bottom-nav .bottom-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = item.getAttribute('data-view');
        if (view === 'more') {
          this.toggleMoreDrawer();
        } else if (view) {
          this.closeMoreDrawer();
          this.navigateTo(view);
        }
      });
    });

    // More drawer items click
    document.querySelectorAll('#more-drawer .bottom-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = item.getAttribute('data-view');
        if (view) {
          this.closeMoreDrawer();
          this.navigateTo(view);
        }
      });
    });

    // Global search input in header
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        if (query.length >= 2) {
          this.navigateTo('search', { query });
        }
      });
    }

    // Button ripple effect delegate
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn');
      if (btn && !btn.disabled) {
        this.createRipple(e, btn);
      }
    });

    // Close modals on overlay backdrop click (except login if not logged in)
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          if (overlay.id === 'login-modal' && !auth.isLoggedIn()) {
            return; // Must log in first
          }
          overlay.classList.remove('active');
        }
      });
    });
  },

  createRipple(event, button) {
    const circle = document.createElement('span');
    const diameter = Math.max(button.clientWidth, button.clientHeight);
    const radius = diameter / 2;
    const rect = button.getBoundingClientRect();

    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${event.clientX - rect.left - radius}px`;
    circle.style.top = `${event.clientY - rect.top - radius}px`;
    circle.classList.add('ripple');

    const existingRipple = button.querySelector('.ripple');
    if (existingRipple) {
      existingRipple.remove();
    }

    button.appendChild(circle);
  },

  navigateTo(viewId, params = {}) {
    if (!auth.isLoggedIn() && viewId !== 'login') {
      auth.requireLogin();
      return;
    }

    this.currentView = viewId;
    this.params = params;

    // 1. Hide all view sections
    document.querySelectorAll('.view-section').forEach(section => {
      section.classList.remove('active');
    });

    // 2. Show target view section
    const targetSection = document.getElementById(`view-${viewId}`);
    if (targetSection) {
      targetSection.classList.add('active');
    } else {
      console.warn(`[Router] View section #view-${viewId} not found.`);
    }

    // 3. Update active state in Sidebar and Bottom Nav
    document.querySelectorAll('.sidebar .nav-item, .bottom-nav .bottom-nav-item, #more-drawer .bottom-nav-item').forEach(item => {
      if (item.getAttribute('data-view') === viewId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // 4. Trigger module-specific rendering hooks
    this.refreshCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  refreshCurrentView() {
    const data = db.get();
    switch (this.currentView) {
      case 'dashboard':
        if (typeof reports !== 'undefined' && reports.renderDashboard) {
          reports.renderDashboard(data);
        }
        break;
      case 'students':
        if (typeof students !== 'undefined' && students.renderList) {
          students.renderList(data);
        }
        break;
      case 'student-profile':
        if (typeof students !== 'undefined' && students.renderProfile) {
          students.renderProfile(this.params.studentId);
        }
        break;
      case 'fees':
        if (typeof fees !== 'undefined' && fees.renderFeesList) {
          fees.renderFeesList(data);
        }
        break;
      case 'contacts':
      case 'contact':
        if (typeof contacts !== 'undefined' && contacts.renderContactDirectory) {
          contacts.renderContactDirectory(data);
        }
        break;
      case 'idcard':
        if (typeof idcard !== 'undefined' && idcard.renderIDCardView) {
          idcard.renderIDCardView(this.params.studentId || null);
        }
        break;

      case 'settings':
        if (typeof settings !== 'undefined' && settings.renderSettingsView) {
          settings.renderSettingsView(data);
        }
        break;
      case 'search':
        this.renderSearchResults(this.params.query || '');
        break;
      case 'extra-features':
        if (typeof reports !== 'undefined' && reports.renderExtraFeatures) {
          reports.renderExtraFeatures(data);
        }
        break;
    }
  },

  toggleMoreDrawer() {
    const drawer = document.getElementById('more-drawer');
    if (drawer) drawer.classList.toggle('active');
  },

  closeMoreDrawer() {
    const drawer = document.getElementById('more-drawer');
    if (drawer) drawer.classList.remove('active');
  },

  updateNotificationsCount() {
    const data = db.get();
    const studentsList = data.students || [];
    
    // Count overdue installments and upcoming reminders
    let count = 0;
    const today = new Date().toISOString().split('T')[0];

    studentsList.forEach(s => {
      if (s.feeStructure && s.feeStructure.installments) {
        s.feeStructure.installments.forEach(inst => {
          if (inst.status === 'Pending' || inst.status === 'Overdue') {
            if (inst.dueDate <= today) count++;
          }
        });
      }
    });

    const badge = document.getElementById('notif-badge-count');
    if (badge) {
      if (count > 0) {
        badge.textContent = count > 9 ? '9+' : count;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
  },

  openNotificationModal() {
    const modal = document.getElementById('notif-modal');
    if (!modal) return;

    const container = document.getElementById('notif-list-container');
    const data = db.get();
    const studentsList = data.students || [];
    const today = new Date().toISOString().split('T')[0];

    let itemsHtml = '';
    studentsList.forEach(s => {
      if (s.feeStructure && s.feeStructure.installments) {
        s.feeStructure.installments.forEach(inst => {
          if (inst.status === 'Pending' || inst.status === 'Overdue') {
            const isDueTodayOrPast = inst.dueDate <= today;
            itemsHtml += `
              <div class="card" style="padding: 1rem; margin-bottom: 0.75rem; border-left: 4px solid ${isDueTodayOrPast ? 'var(--color-danger)' : 'var(--color-warning)'};">
                <div class="flex justify-between items-center mb-1">
                  <h4 style="font-size: 0.95rem;">Fee Due: ${s.name} (${s.admissionNumber})</h4>
                  <span class="badge ${isDueTodayOrPast ? 'badge-danger' : 'badge-warning'}">${isDueTodayOrPast ? 'Overdue' : 'Upcoming'}</span>
                </div>
                <p class="text-muted" style="font-size: 0.85rem;">Installment: ${inst.title} — Amount: ${utils.formatCurrency(inst.amount)}</p>
                <div class="flex gap-2 mt-2">
                  <button class="btn btn-outline" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" onclick="utils.sendWhatsApp('${s.whatsapp || s.phone}', 'Hello ${s.name}, gentle reminder regarding your pending fee installment of ${utils.formatCurrency(inst.amount)} due on ${utils.formatDate(inst.dueDate)}. - Fly High Institute')">WhatsApp Reminder</button>
                  <button class="btn btn-primary" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" onclick="app.navigateTo('student-profile', { studentId: '${s.id}' }); document.getElementById('notif-modal').classList.remove('active');">View Profile</button>
                </div>
              </div>
            `;
          }
        });
      }
    });

    if (!itemsHtml) {
      itemsHtml = `<div class="empty-state"><p>No pending fee reminders or notifications right now!</p></div>`;
    }

    if (container) container.innerHTML = itemsHtml;
    modal.classList.add('active');
  },

  openFABMenu() {
    const modal = document.getElementById('fab-modal');
    if (modal) modal.classList.add('active');
  },

  renderSearchResults(query) {
    const container = document.getElementById('search-results-container');
    const titleEl = document.getElementById('search-query-display');
    if (titleEl) titleEl.textContent = `"${query}"`;

    if (!container) return;

    if (!query || query.length < 2) {
      container.innerHTML = `<div class="empty-state"><p>Type at least 2 characters in the search bar above...</p></div>`;
      return;
    }

    const data = db.get();
    const qLower = query.toLowerCase();
    const matchedStudents = (data.students || []).filter(s =>
      (s.name && s.name.toLowerCase().includes(qLower)) ||
      (s.phone && s.phone.includes(qLower)) ||
      (s.admissionNumber && s.admissionNumber.toLowerCase().includes(qLower)) ||
      (s.id && s.id.toLowerCase().includes(qLower)) ||
      (s.course && s.course.toLowerCase().includes(qLower)) ||
      (s.batch && s.batch.toLowerCase().includes(qLower))
    );

    if (matchedStudents.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No students found matching "${utils.escapeHTML(query)}"</p></div>`;
      return;
    }

    let html = `<div class="form-grid">`;
    matchedStudents.forEach(s => {
      html += `
        <div class="card">
          <div class="flex justify-between items-center mb-2">
            <span class="badge badge-primary">${s.admissionNumber}</span>
            <span class="badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}">${s.status}</span>
          </div>
          <h3 style="font-size: 1.1rem; margin-bottom: 0.25rem;">${utils.escapeHTML(s.name)}</h3>
          <p class="text-muted" style="font-size: 0.88rem;">Course: ${utils.escapeHTML(s.course)} (${s.batch})</p>
          <p class="text-muted" style="font-size: 0.88rem;">Phone: +91 ${utils.escapeHTML(s.phone)}</p>
          <div class="flex justify-between items-center mt-4 pt-3" style="border-top: 1px solid var(--border-color);">
            <span style="font-size: 0.85rem;">Due: <strong class="${s.feeStructure.remainingFees > 0 ? 'text-danger' : 'text-accent'}">${utils.formatCurrency(s.feeStructure.remainingFees)}</strong></span>
            <button class="btn btn-primary" style="padding: 0.45rem 0.9rem; font-size: 0.85rem;" onclick="app.navigateTo('student-profile', { studentId: '${s.id}' })">View Profile</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;
  }
};

// Start application when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});
