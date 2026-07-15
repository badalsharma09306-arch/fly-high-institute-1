/* ==========================================================================
   SETTINGS MODULE
   Fly High Institute Management System
   ========================================================================== */

const settings = {
  renderSettingsView(data) {
    const st = data.settings || {};

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setVal('set-name', st.instituteName || 'Fly High Institute');
    setVal('set-tagline', st.tagline || 'Excellence in Higher Education & Competitive Coaching');
    setVal('set-phone', st.phone || '+91 98765 43210');
    setVal('set-email', st.email || 'info@flyhighinstitute.edu.in');
    setVal('set-website', st.website || 'https://www.flyhighinstitute.edu.in');
    setVal('set-address', st.address || 'MG Road, Sector 14, Near Metro Station, New Delhi');
    setVal('set-upi', st.upiId || 'flyhigh.fees@icici');
    setVal('set-footer', st.receiptFooter || 'Thank you for joining Fly High Institute. Fees once paid are non-refundable under any circumstances.');

    const themeSelect = document.getElementById('set-theme');
    if (themeSelect) {
      themeSelect.value = st.theme || 'dark';
    }
  },

  saveSettings(event) {
    event.preventDefault();
    const data = db.get();
    if (!data.settings) data.settings = {};

    data.settings.instituteName = document.getElementById('set-name').value.trim();
    data.settings.tagline = document.getElementById('set-tagline').value.trim();
    data.settings.phone = document.getElementById('set-phone').value.trim();
    data.settings.email = document.getElementById('set-email').value.trim();
    data.settings.website = document.getElementById('set-website').value.trim();
    data.settings.address = document.getElementById('set-address').value.trim();
    data.settings.upiId = document.getElementById('set-upi').value.trim();
    data.settings.receiptFooter = document.getElementById('set-footer').value.trim();

    const themeVal = document.getElementById('set-theme').value;
    data.settings.theme = themeVal;

    db.save();
    this.applyTheme(themeVal);
    
    // Also update header title
    const headerTitle = document.getElementById('header-title-display');
    if (headerTitle) headerTitle.textContent = data.settings.instituteName;

    utils.showToast('Institute settings and theme saved successfully!', 'success');
  },

  applyTheme(themeValue = null) {
    let t = themeValue;
    if (!t) {
      const data = db.get();
      t = (data.settings && data.settings.theme) ? data.settings.theme : 'dark';
    }
    
    document.documentElement.setAttribute('data-theme', t);
    const themeSelect = document.getElementById('set-theme');
    if (themeSelect) themeSelect.value = t;
  },

  toggleThemeShortcut() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);

    const data = db.get();
    if (!data.settings) data.settings = {};
    data.settings.theme = next;
    db.save();

    utils.showToast(`Switched to ${next.toUpperCase()} Mode`, 'info', 1500);
  }
};
