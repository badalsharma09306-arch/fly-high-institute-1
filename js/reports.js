/* ==========================================================================
   DASHBOARD, REPORTS & EXTRA FEATURES MODULE
   Fly High Institute Management System
   ========================================================================== */

const reports = {
  renderDashboard(data) {
    const list = data.students || [];
    const today = new Date().toISOString().split('T')[0];
    const currentMonthPrefix = today.substring(0, 7);

    let totalStudents = list.length;
    let activeStudents = 0;
    let totalPendingFees = 0;
    let todaysCollection = 0;
    let monthlyCollection = 0;
    let admissionsThisMonth = 0;
    let todaysAttendancePresent = 0;
    let pendingFollowups = (data.visitors || []).filter(v => v.followUpDate <= today).length;

    const recentPaymentsList = [];

    list.forEach(s => {
      if (s.status === 'Active') activeStudents++;
      if (s.admissionDate && s.admissionDate.startsWith(currentMonthPrefix)) {
        admissionsThisMonth++;
      }
      if (s.feeStructure) {
        totalPendingFees += s.feeStructure.remainingFees || 0;
      }
      if (s.attendance && s.attendance[today] === 'Present') {
        todaysAttendancePresent++;
      }
      if (s.payments && s.payments.length > 0) {
        s.payments.forEach(p => {
          recentPaymentsList.push({ ...p, studentName: s.name, admissionNo: s.admissionNumber, studentId: s.id });
          if (p.date === today) {
            todaysCollection += p.amount || 0;
          }
          if (p.date && p.date.startsWith(currentMonthPrefix)) {
            monthlyCollection += p.amount || 0;
          }
        });
      }
    });

    // Sort recent payments descending by date/time
    recentPaymentsList.sort((a, b) => b.date.localeCompare(a.date));

    // Update stat counters on DOM
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setEl('dash-stat-total', totalStudents);
    setEl('dash-stat-active', activeStudents);
    setEl('dash-stat-pending', utils.formatCurrency(totalPendingFees));
    setEl('dash-stat-today-coll', utils.formatCurrency(todaysCollection));
    setEl('dash-stat-month-coll', utils.formatCurrency(monthlyCollection));
    setEl('dash-stat-admissions', admissionsThisMonth);
    setEl('dash-stat-followups', pendingFollowups);

    // Render Recent Payments Table on Dashboard
    const payContainer = document.getElementById('dash-recent-payments-table');
    if (payContainer) {
      if (recentPaymentsList.length === 0) {
        payContainer.innerHTML = `<tr><td colspan="5" class="text-center text-muted">No recent payments recorded.</td></tr>`;
      } else {
        let payHtml = '';
        recentPaymentsList.slice(0, 5).forEach(p => {
          payHtml += `
            <tr>
              <td><strong>${utils.escapeHTML(p.studentName)}</strong><br><span class="text-muted" style="font-size: 0.78rem;">${p.admissionNo}</span></td>
              <td>${utils.formatDate(p.date)}</td>
              <td><span class="badge badge-primary">${p.mode}</span></td>
              <td class="text-accent"><strong>${utils.formatCurrency(p.amount)}</strong></td>
              <td><button class="btn btn-outline" style="padding: 0.32rem 0.65rem; font-size: 0.78rem;" onclick="payments.openReceiptModal('${p.studentId}', '${p.receiptId}')">Receipt</button></td>
            </tr>
          `;
        });
        payContainer.innerHTML = payHtml;
      }
    }

    // Render SVG Charts
    this.renderCharts(data, monthlyCollection, totalPendingFees);
  },

  renderCharts(data, monthlyCollection, totalPendingFees) {
    // 1. Fee Breakdown Donut/Bar Chart
    const revHolder = document.getElementById('dash-chart-revenue');
    if (revHolder) {
      let totalCourseFee = 0;
      (data.students || []).forEach(s => {
        if (s.feeStructure) totalCourseFee += s.feeStructure.totalPayable || 0;
      });
      const collected = totalCourseFee - totalPendingFees;
      const collPct = totalCourseFee > 0 ? Math.round((collected / totalCourseFee) * 100) : 0;

      revHolder.innerHTML = `
        <div style="padding: 1rem 0;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-size: 0.9rem;">
            <span>Fee Collection Rate (<strong class="text-accent">${collPct}%</strong>)</span>
            <span class="text-muted">${utils.formatCurrency(collected)} / ${utils.formatCurrency(totalCourseFee)}</span>
          </div>
          <div style="width: 100%; height: 18px; background: rgba(255,255,255,0.08); border-radius: 999px; overflow: hidden; display: flex;">
            <div style="width: ${collPct}%; background: linear-gradient(90deg, #10b981, #059669); transition: width 0.8s ease;"></div>
            <div style="width: ${100 - collPct}%; background: #ef4444; opacity: 0.8;"></div>
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 1.2rem; font-size: 0.85rem;">
            <div class="flex items-center gap-2"><span style="width: 12px; height: 12px; border-radius: 3px; background: #10b981;"></span> Collected: <strong>${utils.formatCurrency(collected)}</strong></div>
            <div class="flex items-center gap-2"><span style="width: 12px; height: 12px; border-radius: 3px; background: #ef4444;"></span> Pending Due: <strong>${utils.formatCurrency(totalPendingFees)}</strong></div>
          </div>
        </div>
      `;
    }

    // 2. Course Distribution Bar Chart
    const courseHolder = document.getElementById('dash-chart-courses');
    if (courseHolder) {
      const courseCounts = {};
      (data.courses || []).forEach(c => courseCounts[c.name] = 0);
      (data.students || []).forEach(s => {
        if (s.course && courseCounts[s.course] !== undefined) {
          courseCounts[s.course]++;
        } else if (s.course) {
          courseCounts[s.course] = (courseCounts[s.course] || 0) + 1;
        }
      });

      const maxCount = Math.max(...Object.values(courseCounts), 1);
      let chartHtml = `<div style="display: flex; flex-direction: column; gap: 0.75rem; padding: 0.5rem 0;">`;
      
      Object.entries(courseCounts).forEach(([name, count]) => {
        const barWidth = Math.max(8, Math.round((count / maxCount) * 100));
        chartHtml += `
          <div>
            <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 0.2rem;">
              <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 75%;">${utils.escapeHTML(name)}</span>
              <strong>${count} Students</strong>
            </div>
            <div style="width: 100%; height: 10px; background: rgba(255,255,255,0.06); border-radius: 999px; overflow: hidden;">
              <div style="width: ${barWidth}%; height: 100%; background: linear-gradient(90deg, #3b82f6, #60a5fa); border-radius: 999px;"></div>
            </div>
          </div>
        `;
      });
      chartHtml += `</div>`;
      courseHolder.innerHTML = chartHtml;
    }
  },



  renderExtraFeatures(data) {
    // 1. Visitors Register Table
    const visHolder = document.getElementById('visitors-table-body');
    if (visHolder) {
      const visitors = data.visitors || [];
      if (visitors.length === 0) {
        visHolder.innerHTML = `<tr><td colspan="5" class="text-center text-muted">No walk-in enquiry or visitor records found.</td></tr>`;
      } else {
        let html = '';
        visitors.forEach(v => {
          html += `
            <tr>
              <td><strong>${utils.escapeHTML(v.name)}</strong></td>
              <td>+91 ${utils.escapeHTML(v.phone)}</td>
              <td>${utils.escapeHTML(v.purpose)}</td>
              <td><span class="badge badge-warning">${utils.formatDate(v.followUpDate)}</span></td>
              <td>
                <button class="btn btn-accent" style="padding: 0.3rem 0.65rem; font-size: 0.78rem;" onclick="utils.sendWhatsApp('${v.phone}', 'Hello ${v.name}, following up regarding your enquiry for ${v.purpose} at Fly High Institute.')">Follow Up</button>
              </td>
            </tr>
          `;
        });
        visHolder.innerHTML = html;
      }
    }

    // 2. Staff / Faculty Table
    const staffHolder = document.getElementById('staff-table-body');
    if (staffHolder) {
      const staff = data.staff || [];
      if (staff.length === 0) {
        staffHolder.innerHTML = `<tr><td colspan="6" class="text-center text-muted">No staff or faculty members listed.</td></tr>`;
      } else {
        let html = '';
        staff.forEach(st => {
          html += `
            <tr>
              <td><strong>${utils.escapeHTML(st.name)}</strong></td>
              <td>${utils.escapeHTML(st.designation)}</td>
              <td>${utils.escapeHTML(st.subject)}</td>
              <td>+91 ${utils.escapeHTML(st.phone)}</td>
              <td><strong>${utils.formatCurrency(st.salary)}</strong></td>
              <td><span class="badge badge-success">${st.status}</span></td>
            </tr>
          `;
        });
        staffHolder.innerHTML = html;
      }
    }

    // 3. Courses & Batches Table
    const courseHolder = document.getElementById('courses-table-body');
    if (courseHolder) {
      const courses = data.courses || [];
      if (courses.length === 0) {
        courseHolder.innerHTML = `<tr><td colspan="4" class="text-center text-muted">No courses configured.</td></tr>`;
      } else {
        let html = '';
        courses.forEach(c => {
          html += `
            <tr>
              <td><strong>${utils.escapeHTML(c.name)}</strong></td>
              <td>${utils.escapeHTML(c.duration)}</td>
              <td><strong class="text-accent">${utils.formatCurrency(c.fee)}</strong></td>
              <td>${(c.batches || []).map(b => `<span class="badge badge-primary" style="margin: 0.15rem;">${utils.escapeHTML(b)}</span>`).join(' ')}</td>
            </tr>
          `;
        });
        courseHolder.innerHTML = html;
      }
    }

    // 4. Income & Expense Tracker Table
    const expHolder = document.getElementById('expenses-table-body');
    if (expHolder) {
      const expenses = data.expenses || [];
      let totalExp = 0;
      expenses.forEach(e => totalExp += e.amount || 0);
      if (document.getElementById('total-expenses-display')) {
        document.getElementById('total-expenses-display').textContent = utils.formatCurrency(totalExp);
      }

      if (expenses.length === 0) {
        expHolder.innerHTML = `<tr><td colspan="5" class="text-center text-muted">No expense records found.</td></tr>`;
      } else {
        let html = '';
        expenses.forEach(e => {
          html += `
            <tr>
              <td><strong>${utils.escapeHTML(e.category)}</strong></td>
              <td>${utils.formatDate(e.date)}</td>
              <td>${utils.escapeHTML(e.description)}</td>
              <td><span class="badge badge-primary">${e.paymentMode}</span></td>
              <td class="text-danger"><strong>- ${utils.formatCurrency(e.amount)}</strong></td>
            </tr>
          `;
        });
        expHolder.innerHTML = html;
      }
    }

    // 5. Noticeboard / Announcements
    const annHolder = document.getElementById('announcements-list-holder');
    if (annHolder) {
      const announcements = data.announcements || [];
      if (announcements.length === 0) {
        annHolder.innerHTML = `<div class="empty-state"><p>No announcements or notices published.</p></div>`;
      } else {
        let html = '';
        announcements.forEach(a => {
          html += `
            <div class="card mb-3" style="border-left: 4px solid var(--color-primary); padding: 1.25rem;">
              <div class="flex justify-between items-center mb-1">
                <h4 style="font-size: 1.1rem; color: var(--color-primary);">${utils.escapeHTML(a.title)}</h4>
                <span class="badge badge-warning">${utils.formatDate(a.date)}</span>
              </div>
              <p style="font-size: 0.92rem; color: var(--text-main); margin-top: 0.5rem; line-height: 1.6;">${utils.escapeHTML(a.content)}</p>
            </div>
          `;
        });
        annHolder.innerHTML = html;
      }
    }
  },

  openAddVisitorModal() {
    const modal = document.getElementById('add-visitor-modal');
    if (modal) {
      document.getElementById('visitor-form-date').value = new Date().toISOString().split('T')[0];
      document.getElementById('visitor-form-followup').value = new Date(Date.now() + 3*24*60*60*1000).toISOString().split('T')[0];
      modal.classList.add('active');
    }
  },

  saveVisitor(event) {
    event.preventDefault();
    const name = document.getElementById('visitor-form-name').value.trim();
    const phone = document.getElementById('visitor-form-phone').value.trim();
    const purpose = document.getElementById('visitor-form-purpose').value.trim();
    const date = document.getElementById('visitor-form-date').value;
    const followUpDate = document.getElementById('visitor-form-followup').value;

    if (!name || !phone || !purpose) return utils.showToast('Please fill in Name, Phone, and Purpose.', 'error');
    if (!utils.validatePhone(phone)) return utils.showToast('Please enter a valid 10-digit phone number.', 'error');

    const data = db.get();
    if (!data.visitors) data.visitors = [];
    data.visitors.unshift({
      id: `VIS-${Date.now()}`,
      name,
      phone,
      purpose,
      date,
      followUpDate,
      notes: ''
    });

    db.save();
    document.getElementById('add-visitor-modal').classList.remove('active');
    utils.showToast('Visitor enquiry logged successfully!', 'success');
    this.renderExtraFeatures(data);
  },

  openAddExpenseModal() {
    const modal = document.getElementById('add-expense-modal');
    if (modal) {
      document.getElementById('expense-form-date').value = new Date().toISOString().split('T')[0];
      modal.classList.add('active');
    }
  },

  saveExpense(event) {
    event.preventDefault();
    const category = document.getElementById('expense-form-category').value.trim();
    const amount = Number(document.getElementById('expense-form-amount').value) || 0;
    const date = document.getElementById('expense-form-date').value;
    const paymentMode = document.getElementById('expense-form-mode').value;
    const description = document.getElementById('expense-form-desc').value.trim();

    if (!category || amount <= 0) return utils.showToast('Please enter category and a valid amount.', 'error');

    const data = db.get();
    if (!data.expenses) data.expenses = [];
    data.expenses.unshift({
      id: `EXP-${Date.now()}`,
      category,
      amount,
      date,
      paymentMode,
      description
    });

    db.save();
    document.getElementById('add-expense-modal').classList.remove('active');
    utils.showToast('Expense voucher recorded!', 'success');
    this.renderExtraFeatures(data);
  }
};
