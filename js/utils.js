/* ==========================================================================
   CORE UTILITIES & STATE MANAGER
   Fly High Institute Management System
   ========================================================================== */

const DB_KEY = 'FHI_DB_STATE';

const db = {
  data: null,

  async init() {
    const cached = localStorage.getItem(DB_KEY);
    if (cached) {
      try {
        this.data = JSON.parse(cached);
        // Ensure all required top-level collections exist
        if (!this.data.students) this.data.students = [];
        if (!this.data.courses) this.data.courses = [];
        if (!this.data.staff) this.data.staff = [];
        if (!this.data.exams) this.data.exams = [];
        if (!this.data.visitors) this.data.visitors = [];
        if (!this.data.expenses) this.data.expenses = [];
        if (!this.data.announcements) this.data.announcements = [];
        if (!this.data.settings) this.data.settings = {};
        console.log('[DB] State loaded from localStorage successfully.');
        return this.data;
      } catch (err) {
        console.error('[DB] Corrupted localStorage data, reloading from seed.', err);
      }
    }
    return await this.resetToSeed();
  },

  async resetToSeed() {
    try {
      const res = await fetch('./database/students.json');
      if (!res.ok) throw new Error('Failed to fetch students.json');
      const seedData = await res.json();
      this.data = seedData;
      this.save();
      console.log('[DB] Seed data initialized into LocalStorage.');
      return this.data;
    } catch (err) {
      console.error('[DB] Fallback emergency data structure initialized.', err);
      this.data = {
        settings: {
          instituteName: "Fly High Institute",
          phone: "+91 98765 43210",
          email: "info@flyhighinstitute.edu.in",
          upiId: "flyhigh.fees@icici",
          theme: "dark"
        },
        courses: [],
        staff: [],
        students: [],
        exams: [],
        visitors: [],
        expenses: [],
        announcements: []
      };
      this.save();
      return this.data;
    }
  },

  save() {
    if (!this.data) return;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.error('[DB] Error saving to localStorage (possibly quota exceeded):', err);
      if (typeof utils !== 'undefined') {
        utils.showToast('Storage quota warning! Consider exporting backup.', 'error');
      }
    }
  },

  get() {
    return this.data || {};
  }
};

const utils = {
  // Toast Notifications
  showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = `<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;
    if (type === 'success') {
      iconSvg = `<svg width="20" height="20" fill="none" stroke="#10b981" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>`;
    } else if (type === 'error') {
      iconSvg = `<svg width="20" height="20" fill="none" stroke="#ef4444" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>`;
    }

    toast.innerHTML = `${iconSvg}<span>${this.escapeHTML(message)}</span>`;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 350);
    }, duration);
  },

  // Confirmation Modal Dialog
  confirmDialog(title, message, onConfirm, onCancel = null) {
    const modal = document.getElementById('confirm-modal');
    if (!modal) return;

    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;

    const confirmBtn = document.getElementById('confirm-modal-btn-yes');
    const cancelBtn = document.getElementById('confirm-modal-btn-no');

    const cleanUp = () => {
      modal.classList.remove('active');
      confirmBtn.onclick = null;
      cancelBtn.onclick = null;
    };

    confirmBtn.onclick = () => {
      cleanUp();
      if (typeof onConfirm === 'function') onConfirm();
    };

    cancelBtn.onclick = () => {
      cleanUp();
      if (typeof onCancel === 'function') onCancel();
    };

    modal.classList.add('active');
  },

  // Formatters
  formatCurrency(amount) {
    const num = Number(amount) || 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  },

  formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    try {
      const options = { day: '2-digit', month: 'short', year: 'numeric' };
      return new Date(dateStr).toLocaleDateString('en-IN', options);
    } catch (e) {
      return dateStr;
    }
  },

  escapeHTML(str) {
    if (typeof str !== 'string') return str || '';
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  // Validators
  validatePhone(phone) {
    const clean = String(phone).replace(/\D/g, '');
    return clean.length === 10 && /^[6-9]\d{9}$/.test(clean);
  },

  validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
  },

  validateImage(file) {
    if (!file) return false;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.showToast('Invalid format. Please upload JPG, PNG, or WEBP.', 'error');
      return false;
    }
    if (file.size > 2 * 1024 * 1024) { // 2MB limit
      this.showToast('Image size exceeds 2MB limit.', 'error');
      return false;
    }
    return true;
  },

  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  },

  // Communication Shortcuts
  callPhone(phone) {
    const clean = String(phone).replace(/\D/g, '');
    if (!clean) return this.showToast('No valid phone number available.', 'error');
    window.location.href = `tel:+91${clean}`;
  },

  sendWhatsApp(phone, message = '') {
    const clean = String(phone).replace(/\D/g, '');
    if (!clean) return this.showToast('No valid WhatsApp number available.', 'error');
    const url = `https://wa.me/91${clean}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  },

  sendSMS(phone, message = '') {
    const clean = String(phone).replace(/\D/g, '');
    if (!clean) return this.showToast('No valid phone number available.', 'error');
    window.location.href = `sms:+91${clean}?body=${encodeURIComponent(message)}`;
  },

  sendEmail(email, subject = 'Fly High Institute Notification', body = '') {
    if (!email) return this.showToast('No email address available.', 'error');
    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
};
