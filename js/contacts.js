/* ==========================================================================
   STUDENT CONTACT DIRECTORY MODULE
   Fly High Institute Management System
   ========================================================================== */

const contacts = {
  renderContactDirectory(data) {
    const container = document.getElementById('contacts-grid-container');
    if (!container) return;

    // Populate course filter
    const courseFilter = document.getElementById('contact-filter-course');
    if (courseFilter && courseFilter.options.length <= 1) {
      (data.courses || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name;
        courseFilter.appendChild(opt);
      });
      courseFilter.addEventListener('change', () => {
        this.updateBatchFilters(courseFilter.value);
        this.filterContacts();
      });
    }

    // Bind filters & search input if not bound
    const searchInput = document.getElementById('contact-search-input');
    const batchFilter = document.getElementById('contact-filter-batch');
    const statusFilter = document.getElementById('contact-filter-status');

    if (searchInput && !searchInput.hasAttribute('data-bound')) {
      searchInput.setAttribute('data-bound', 'true');
      searchInput.addEventListener('input', () => this.filterContacts());
    }
    if (batchFilter && !batchFilter.hasAttribute('data-bound')) {
      batchFilter.setAttribute('data-bound', 'true');
      batchFilter.addEventListener('change', () => this.filterContacts());
    }
    if (statusFilter && !statusFilter.hasAttribute('data-bound')) {
      statusFilter.setAttribute('data-bound', 'true');
      statusFilter.addEventListener('change', () => this.filterContacts());
    }

    // Initial filter execution
    this.filterContacts();
  },

  updateBatchFilters(courseName) {
    const batchFilter = document.getElementById('contact-filter-batch');
    if (!batchFilter) return;

    batchFilter.innerHTML = '<option value="ALL">All Batches</option>';
    const data = db.get();
    const courseObj = (data.courses || []).find(c => c.name.toLowerCase() === (courseName || '').toLowerCase());
    if (courseObj && courseObj.batches) {
      courseObj.batches.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        batchFilter.appendChild(opt);
      });
    } else {
      const allBatches = new Set();
      (data.courses || []).forEach(c => (c.batches || []).forEach(b => allBatches.add(b)));
      allBatches.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        batchFilter.appendChild(opt);
      });
    }
  },

  filterContacts() {
    const container = document.getElementById('contacts-grid-container');
    const statEl = document.getElementById('contacts-count-display');
    if (!container) return;

    const data = db.get();
    const list = data.students || [];

    const searchInput = document.getElementById('contact-search-input');
    const courseFilter = document.getElementById('contact-filter-course');
    const batchFilter = document.getElementById('contact-filter-batch');
    const statusFilter = document.getElementById('contact-filter-status');

    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const courseVal = courseFilter ? courseFilter.value : 'ALL';
    const batchVal = batchFilter ? batchFilter.value : 'ALL';
    const statusVal = statusFilter ? statusFilter.value : 'ALL';

    const matched = list.filter(s => {
      if (courseVal !== 'ALL' && s.course !== courseVal) return false;
      if (batchVal !== 'ALL' && s.batch !== batchVal) return false;
      if (statusVal !== 'ALL' && s.status !== statusVal) return false;

      if (query) {
        // Universal search: match against every single property/value of the student object
        const allText = Object.entries(s)
          .map(([k, v]) => typeof v === 'object' ? JSON.stringify(v) : String(v || ''))
          .join(' ')
          .toLowerCase();
        if (!allText.includes(query)) return false;
      }
      return true;
    });

    if (statEl) statEl.textContent = `Showing ${matched.length} of ${list.length} Students`;

    if (matched.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: 3.5rem 1rem;">
          <p style="font-size: 1.1rem; color: var(--text-muted);">No student contacts found matching your universal search criteria.</p>
          <button class="btn btn-outline mt-3" onclick="document.getElementById('contact-search-input').value=''; contacts.filterContacts();">Clear Search & Filters</button>
        </div>
      `;
      return;
    }

    let html = `<div class="form-grid">`;
    matched.forEach(s => {
      const avatarHtml = s.photo 
        ? `<img src="${s.photo}" style="width: 58px; height: 58px; border-radius: 50%; object-fit: cover; border: 2px solid var(--color-primary);">` 
        : `<div style="width: 58px; height: 58px; border-radius: 50%; background: var(--color-primary); color: #fff; font-size: 1.5rem; font-weight: 800; display: flex; align-items: center; justify-content: center;">${(s.name || 'U').charAt(0).toUpperCase()}</div>`;

      const phoneDisplay = s.phone ? `+91 ${utils.escapeHTML(s.phone)}` : 'No Phone Listed';
      const waDisplay = s.whatsapp ? `+91 ${utils.escapeHTML(s.whatsapp)}` : phoneDisplay;
      const emailDisplay = s.email ? utils.escapeHTML(s.email) : 'No Email Listed';
      const parentDisplay = s.fatherName || s.motherName ? utils.escapeHTML([s.fatherName ? `Father: ${s.fatherName}` : '', s.motherName ? `Mother: ${s.motherName}` : ''].filter(Boolean).join(' | ')) : 'Parents not listed';
      const addressDisplay = s.address ? utils.escapeHTML(s.address) : 'Address not listed';

      html += `
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; padding: 1.25rem;">
          <div>
            <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.8rem;">
              ${avatarHtml}
              <div style="flex: 1; min-width: 0;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.2rem;">
                  <span class="badge badge-primary" style="font-size: 0.72rem;">${utils.escapeHTML(s.admissionNumber)}</span>
                  <span class="badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}" style="font-size: 0.72rem;">${s.status || 'Active'}</span>
                </div>
                <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-main); margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${utils.escapeHTML(s.name)}">${utils.escapeHTML(s.name)}</h3>
                <p class="text-accent" style="font-size: 0.85rem; font-weight: 600; margin: 0.15rem 0 0;">${utils.escapeHTML(s.course)} (${utils.escapeHTML(s.batch)})</p>
              </div>
            </div>

            <div style="background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color); border-radius: 10px; padding: 0.85rem; font-size: 0.86rem; display: flex; flex-direction: column; gap: 0.45rem;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-muted); font-weight: 600;">📱 Phone:</span>
                <strong style="color: var(--text-main);">${phoneDisplay}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-muted); font-weight: 600;">💬 WhatsApp:</span>
                <strong style="color: #10b981;">${waDisplay}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-muted); font-weight: 600;">📧 Email:</span>
                <span style="color: var(--text-main); max-width: 65%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${emailDisplay}">${emailDisplay}</span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-muted); font-weight: 600;">👨‍👩‍👦 Parents:</span>
                <span style="color: var(--text-main); max-width: 65%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${parentDisplay}">${parentDisplay}</span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-muted); font-weight: 600;">📍 Address:</span>
                <span style="color: var(--text-main); max-width: 65%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${addressDisplay}">${addressDisplay}</span>
              </div>
            </div>
          </div>

          <!-- Direct Communication Action Bar -->
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; border-top: 1px solid var(--border-color); pt-3; padding-top: 0.75rem;">
            <button class="btn btn-outline flex flex-col items-center justify-center py-2" style="border-color: #3b82f6; color: #60a5fa;" title="Call Native Phone Dialer" onclick="contacts.callStudent('${s.phone}')">
              <span style="font-size: 1.25rem; line-height: 1;">📞</span>
              <span style="font-size: 0.72rem; font-weight: 700; margin-top: 0.2rem;">Call</span>
            </button>
            <button class="btn btn-outline flex flex-col items-center justify-center py-2" style="border-color: #10b981; color: #34d399;" title="Chat on WhatsApp" onclick="contacts.whatsappStudent('${s.whatsapp || s.phone}', '${utils.escapeHTML(s.name)}')">
              <span style="font-size: 1.25rem; line-height: 1;">💬</span>
              <span style="font-size: 0.72rem; font-weight: 700; margin-top: 0.2rem;">WhatsApp</span>
            </button>
            <button class="btn btn-outline flex flex-col items-center justify-center py-2" style="border-color: #f59e0b; color: #fbbf24;" title="Send SMS Message" onclick="contacts.smsStudent('${s.phone}')">
              <span style="font-size: 1.25rem; line-height: 1;">✉️</span>
              <span style="font-size: 0.72rem; font-weight: 700; margin-top: 0.2rem;">SMS</span>
            </button>
            <button class="btn btn-outline flex flex-col items-center justify-center py-2" style="border-color: #a855f7; color: #c084fc;" title="Send Email" onclick="contacts.emailStudent('${s.email || ''}', '${utils.escapeHTML(s.name)}')">
              <span style="font-size: 1.25rem; line-height: 1;">📧</span>
              <span style="font-size: 0.72rem; font-weight: 700; margin-top: 0.2rem;">Email</span>
            </button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;
  },

  cleanPhone(phone) {
    if (!phone) return '';
    const clean = String(phone).replace(/\D/g, '');
    if (clean.length === 10) return '+91' + clean;
    if (clean.length > 10 && (clean.startsWith('91') || clean.startsWith('0'))) {
      const trimmed = clean.startsWith('91') && clean.length === 12 ? clean.substring(2) : clean.replace(/^0+/, '');
      return '+91' + (trimmed.length === 10 ? trimmed : clean);
    }
    return '+' + clean;
  },

  callStudent(phone) {
    if (!phone) {
      return utils.showToast('No phone number available for this student.', 'error');
    }
    const formatted = this.cleanPhone(phone);
    window.location.href = `tel:${formatted}`;
  },

  whatsappStudent(whatsapp, name) {
    if (!whatsapp) {
      return utils.showToast('No WhatsApp or phone number available.', 'error');
    }
    const clean = String(whatsapp).replace(/\D/g, '');
    const phoneNum = clean.length === 10 ? `91${clean}` : clean;
    const greeting = encodeURIComponent(`Hello ${name}, connecting from Fly High Institute regarding your academic updates.`);
    window.open(`https://wa.me/${phoneNum}?text=${greeting}`, '_blank');
  },

  smsStudent(phone) {
    if (!phone) {
      return utils.showToast('No phone number available for SMS.', 'error');
    }
    const formatted = this.cleanPhone(phone);
    window.location.href = `sms:${formatted}`;
  },

  emailStudent(email, name) {
    if (!email) {
      return utils.showToast(`No email address registered for ${name}.`, 'error');
    }
    const subject = encodeURIComponent('Message from Fly High Institute');
    const body = encodeURIComponent(`Dear ${name},\n\nWe hope this email finds you well.\n\n\nWarm regards,\nFly High Institute`);
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
  }
};
