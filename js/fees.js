/* ==========================================================================
   FEE MANAGEMENT MODULE
   Fly High Institute Management System
   ========================================================================== */

const fees = {
  renderFeesList(data) {
    const container = document.getElementById('fees-grid-container');
    if (!container) return;

    const list = data.students || [];
    const filterCourse = document.getElementById('fee-filter-course') ? document.getElementById('fee-filter-course').value : 'ALL';
    const filterStatus = document.getElementById('fee-filter-status') ? document.getElementById('fee-filter-status').value : 'ALL';
    const searchQuery = document.getElementById('fee-search-input') ? document.getElementById('fee-search-input').value.trim().toLowerCase() : '';

    // Populate course filter dropdown if empty
    const courseSelect = document.getElementById('fee-filter-course');
    if (courseSelect && courseSelect.options.length <= 1) {
      (data.courses || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name;
        courseSelect.appendChild(opt);
      });
    }

    let totalPayableSum = 0;
    let totalCollectedSum = 0;
    let totalPendingSum = 0;

    list.forEach(s => {
      if (s.feeStructure) {
        totalPayableSum += s.feeStructure.totalPayable || 0;
        totalCollectedSum += s.feeStructure.paidAmount || 0;
        totalPendingSum += s.feeStructure.remainingFees || 0;
      }
    });

    // Update summary counters
    if (document.getElementById('fee-summary-total')) document.getElementById('fee-summary-total').textContent = utils.formatCurrency(totalPayableSum);
    if (document.getElementById('fee-summary-collected')) document.getElementById('fee-summary-collected').textContent = utils.formatCurrency(totalCollectedSum);
    if (document.getElementById('fee-summary-pending')) document.getElementById('fee-summary-pending').textContent = utils.formatCurrency(totalPendingSum);

    const filtered = list.filter(s => {
      const remaining = s.feeStructure ? s.feeStructure.remainingFees : 0;
      const statusMatch = filterStatus === 'ALL' ||
        (filterStatus === 'PENDING' && remaining > 0) ||
        (filterStatus === 'CLEARED' && remaining === 0);
      const courseMatch = filterCourse === 'ALL' || s.course === filterCourse;
      const queryMatch = !searchQuery ||
        s.name.toLowerCase().includes(searchQuery) ||
        s.admissionNumber.toLowerCase().includes(searchQuery) ||
        s.phone.includes(searchQuery);
      return statusMatch && courseMatch && queryMatch;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding: 2rem;">No student fee records matching current filters.</td></tr>`;
      return;
    }

    let rowsHtml = '';
    filtered.forEach(s => {
      const fs = s.feeStructure || { totalPayable: 0, paidAmount: 0, remainingFees: 0 };
      const isCleared = fs.remainingFees === 0;

      rowsHtml += `
        <tr>
          <td>
            <strong>${utils.escapeHTML(s.name)}</strong><br>
            <span class="text-muted" style="font-size: 0.8rem;">${utils.escapeHTML(s.admissionNumber)}</span>
          </td>
          <td>${utils.escapeHTML(s.course)}<br><span class="text-muted" style="font-size: 0.8rem;">${utils.escapeHTML(s.batch)}</span></td>
          <td><strong>${utils.formatCurrency(fs.totalPayable)}</strong></td>
          <td class="text-accent"><strong>${utils.formatCurrency(fs.paidAmount)}</strong></td>
          <td class="${fs.remainingFees > 0 ? 'text-danger' : 'text-accent'}"><strong>${utils.formatCurrency(fs.remainingFees)}</strong></td>
          <td><span class="badge ${isCleared ? 'badge-success' : 'badge-warning'}">${isCleared ? 'Cleared' : 'Pending Due'}</span></td>
          <td>
            <div class="flex gap-2">
              ${!isCleared ? `<button class="btn btn-accent" style="padding: 0.38rem 0.8rem; font-size: 0.82rem;" onclick="payments.openCollectModal('${s.id}')">Collect Fee</button>` : ''}
              <button class="btn btn-outline" style="padding: 0.38rem 0.8rem; font-size: 0.82rem;" onclick="fees.openEditStructureModal('${s.id}')">Adjust</button>
            </div>
          </td>
        </tr>
      `;
    });

    container.innerHTML = rowsHtml;
  },

  openEditStructureModal(studentId) {
    const data = db.get();
    const student = (data.students || []).find(s => s.id === studentId);
    if (!student || !student.feeStructure) return;

    const modal = document.getElementById('fee-adjust-modal');
    if (!modal) return;

    document.getElementById('fee-adjust-studentId').value = student.id;
    document.getElementById('fee-adjust-studentName').textContent = `${student.name} (${student.admissionNumber})`;
    document.getElementById('fee-adjust-courseFee').value = student.feeStructure.courseFee || 0;
    document.getElementById('fee-adjust-discount').value = student.feeStructure.discount || 0;
    document.getElementById('fee-adjust-lateFine').value = student.feeStructure.lateFine || 0;

    modal.classList.add('active');
  },

  saveAdjustment(event) {
    event.preventDefault();
    const studentId = document.getElementById('fee-adjust-studentId').value;
    const courseFee = Number(document.getElementById('fee-adjust-courseFee').value) || 0;
    const discount = Number(document.getElementById('fee-adjust-discount').value) || 0;
    const lateFine = Number(document.getElementById('fee-adjust-lateFine').value) || 0;

    const data = db.get();
    const student = (data.students || []).find(s => s.id === studentId);
    if (!student || !student.feeStructure) return;

    student.feeStructure.courseFee = courseFee;
    student.feeStructure.discount = discount;
    student.feeStructure.lateFine = lateFine;
    student.feeStructure.totalPayable = Math.max(0, courseFee - discount + lateFine);
    student.feeStructure.remainingFees = Math.max(0, student.feeStructure.totalPayable - (student.feeStructure.paidAmount || 0));

    db.save();
    document.getElementById('fee-adjust-modal').classList.remove('active');
    utils.showToast(`Fee structure updated for ${student.name}`, 'success');

    if (app.currentView === 'student-profile') {
      students.renderProfile(student.id);
    } else {
      this.renderFeesList(data);
    }
  }
};
