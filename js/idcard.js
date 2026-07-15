/* ==========================================================================
   STUDENT ID CARD GENERATOR MODULE
   Fly High Institute Management System
   ========================================================================== */

const idcard = {
  activeStudentId: null,

  renderIDCardView(studentId = null) {
    const container = document.getElementById('idcard-preview-area');
    const selectEl = document.getElementById('idcard-student-select');
    if (!container || !selectEl) return;

    const data = db.get();
    const studentsList = data.students || [];

    // Populate student selector
    selectEl.innerHTML = '<option value="">-- Select Student to Generate ID Card --</option>';
    studentsList.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.name} (${s.admissionNumber}) — ${s.batch}`;
      if (studentId && s.id === studentId) opt.selected = true;
      selectEl.appendChild(opt);
    });

    if (!selectEl.hasAttribute('data-bound')) {
      selectEl.setAttribute('data-bound', 'true');
      selectEl.addEventListener('change', () => {
        if (selectEl.value) {
          this.activeStudentId = selectEl.value;
          this.generateCard(selectEl.value);
        } else {
          container.innerHTML = `<div class="empty-state"><p>Please select a student from the dropdown above.</p></div>`;
        }
      });
    }

    if (studentId) {
      this.activeStudentId = studentId;
      selectEl.value = studentId;
      this.generateCard(studentId);
    } else if (studentsList.length > 0) {
      this.activeStudentId = studentsList[0].id;
      selectEl.value = studentsList[0].id;
      this.generateCard(studentsList[0].id);
    }
  },

  generateCard(studentId) {
    const container = document.getElementById('idcard-preview-area');
    if (!container) return;

    const data = db.get();
    const s = (data.students || []).find(x => x.id === studentId);
    if (!s) return;

    const settings = (data.settings || {});
    const avatarContent = s.photo 
      ? `<img src="${s.photo}" style="width: 110px; height: 110px; object-fit: cover; border-radius: 50%; border: 4px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.3); margin: 0 auto;">` 
      : `<div style="width: 110px; height: 110px; border-radius: 50%; background: #3b82f6; color: #fff; font-size: 3rem; font-weight: 800; display: flex; align-items: center; justify-content: center; border: 4px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.3); margin: 0 auto;">${s.name.charAt(0).toUpperCase()}</div>`;

    // Simulated SVG Barcode lines based on admission number
    let barcodeSvg = `<svg height="38" width="220" style="margin: 0 auto; display: block;">`;
    let xPos = 5;
    for (let i = 0; i < 42; i++) {
      const w = ((i * 7 + s.admissionNumber.charCodeAt(i % s.admissionNumber.length)) % 3) + 1;
      barcodeSvg += `<rect x="${xPos}" y="0" width="${w}" height="38" fill="#0f172a" />`;
      xPos += w + ((i % 2 === 0) ? 2 : 1);
    }
    barcodeSvg += `</svg>`;

    // PVC Card dimensions: standard 85.6mm x 54mm (approx 340px x 530px vertical or horizontal)
    container.innerHTML = `
      <div class="flex flex-col md:flex-row justify-center items-center gap-6 print-area" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 2rem; padding: 1.5rem;">
        
        <!-- FRONT SIDE OF ID CARD -->
        <div class="card idcard-front" style="width: 330px; height: 520px; padding: 0; background: #ffffff; color: #0f172a; border-radius: 18px; border: 2px solid #cbd5e1; box-shadow: var(--shadow-xl); overflow: hidden; position: relative; display: flex; flex-direction: column; justify-content: space-between;">
          <!-- Top Royal Header -->
          <div style="background: linear-gradient(135deg, #1e40af, #3b82f6); color: #fff; padding: 1.25rem 1rem 3.2rem; text-align: center; position: relative; border-radius: 0 0 50% 50% / 0 0 35px 35px;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin-bottom: 0.3rem;">
              <img src="./assets/logo/logo.png" style="width: 32px; height: 32px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">
              <span style="font-weight: 800; font-size: 1.15rem; letter-spacing: 0.02em;">${utils.escapeHTML(settings.instituteName || 'FLY HIGH INSTITUTE')}</span>
            </div>
            <span style="font-size: 0.72rem; opacity: 0.9; text-transform: uppercase; font-weight: 600;">Student Identity Card</span>
          </div>

          <!-- Photo placement overlapping header -->
          <div style="margin-top: -65px; text-align: center; z-index: 10;">
            ${avatarContent}
            <h3 style="font-size: 1.35rem; font-weight: 800; color: #0f172a; margin: 0.6rem 0 0.1rem;">${utils.escapeHTML(s.name)}</h3>
            <span style="background: #e2e8f0; color: #1e40af; font-size: 0.78rem; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 999px;">${utils.escapeHTML(s.admissionNumber)}</span>
          </div>

          <!-- Details section -->
          <div style="padding: 0 1.5rem 0.5rem; font-size: 0.85rem; display: flex; flex-direction: column; gap: 0.4rem;">
            <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding-bottom: 0.25rem;">
              <span style="color: #64748b; font-weight: 600;">Course:</span>
              <strong style="color: #1e40af; text-align: right; max-width: 65%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${utils.escapeHTML(s.course)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding-bottom: 0.25rem;">
              <span style="color: #64748b; font-weight: 600;">Batch:</span>
              <strong>${utils.escapeHTML(s.batch)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding-bottom: 0.25rem;">
              <span style="color: #64748b; font-weight: 600;">Phone:</span>
              <strong>+91 ${utils.escapeHTML(s.phone)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748b; font-weight: 600;">Emergency:</span>
              <strong style="color: #ef4444;">+91 ${utils.escapeHTML(s.emergencyContact || s.phone)}</strong>
            </div>
          </div>

          <!-- Footer Barcode -->
          <div style="background: #f8fafc; padding: 0.6rem 1rem; text-align: center; border-top: 1px solid #e2e8f0;">
            ${barcodeSvg}
            <span style="font-size: 0.7rem; font-family: monospace; color: #64748b; letter-spacing: 0.1em; display: block; margin-top: 0.15rem;">${s.id}</span>
          </div>
        </div>

        <!-- BACK SIDE OF ID CARD -->
        <div class="card idcard-back" style="width: 330px; height: 520px; padding: 1.5rem; background: #ffffff; color: #0f172a; border-radius: 18px; border: 2px solid #cbd5e1; box-shadow: var(--shadow-xl); position: relative; display: flex; flex-direction: column; justify-content: space-between; text-align: center;">
          <div>
            <h4 style="font-size: 0.95rem; font-weight: 800; color: #1e40af; text-transform: uppercase; border-bottom: 2px solid #1e40af; padding-bottom: 0.5rem; margin-bottom: 1rem;">Terms & Rules</h4>
            <ul style="text-align: left; font-size: 0.78rem; color: #475569; padding-left: 1.2rem; line-height: 1.6; display: flex; flex-direction: column; gap: 0.4rem;">
              <li>This identity card is strictly non-transferable and remains the property of Fly High Institute.</li>
              <li>Students must carry and display this card inside institute premises and classrooms at all times.</li>
              <li>In case of loss or damage, immediate notification must be given to the administration along with ₹200 reissue fee.</li>
              <li>Valid for the academic duration of the enrolled batch.</li>
            </ul>
          </div>

          <div style="margin: 0.8rem 0;">
            <div style="background: #f1f5f9; padding: 0.8rem; border-radius: 12px; display: inline-block; border: 1px solid #e2e8f0;">
              <!-- Simulated QR Code -->
              <svg viewBox="0 0 100 100" width="100" height="100">
                <rect x="10" y="10" width="28" height="28" fill="#1e40af" />
                <rect x="15" y="15" width="18" height="18" fill="#ffffff" />
                <rect x="20" y="20" width="8" height="8" fill="#1e40af" />
                <rect x="62" y="10" width="28" height="28" fill="#1e40af" />
                <rect x="67" y="15" width="18" height="18" fill="#ffffff" />
                <rect x="72" y="20" width="8" height="8" fill="#1e40af" />
                <rect x="10" y="62" width="28" height="28" fill="#1e40af" />
                <rect x="15" y="67" width="18" height="18" fill="#ffffff" />
                <rect x="20" y="72" width="8" height="8" fill="#1e40af" />
                <rect x="46" y="10" width="10" height="10" fill="#059669" />
                <rect x="46" y="28" width="10" height="10" fill="#0f172a" />
                <rect x="62" y="46" width="28" height="10" fill="#0f172a" />
                <rect x="46" y="62" width="10" height="28" fill="#059669" />
              </svg>
            </div>
            <p style="font-size: 0.7rem; color: #64748b; margin-top: 0.3rem;">Scan to verify student status</p>
          </div>

          <div style="border-top: 1px dashed #cbd5e1; padding-top: 0.8rem;">
            <p style="font-size: 0.75rem; font-weight: 700; color: #0f172a; margin: 0 0 0.2rem;">${utils.escapeHTML(settings.instituteName || 'Fly High Institute')}</p>
            <p style="font-size: 0.72rem; color: #64748b; margin: 0;">${utils.escapeHTML(settings.address || 'MG Road, Sector 14, New Delhi')}</p>
            <p style="font-size: 0.72rem; color: #64748b; margin: 0;">Helpline: ${settings.phone}</p>
          </div>
        </div>

      </div>
    `;
  }
};
