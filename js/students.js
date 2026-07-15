/* ==========================================================================
   STUDENT MANAGEMENT MODULE
   Fly High Institute Management System
   ========================================================================== */

const students = {
  currentPhotoBase64: '',
  currentSignatureBase64: '',
  editingStudentId: null,

  renderList(data) {
    const container = document.getElementById('students-grid-container');
    if (!container) return;

    const list = data.students || [];
    const filterCourse = document.getElementById('student-filter-course') ? document.getElementById('student-filter-course').value : 'ALL';
    const filterStatus = document.getElementById('student-filter-status') ? document.getElementById('student-filter-status').value : 'ALL';
    const searchQuery = document.getElementById('student-search-input') ? document.getElementById('student-search-input').value.trim().toLowerCase() : '';

    // Populate course filter dropdown if empty
    const courseSelect = document.getElementById('student-filter-course');
    if (courseSelect && courseSelect.options.length <= 1) {
      (data.courses || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name;
        courseSelect.appendChild(opt);
      });
    }

    const filtered = list.filter(s => {
      const matchCourse = filterCourse === 'ALL' || s.course === filterCourse;
      const matchStatus = filterStatus === 'ALL' || s.status === filterStatus;
      const matchQuery = !searchQuery || 
        s.name.toLowerCase().includes(searchQuery) || 
        s.phone.includes(searchQuery) || 
        s.admissionNumber.toLowerCase().includes(searchQuery) ||
        s.batch.toLowerCase().includes(searchQuery);
      return matchCourse && matchStatus && matchQuery;
    });

    // Update count header
    const countEl = document.getElementById('students-count-header');
    if (countEl) countEl.textContent = `Showing ${filtered.length} of ${list.length} Students`;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p>No students found matching current filters or search criteria.</p>
          <button class="btn btn-outline mt-3" onclick="students.resetFilters()">Clear Filters</button>
        </div>
      `;
      return;
    }

    let html = `<div class="form-grid">`;
    filtered.forEach(s => {
      const remaining = s.feeStructure ? s.feeStructure.remainingFees : 0;
      const avatarContent = s.photo ? `<img src="${s.photo}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">` : s.name.charAt(0).toUpperCase();

      html += `
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div class="flex justify-between items-center mb-3">
              <span class="badge badge-primary">${utils.escapeHTML(s.admissionNumber)}</span>
              <span class="badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}">${s.status}</span>
            </div>
            <div class="flex items-center gap-3 mb-3">
              <div class="avatar" style="width: 52px; height: 52px; font-size: 1.25rem; flex-shrink: 0;">${avatarContent}</div>
              <div>
                <h3 style="font-size: 1.15rem; font-weight: 700; line-height: 1.2;">${utils.escapeHTML(s.name)}</h3>
                <p class="text-muted" style="font-size: 0.85rem;">Batch: ${utils.escapeHTML(s.batch)}</p>
              </div>
            </div>
            <div style="font-size: 0.88rem; display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 1rem;">
              <div class="flex justify-between"><span class="text-muted">Course:</span> <strong>${utils.escapeHTML(s.course)}</strong></div>
              <div class="flex justify-between"><span class="text-muted">Phone:</span> <span>+91 ${utils.escapeHTML(s.phone)}</span></div>
              <div class="flex justify-between"><span class="text-muted">Remaining Fee:</span> <strong class="${remaining > 0 ? 'text-danger' : 'text-accent'}">${utils.formatCurrency(remaining)}</strong></div>
            </div>
          </div>
          <div class="flex gap-2 pt-3" style="border-top: 1px solid var(--border-color);">
            <button class="btn btn-outline" style="flex: 1; padding: 0.5rem; font-size: 0.82rem;" onclick="students.openAddModal('${s.id}')">Edit</button>
            <button class="btn btn-primary" style="flex: 1.5; padding: 0.5rem; font-size: 0.82rem;" onclick="app.navigateTo('student-profile', { studentId: '${s.id}' })">Profile</button>
            <button class="btn btn-icon" style="width: 36px; height: 36px;" title="WhatsApp" onclick="utils.sendWhatsApp('${s.whatsapp || s.phone}', 'Hello ${s.name}, reaching out from Fly High Institute.')">
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12c0 1.85.5 3.58 1.38 5.07L2 22l5.07-1.38C8.56 21.5 10.25 22 12 22c5.52 0 10-4.48 10-10S17.52 2 12 2z"></path></svg>
            </button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;
  },

  resetFilters() {
    const c = document.getElementById('student-filter-course');
    const s = document.getElementById('student-filter-status');
    const q = document.getElementById('student-search-input');
    if (c) c.value = 'ALL';
    if (s) s.value = 'ALL';
    if (q) q.value = '';
    this.renderList(db.get());
  },

  openAddModal(existingStudentId = null) {
    this.editingStudentId = existingStudentId;
    const modal = document.getElementById('student-modal');
    if (!modal) return;

    const data = db.get();
    const form = document.getElementById('student-form');
    const titleEl = document.getElementById('student-modal-title');

    // Populate course options in modal form datalist
    const courseDataList = document.getElementById('course-options-list');
    if (courseDataList) {
      courseDataList.innerHTML = '';
      (data.courses || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        courseDataList.appendChild(opt);
      });
    }

    if (existingStudentId) {
      const student = (data.students || []).find(s => s.id === existingStudentId);
      if (!student) return;
      titleEl.textContent = `Edit Student — ${student.name}`;

      document.getElementById('student-form-name').value = student.name || '';
      document.getElementById('student-form-admissionNo').value = student.admissionNumber || '';
      document.getElementById('student-form-father').value = student.fatherName || '';
      document.getElementById('student-form-mother').value = student.motherName || '';
      document.getElementById('student-form-gender').value = student.gender || 'Male';
      document.getElementById('student-form-dob').value = student.dob || '';
      document.getElementById('student-form-phone').value = student.phone || '';
      document.getElementById('student-form-whatsapp').value = student.whatsapp || '';
      document.getElementById('student-form-email').value = student.email || '';
      document.getElementById('student-form-address').value = student.address || '';
      document.getElementById('student-form-course').value = student.course || '';
      this.updateBatchOptions(student.course || '');
      document.getElementById('student-form-batch').value = student.batch || '';
      document.getElementById('student-form-faculty').value = student.faculty || '';
      document.getElementById('student-form-admissionDate').value = student.admissionDate || '';
      document.getElementById('student-form-courseFee').value = student.feeStructure ? student.feeStructure.courseFee : 0;
      document.getElementById('student-form-discount').value = student.feeStructure ? student.feeStructure.discount : 0;
      document.getElementById('student-form-status').value = student.status || 'Active';

      this.currentPhotoBase64 = student.photo || '';
      this.currentSignatureBase64 = student.signature || '';
      this.renderPhotoPreviews();
    } else {
      titleEl.textContent = 'New Admission Form';
      form.reset();
      document.getElementById('student-form-admissionDate').value = new Date().toISOString().split('T')[0];
      const nextNo = (data.students || []).length + 1;
      document.getElementById('student-form-admissionNo').value = `ADM/26/${String(nextNo).padStart(3, '0')}`;
      this.currentPhotoBase64 = '';
      this.currentSignatureBase64 = '';
      this.renderPhotoPreviews();
    }

    modal.classList.add('active');
  },

  updateBatchOptions(courseName) {
    const batchDataList = document.getElementById('batch-options-list');
    const courseFeeEl = document.getElementById('student-form-courseFee');
    if (!batchDataList) return;

    batchDataList.innerHTML = '';
    const data = db.get();
    const courseObj = (data.courses || []).find(c => c.name.toLowerCase() === (courseName || '').trim().toLowerCase());
    if (courseObj) {
      (courseObj.batches || []).forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        batchDataList.appendChild(opt);
      });
      if (courseFeeEl && !this.editingStudentId && courseObj.fee) {
        courseFeeEl.value = courseObj.fee || 0;
      }
    } else {
      // If custom course or empty, show all available batches across courses as suggestions
      const allBatches = new Set();
      (data.courses || []).forEach(c => (c.batches || []).forEach(b => allBatches.add(b)));
      allBatches.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        batchDataList.appendChild(opt);
      });
    }
  },

  async handleFileChange(inputEl, type) {
    const file = inputEl.files[0];
    if (!file || !utils.validateImage(file)) return;
    try {
      const base64 = await utils.fileToBase64(file);
      if (type === 'photo') {
        this.currentPhotoBase64 = base64;
      } else {
        this.currentSignatureBase64 = base64;
      }
      this.renderPhotoPreviews();
      utils.showToast(`${type === 'photo' ? 'Photo' : 'Signature'} uploaded successfully!`, 'success');
    } catch (err) {
      utils.showToast('Error reading image file.', 'error');
    }
  },

  renderPhotoPreviews() {
    const photoPreview = document.getElementById('student-photo-preview');
    const sigPreview = document.getElementById('student-sig-preview');
    if (photoPreview) {
      photoPreview.innerHTML = this.currentPhotoBase64 
        ? `<img src="${this.currentPhotoBase64}" style="width: 80px; height: 80px; object-fit: cover; border-radius: 12px; border: 2px solid var(--color-primary);">` 
        : `<span class="text-muted" style="font-size: 0.8rem;">No Photo</span>`;
    }
    if (sigPreview) {
      sigPreview.innerHTML = this.currentSignatureBase64 
        ? `<img src="${this.currentSignatureBase64}" style="width: 120px; height: 50px; object-fit: contain; border: 1px solid var(--border-color); border-radius: 6px; background: #fff;">` 
        : `<span class="text-muted" style="font-size: 0.8rem;">No Signature</span>`;
    }
  },

  saveStudent(event) {
    event.preventDefault();
    const data = db.get();
    const name = document.getElementById('student-form-name').value.trim() || 'Unnamed Student';
    const nextNo = (data.students || []).length + 1;
    const admissionNo = document.getElementById('student-form-admissionNo').value.trim() || `ADM/26/${String(nextNo).padStart(3, '0')}`;
    const phone = document.getElementById('student-form-phone').value.trim();
    const course = document.getElementById('student-form-course').value.trim() || 'General Course';
    const batch = document.getElementById('student-form-batch').value.trim() || 'General Batch';

    if (phone && !utils.validatePhone(phone)) {
      return utils.showToast('Please enter a valid 10-digit Indian phone number.', 'error');
    }

    const courseFee = Number(document.getElementById('student-form-courseFee').value) || 0;
    const discount = Number(document.getElementById('student-form-discount').value) || 0;

    // Dynamically register custom course or batch if new
    if (!data.courses) data.courses = [];
    let courseObj = data.courses.find(c => c.name.toLowerCase() === course.toLowerCase());
    if (!courseObj) {
      courseObj = { name: course, duration: '1 Year', fee: courseFee || 50000, batches: [batch] };
      data.courses.push(courseObj);
    } else if (batch && !(courseObj.batches || []).some(b => b.toLowerCase() === batch.toLowerCase())) {
      if (!courseObj.batches) courseObj.batches = [];
      courseObj.batches.push(batch);
    }

    if (this.editingStudentId) {
      const student = (data.students || []).find(s => s.id === this.editingStudentId);
      if (student) {
        student.name = name;
        student.admissionNumber = admissionNo;
        student.fatherName = document.getElementById('student-form-father').value.trim();
        student.motherName = document.getElementById('student-form-mother').value.trim();
        student.gender = document.getElementById('student-form-gender').value;
        student.dob = document.getElementById('student-form-dob').value;
        student.phone = phone;
        student.whatsapp = document.getElementById('student-form-whatsapp').value.trim() || phone;
        student.email = document.getElementById('student-form-email').value.trim();
        student.address = document.getElementById('student-form-address').value.trim();
        student.course = course;
        student.batch = batch;
        student.faculty = document.getElementById('student-form-faculty').value.trim();
        student.status = document.getElementById('student-form-status').value;
        student.photo = this.currentPhotoBase64;
        student.signature = this.currentSignatureBase64;

        if (student.feeStructure) {
          student.feeStructure.courseFee = courseFee;
          student.feeStructure.discount = discount;
          student.feeStructure.totalPayable = courseFee - discount + (student.feeStructure.lateFine || 0);
          student.feeStructure.remainingFees = Math.max(0, student.feeStructure.totalPayable - (student.feeStructure.paidAmount || 0));
        }
      }
      utils.showToast('Student details updated successfully!', 'success');
    } else {
      // Check duplicate phone or admission number only if they provided one that conflicts
      if (phone || admissionNo) {
        const exists = (data.students || []).some(s => (phone && s.phone && s.phone === phone) || (admissionNo && s.admissionNumber === admissionNo));
        if (exists) {
          return utils.showToast('A student with this phone number or admission number already exists!', 'error');
        }
      }

      const totalPayable = Math.max(0, courseFee - discount);
      const newStudent = {
        id: `FHI-2026-${String((data.students || []).length + 101).slice(-3)}`,
        admissionNumber: admissionNo,
        name,
        fatherName: document.getElementById('student-form-father').value.trim(),
        motherName: document.getElementById('student-form-mother').value.trim(),
        gender: document.getElementById('student-form-gender').value,
        dob: document.getElementById('student-form-dob').value,
        age: 18,
        phone,
        whatsapp: document.getElementById('student-form-whatsapp').value.trim() || phone,
        email: document.getElementById('student-form-email').value.trim(),
        address: document.getElementById('student-form-address').value.trim(),
        course,
        batch,
        faculty: document.getElementById('student-form-faculty').value.trim(),
        admissionDate: document.getElementById('student-form-admissionDate').value,
        status: document.getElementById('student-form-status').value,
        photo: this.currentPhotoBase64,
        signature: this.currentSignatureBase64,
        feeStructure: {
          courseFee,
          registrationFee: 2000,
          admissionFee: 3000,
          discount,
          lateFine: 0,
          totalPayable,
          paidAmount: 0,
          remainingFees: totalPayable,
          installments: [
            { title: "1st Installment (Admission)", amount: Math.round(totalPayable / 2), status: "Pending", dueDate: new Date().toISOString().split('T')[0], paidDate: "" },
            { title: "2nd Installment (Semester 2)", amount: totalPayable - Math.round(totalPayable / 2), status: "Pending", dueDate: new Date(Date.now() + 90*24*60*60*1000).toISOString().split('T')[0], paidDate: "" }
          ]
        },
        payments: [],
        attendance: {}
      };

      if (!data.students) data.students = [];
      data.students.push(newStudent);
      utils.showToast('New student admitted successfully!', 'success');
    }

    db.save();
    document.getElementById('student-modal').classList.remove('active');
    this.renderList(data);
  },

  deleteStudent(studentId) {
    const data = db.get();
    const student = (data.students || []).find(s => s.id === studentId);
    if (!student) return;

    utils.confirmDialog(
      'Protected Delete Confirmation',
      `Are you absolutely sure you want to permanently delete the record of "${student.name}" (${student.admissionNumber})? This will also remove their complete fee and attendance history.`,
      () => {
        data.students = data.students.filter(s => s.id !== studentId);
        db.save();
        utils.showToast(`Student "${student.name}" deleted.`, 'info');
        app.navigateTo('students');
      }
    );
  },

  renderProfile(studentId) {
    const container = document.getElementById('student-profile-container');
    if (!container) return;

    const data = db.get();
    const s = (data.students || []).find(x => x.id === studentId);
    if (!s) {
      container.innerHTML = `<div class="empty-state"><p>Student profile not found.</p><button class="btn btn-primary mt-3" onclick="app.navigateTo('students')">Back to Students</button></div>`;
      return;
    }

    const avatarContent = s.photo ? `<img src="${s.photo}" style="width: 110px; height: 110px; object-fit: cover; border-radius: 50%; border: 3px solid var(--color-primary);">` : `<div class="avatar" style="width: 110px; height: 110px; font-size: 3rem;">${s.name.charAt(0).toUpperCase()}</div>`;
    const remaining = s.feeStructure ? s.feeStructure.remainingFees : 0;

    let installmentsHtml = '';
    if (s.feeStructure && s.feeStructure.installments) {
      s.feeStructure.installments.forEach((inst, idx) => {
        const isPaid = inst.status === 'Paid';
        installmentsHtml += `
          <tr>
            <td><strong>${utils.escapeHTML(inst.title)}</strong></td>
            <td>${utils.formatDate(inst.dueDate)}</td>
            <td><strong>${utils.formatCurrency(inst.amount)}</strong></td>
            <td><span class="badge ${isPaid ? 'badge-success' : 'badge-warning'}">${inst.status}</span></td>
            <td>
              ${isPaid 
                ? `<span class="text-muted" style="font-size: 0.8rem;">Paid on ${utils.formatDate(inst.paidDate)}</span>`
                : `<button class="btn btn-accent" style="padding: 0.35rem 0.75rem; font-size: 0.8rem;" onclick="payments.openCollectModal('${s.id}', ${idx})">Collect Now</button>`
              }
            </td>
          </tr>
        `;
      });
    }

    let paymentsHtml = '';
    if (s.payments && s.payments.length > 0) {
      s.payments.forEach(p => {
        paymentsHtml += `
          <tr>
            <td><strong>${utils.escapeHTML(p.receiptId)}</strong></td>
            <td>${utils.formatDate(p.date)}</td>
            <td><span class="badge badge-primary">${p.mode}</span></td>
            <td><strong>${utils.formatCurrency(p.amount)}</strong></td>
            <td><button class="btn btn-outline" style="padding: 0.35rem 0.75rem; font-size: 0.8rem;" onclick="payments.openReceiptModal('${s.id}', '${p.receiptId}')">View Receipt</button></td>
          </tr>
        `;
      });
    } else {
      paymentsHtml = `<tr><td colspan="5" class="text-center text-muted" style="padding: 1.5rem;">No payment transactions recorded yet.</td></tr>`;
    }

    container.innerHTML = `
      <div class="flex justify-between items-center mb-4">
        <button class="btn btn-outline" onclick="app.navigateTo('students')">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7"></path></svg> Back to Students
        </button>
        <div class="flex gap-2">
          <button class="btn btn-outline" onclick="app.navigateTo('idcard', { studentId: '${s.id}' })">Generate ID Card</button>
          <button class="btn btn-primary" onclick="students.openAddModal('${s.id}')">Edit Profile</button>
          <button class="btn btn-danger" onclick="students.deleteStudent('${s.id}')">Delete</button>
        </div>
      </div>

      <!-- Top Banner Card -->
      <div class="card mb-4" style="background: linear-gradient(135deg, var(--bg-card), var(--bg-surface));">
        <div class="flex flex-col md:flex-row items-center gap-6" style="display: flex; flex-wrap: wrap; align-items: center; gap: 1.5rem;">
          ${avatarContent}
          <div style="flex: 1;">
            <div class="flex items-center gap-3 mb-1">
              <h1 style="font-size: 1.8rem;">${utils.escapeHTML(s.name)}</h1>
              <span class="badge badge-primary">${utils.escapeHTML(s.admissionNumber)}</span>
              <span class="badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}">${s.status}</span>
            </div>
            <p class="text-muted mb-3" style="font-size: 1rem;">Course: <strong class="text-main">${utils.escapeHTML(s.course)}</strong> (${utils.escapeHTML(s.batch)})</p>
            <div class="flex gap-2" style="flex-wrap: wrap;">
              <button class="btn btn-outline" style="padding: 0.45rem 0.85rem;" onclick="utils.callPhone('${s.phone}')">📞 Call Student</button>
              <button class="btn btn-accent" style="padding: 0.45rem 0.85rem;" onclick="utils.sendWhatsApp('${s.whatsapp || s.phone}', 'Hello ${s.name}, reaching out from Fly High Institute.')">💬 WhatsApp</button>
              <button class="btn btn-outline" style="padding: 0.45rem 0.85rem;" onclick="utils.sendSMS('${s.phone}', 'Hello ${s.name}, from Fly High Institute.')">✉️ SMS</button>
              ${s.emergencyContact ? `<button class="btn btn-outline text-danger" style="padding: 0.45rem 0.85rem;" onclick="utils.callPhone('${s.emergencyContact}')">🚨 Emergency Call</button>` : ''}
            </div>
          </div>
          <div class="card" style="padding: 1.25rem; min-width: 240px; text-align: center; border-color: var(--color-primary);">
            <p class="text-muted" style="font-size: 0.85rem; text-transform: uppercase;">Fee Status</p>
            <h2 style="font-size: 1.85rem; margin: 0.3rem 0;" class="${remaining > 0 ? 'text-danger' : 'text-accent'}">${utils.formatCurrency(remaining)}</h2>
            <p style="font-size: 0.85rem;" class="text-muted">${remaining > 0 ? 'Remaining Due Balance' : 'Full Fees Cleared!'}</p>
            ${remaining > 0 ? `<button class="btn btn-accent w-full mt-3" onclick="payments.openCollectModal('${s.id}')">Collect Fee Now</button>` : ''}
          </div>
        </div>
      </div>

      <!-- Details & Ledger Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 1.5rem; margin-bottom: 1.5rem;">
        <div class="card">
          <h3 style="font-size: 1.25rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.75rem; margin-bottom: 1rem;">Personal & Academic Information</h3>
          <div style="display: flex; flex-direction: column; gap: 0.7rem; font-size: 0.94rem;">
            <div class="flex justify-between"><span class="text-muted">Father's Name:</span> <strong>${utils.escapeHTML(s.fatherName || 'N/A')}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Mother's Name:</span> <strong>${utils.escapeHTML(s.motherName || 'N/A')}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Gender & DOB:</span> <strong>${s.gender || 'N/A'}, ${utils.formatDate(s.dob)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Phone Number:</span> <strong>+91 ${utils.escapeHTML(s.phone)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Email Address:</span> <strong>${utils.escapeHTML(s.email || 'N/A')}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Assigned Faculty:</span> <strong>${utils.escapeHTML(s.faculty || 'Unassigned')}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Admission Date:</span> <strong>${utils.formatDate(s.admissionDate)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Residential Address:</span> <span style="max-width: 60%; text-align: right;">${utils.escapeHTML(s.address || 'N/A')}</span></div>
          </div>
        </div>

        <div class="card">
          <div class="flex justify-between items-center border-bottom pb-3 mb-3" style="border-bottom: 1px solid var(--border-color); padding-bottom: 0.75rem; margin-bottom: 1rem;">
            <h3 style="font-size: 1.25rem;">Fee Structure Summary</h3>
            <button class="btn btn-outline" style="padding: 0.35rem 0.75rem; font-size: 0.82rem;" onclick="fees.openEditStructureModal('${s.id}')">Adjust Fees</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.7rem; font-size: 0.94rem;">
            <div class="flex justify-between"><span class="text-muted">Base Course Fee:</span> <strong>${utils.formatCurrency(s.feeStructure ? s.feeStructure.courseFee : 0)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Discount Applied:</span> <strong class="text-accent">- ${utils.formatCurrency(s.feeStructure ? s.feeStructure.discount : 0)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Late Fine / Extra:</span> <strong class="text-warning">+ ${utils.formatCurrency(s.feeStructure ? s.feeStructure.lateFine : 0)}</strong></div>
            <div class="flex justify-between" style="border-top: 1px solid var(--border-color); padding-top: 0.5rem;"><span class="text-muted">Total Payable:</span> <strong style="font-size: 1.1rem;">${utils.formatCurrency(s.feeStructure ? s.feeStructure.totalPayable : 0)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Total Amount Paid:</span> <strong class="text-accent" style="font-size: 1.1rem;">${utils.formatCurrency(s.feeStructure ? s.feeStructure.paidAmount : 0)}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Remaining Balance:</span> <strong class="${remaining > 0 ? 'text-danger' : 'text-accent'}" style="font-size: 1.15rem;">${utils.formatCurrency(remaining)}</strong></div>
          </div>
        </div>
      </div>

      <!-- Fee Installments Table -->
      <div class="card mb-4">
        <h3 style="font-size: 1.25rem; margin-bottom: 1rem;">Fee Installment Plan</h3>
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Installment Title</th>
                <th>Due Date</th>
                <th>Amount Due</th>
                <th>Status</th>
                <th>Action / Payment Date</th>
              </tr>
            </thead>
            <tbody>
              ${installmentsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Payment History Table -->
      <div class="card">
        <h3 style="font-size: 1.25rem; margin-bottom: 1rem;">Payment Transaction History</h3>
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Receipt ID</th>
                <th>Payment Date</th>
                <th>Payment Mode</th>
                <th>Amount Paid</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${paymentsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
};
