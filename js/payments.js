/* ==========================================================================
   PAYMENTS & RECEIPT MODULE
   Fly High Institute Management System
   ========================================================================== */

const payments = {
  activeStudentId: null,
  activeInstallmentIndex: null,

  openCollectModal(studentId, installmentIndex = null) {
    this.activeStudentId = studentId;
    this.activeInstallmentIndex = installmentIndex;

    const data = db.get();
    const s = (data.students || []).find(x => x.id === studentId);
    if (!s || !s.feeStructure) return;

    const modal = document.getElementById('payment-modal');
    if (!modal) return;

    document.getElementById('pay-student-info').textContent = `${s.name} (${s.admissionNumber}) — ${s.course}`;
    
    let suggestedAmount = s.feeStructure.remainingFees;
    if (installmentIndex !== null && s.feeStructure.installments && s.feeStructure.installments[installmentIndex]) {
      suggestedAmount = s.feeStructure.installments[installmentIndex].amount;
    }

    document.getElementById('pay-amount').value = suggestedAmount;
    document.getElementById('pay-mode').value = 'UPI';
    document.getElementById('pay-reference').value = `UPI/${Math.floor(100000000000 + Math.random() * 900000000000)}/ICICI`;
    document.getElementById('pay-remarks').value = installmentIndex !== null ? `Fee payment for ${s.feeStructure.installments[installmentIndex].title}` : 'Tuition fee collection';
    document.getElementById('pay-date').value = new Date().toISOString().split('T')[0];

    modal.classList.add('active');
  },

  processPayment(event) {
    event.preventDefault();
    if (!this.activeStudentId) return;

    const data = db.get();
    const s = (data.students || []).find(x => x.id === this.activeStudentId);
    if (!s || !s.feeStructure) return;

    const amount = Number(document.getElementById('pay-amount').value) || 0;
    const mode = document.getElementById('pay-mode').value;
    const reference = document.getElementById('pay-reference').value.trim();
    const remarks = document.getElementById('pay-remarks').value.trim();
    const date = document.getElementById('pay-date').value || new Date().toISOString().split('T')[0];

    if (amount <= 0) {
      return utils.showToast('Payment amount must be greater than zero.', 'error');
    }
    if (amount > s.feeStructure.remainingFees) {
      return utils.showToast(`Amount cannot exceed total remaining dues of ${utils.formatCurrency(s.feeStructure.remainingFees)}`, 'error');
    }

    const receiptId = `REC-2026-${Math.floor(800 + Math.random() * 9000)}`;
    const paymentRecord = {
      receiptId,
      date,
      amount,
      mode,
      reference: reference || `${mode}/TRANS-${Date.now()}`,
      remarks: remarks || 'Fee payment'
    };

    if (!s.payments) s.payments = [];
    s.payments.unshift(paymentRecord);

    s.feeStructure.paidAmount = (s.feeStructure.paidAmount || 0) + amount;
    s.feeStructure.remainingFees = Math.max(0, s.feeStructure.totalPayable - s.feeStructure.paidAmount);

    // Update specific installment status if applicable
    if (this.activeInstallmentIndex !== null && s.feeStructure.installments && s.feeStructure.installments[this.activeInstallmentIndex]) {
      s.feeStructure.installments[this.activeInstallmentIndex].status = 'Paid';
      s.feeStructure.installments[this.activeInstallmentIndex].paidDate = date;
    } else if (s.feeStructure.installments) {
      // Auto-check installments from first pending
      let budget = amount;
      s.feeStructure.installments.forEach(inst => {
        if (inst.status !== 'Paid' && budget >= inst.amount) {
          inst.status = 'Paid';
          inst.paidDate = date;
          budget -= inst.amount;
        }
      });
    }

    db.save();
    document.getElementById('payment-modal').classList.remove('active');
    utils.showToast(`Payment of ${utils.formatCurrency(amount)} collected successfully! Receipt #${receiptId} generated.`, 'success');

    // Automatically pop open the professional receipt modal
    this.openReceiptModal(s.id, receiptId);
  },

  openReceiptModal(studentId, receiptId) {
    const data = db.get();
    const s = (data.students || []).find(x => x.id === studentId);
    if (!s) return;

    const p = (s.payments || []).find(x => x.receiptId === receiptId);
    if (!p) return;

    const modal = document.getElementById('receipt-modal');
    if (!modal) return;

    const container = document.getElementById('receipt-print-area');
    const settings = (data.settings || {});

    container.innerHTML = `
      <div class="card print-area" id="receipt-capture" style="padding: 2.2rem; background: #fff; color: #0f172a; border: 2px solid #cbd5e1; border-radius: 16px; position: relative; max-width: 640px; margin: 0 auto;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 1.2rem; margin-bottom: 1.5rem;">
          <div style="display: flex; align-items: center; gap: 0.8rem;">
            <img src="./assets/logo/logo.png" style="width: 56px; height: 56px;">
            <div>
              <h2 style="font-size: 1.5rem; font-weight: 800; color: #1e40af; margin: 0;">${utils.escapeHTML(settings.instituteName || 'Fly High Institute')}</h2>
              <p style="font-size: 0.82rem; color: #64748b; margin: 0;">${utils.escapeHTML(settings.tagline || 'Excellence in Competitive Coaching & Higher Education')}</p>
            </div>
          </div>
          <div style="text-align: right;">
            <span style="background: #1e40af; color: #fff; font-size: 0.78rem; font-weight: 700; padding: 0.3rem 0.7rem; border-radius: 6px; text-transform: uppercase;">Fee Receipt</span>
            <p style="font-size: 0.95rem; font-weight: 700; margin-top: 0.4rem; color: #0f172a;"># ${p.receiptId}</p>
            <p style="font-size: 0.82rem; color: #64748b;">Date: ${utils.formatDate(p.date)}</p>
          </div>
        </div>

        <!-- Student & Batch Info -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem; font-size: 0.92rem; background: #f8fafc; padding: 1rem; border-radius: 10px; border: 1px solid #e2e8f0;">
          <div>
            <span style="color: #64748b; font-size: 0.8rem; text-transform: uppercase;">Student Name</span>
            <p style="font-weight: 700; font-size: 1.05rem; margin: 0.2rem 0 0.5rem;">${utils.escapeHTML(s.name)}</p>
            <span style="color: #64748b; font-size: 0.8rem; text-transform: uppercase;">Admission No / Phone</span>
            <p style="font-weight: 600; margin: 0.2rem 0 0;">${utils.escapeHTML(s.admissionNumber)} | +91 ${s.phone}</p>
          </div>
          <div>
            <span style="color: #64748b; font-size: 0.8rem; text-transform: uppercase;">Course Enrolled</span>
            <p style="font-weight: 700; font-size: 1.05rem; margin: 0.2rem 0 0.5rem; color: #1e40af;">${utils.escapeHTML(s.course)}</p>
            <span style="color: #64748b; font-size: 0.8rem; text-transform: uppercase;">Batch / Faculty</span>
            <p style="font-weight: 600; margin: 0.2rem 0 0;">${utils.escapeHTML(s.batch)}</p>
          </div>
        </div>

        <!-- Transaction Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 1.5rem;">
          <thead>
            <tr style="background: #1e40af; color: #fff; text-align: left; font-size: 0.85rem;">
              <th style="padding: 0.75rem 1rem; border-radius: 8px 0 0 8px;">Description / Remarks</th>
              <th style="padding: 0.75rem 1rem;">Payment Mode</th>
              <th style="padding: 0.75rem 1rem;">Reference No</th>
              <th style="padding: 0.75rem 1rem; text-align: right; border-radius: 0 8px 8px 0;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #e2e8f0; font-size: 0.95rem;">
              <td style="padding: 1rem;"><strong>${utils.escapeHTML(p.remarks)}</strong></td>
              <td style="padding: 1rem;">${utils.escapeHTML(p.mode)}</td>
              <td style="padding: 1rem; font-size: 0.85rem; color: #64748b;">${utils.escapeHTML(p.reference)}</td>
              <td style="padding: 1rem; text-align: right; font-weight: 800; font-size: 1.15rem; color: #059669;">${utils.formatCurrency(p.amount)}</td>
            </tr>
          </tbody>
        </table>

        <!-- Summary & Due Box -->
        <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 2rem;">
          <div style="max-width: 60%; font-size: 0.82rem; color: #64748b;">
            <p style="margin: 0 0 0.4rem;">Total Fee: <strong>${utils.formatCurrency(s.feeStructure.totalPayable)}</strong> | Paid so far: <strong style="color: #059669;">${utils.formatCurrency(s.feeStructure.paidAmount)}</strong></p>
            <p style="margin: 0; color: ${s.feeStructure.remainingFees > 0 ? '#ef4444' : '#059669'}; font-weight: 700; font-size: 0.92rem;">
              Current Remaining Balance Due: ${utils.formatCurrency(s.feeStructure.remainingFees)}
            </p>
          </div>
          <div style="text-align: right;">
            <div style="width: 140px; border-bottom: 1px solid #0f172a; margin: 0 0 0.4rem auto; height: 36px; display: flex; align-items: flex-end; justify-content: center;">
              <span style="font-family: cursive; font-size: 1.1rem; color: #1e40af;">Authorized Sign</span>
            </div>
            <span style="font-size: 0.8rem; font-weight: 600; color: #64748b;">Accountant / Director</span>
          </div>
        </div>

        <!-- Footer Notes -->
        <div style="text-align: center; border-top: 1px dashed #cbd5e1; padding-top: 1rem; font-size: 0.78rem; color: #64748b;">
          <p style="margin: 0 0 0.3rem;">${utils.escapeHTML(settings.address || 'MG Road, Sector 14, New Delhi')} | Phone: ${settings.phone}</p>
          <p style="margin: 0; font-style: italic;">${utils.escapeHTML(settings.receiptFooter || 'This is a computer-generated fee receipt. Thank you!')}</p>
        </div>
      </div>
    `;

    // Connect modal action buttons
    const printBtn = document.getElementById('receipt-btn-print');
    const pdfBtn = document.getElementById('receipt-btn-pdf');
    const waBtn = document.getElementById('receipt-btn-wa');

    if (printBtn) printBtn.onclick = () => window.print();
    if (pdfBtn) pdfBtn.onclick = () => {
      window.print(); // Using high-resolution print-to-PDF view
      utils.showToast('Select "Save as PDF" in print dialog.', 'info');
    };
    if (waBtn) waBtn.onclick = () => {
      const msg = `Dear ${s.name}, we have received your fee payment of ${utils.formatCurrency(p.amount)} on ${utils.formatDate(p.date)} via ${p.mode}. Receipt ID: #${p.receiptId}. Remaining Dues: ${utils.formatCurrency(s.feeStructure.remainingFees)}. Thank you! - ${settings.instituteName || 'Fly High Institute'}`;
      utils.sendWhatsApp(s.whatsapp || s.phone, msg);
    };

    modal.classList.add('active');

    // Refresh underlying views if open
    if (app.currentView === 'student-profile') {
      students.renderProfile(studentId);
    } else if (app.currentView === 'fees') {
      fees.renderFeesList(data);
    }
  }
};
