import { getTodayISO } from './utils.js';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function toMonthKey(dateInput) {
  if (!dateInput) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  }
  const str = String(dateInput).slice(0, 7); // YYYY-MM
  return `${str}-01`;
}

export function getMonthLabel(monthKey, includeYear = false) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  const name = MONTH_NAMES[(m || 1) - 1] || '';
  return includeYear ? `${name} ${y}` : name;
}

export function getDefaultDueDate(monthKey) {
  const [y, m] = monthKey.split('-');
  return `${y}-${m}-10`;
}

export function listMonthsBetween(startMonthKey, endMonthKey) {
  if (!startMonthKey || !endMonthKey || startMonthKey > endMonthKey) {
    return [];
  }
  const [sy, sm] = startMonthKey.split('-').map(Number);
  const [ey, em] = endMonthKey.split('-').map(Number);

  const months = [];
  let y = sy;
  let m = sm;
  let guard = 0;

  while ((y < ey || (y === ey && m <= em)) && guard < 120) {
    months.push(`${y}-${String(m).padStart(2, '0')}-01`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return months;
}

/**
 * Compute accurate, month-wise fee summary for a single student.
 * Handles:
 * - Custom student monthly_fee or course fee_amount fallback
 * - fee_start_date (or admission_date) and fee_end_date (stops charges after leaving)
 * - Existing student_monthly_fees ledger rows
 * - Partial & multiple payments (both month-tagged and untagged FIFO)
 */
export function computeStudentFeeSummary(student, ledgerRows = [], payments = []) {
  const todayISO = getTodayISO();
  const currentMonthKey = toMonthKey(todayISO);

  const monthlyFee = Number(
    student.monthly_fee ?? student.courses?.fee_amount ?? 0
  );

  const startMonthKey = toMonthKey(
    student.fee_start_date || student.admission_date || todayISO
  );

  let endMonthKey = currentMonthKey;
  if (student.fee_end_date) {
    const endKey = toMonthKey(student.fee_end_date);
    if (endKey < endMonthKey) endMonthKey = endKey;
  }

  // Index ledger rows by billing_month
  const ledgerByMonth = new Map();
  for (const row of ledgerRows) {
    if (row.student_id === student.id) {
      ledgerByMonth.set(toMonthKey(row.billing_month), row);
    }
  }

  // Collect all month keys (from start..end PLUS any explicitly recorded ledger months)
  const monthSet = new Set(listMonthsBetween(startMonthKey, endMonthKey));
  for (const key of ledgerByMonth.keys()) {
    monthSet.add(key);
  }
  const sortedMonths = Array.from(monthSet).sort();

  // Separate student's payments into month-tagged vs untagged (legacy/lump-sum)
  const studentPayments = payments.filter((p) => p.student_id === student.id);
  const taggedPaidByMonth = new Map();
  const taggedLastDateByMonth = new Map();
  let untaggedPool = 0;
  let latestPaymentDate = null;

  for (const p of studentPayments) {
    const amt = Number(p.amount || 0);
    if (amt <= 0) continue;
    if (!latestPaymentDate || (p.payment_date && p.payment_date > latestPaymentDate)) {
      latestPaymentDate = p.payment_date;
    }

    if (p.billing_month) {
      const mKey = toMonthKey(p.billing_month);
      taggedPaidByMonth.set(mKey, (taggedPaidByMonth.get(mKey) || 0) + amt);
      const prevDate = taggedLastDateByMonth.get(mKey);
      if (!prevDate || (p.payment_date && p.payment_date > prevDate)) {
        taggedLastDateByMonth.set(mKey, p.payment_date);
      }
    } else {
      untaggedPool += amt;
    }
  }

  // If ledgerRows already store paid_amount, trust the higher of ledger.paid_amount vs tagged sum
  // so we never double-count or lose partial payments.
  const months = sortedMonths.map((monthKey) => {
    const ledger = ledgerByMonth.get(monthKey);
    const feeAmount = ledger ? Number(ledger.fee_amount) : monthlyFee;
    const dueDate = ledger?.due_date || getDefaultDueDate(monthKey);

    let paidAmount = ledger
      ? Math.max(Number(ledger.paid_amount || 0), taggedPaidByMonth.get(monthKey) || 0)
      : taggedPaidByMonth.get(monthKey) || 0;

    let lastPayDate =
      ledger?.last_payment_date || taggedLastDateByMonth.get(monthKey) || null;

    // Allocate untagged pool FIFO if this month has no ledger row or still has remaining balance
    if (!ledger && untaggedPool > 0 && paidAmount < feeAmount) {
      const needed = feeAmount - paidAmount;
      const applied = Math.min(needed, untaggedPool);
      paidAmount += applied;
      untaggedPool -= applied;
      if (!lastPayDate && latestPaymentDate) {
        lastPayDate = latestPaymentDate;
      }
    }

    const remaining = Math.max(0, feeAmount - paidAmount);
    const isOverdue = remaining > 0 && dueDate < todayISO;

    let status = 'pending';
    if (remaining <= 0) {
      status = 'paid';
    } else if (paidAmount > 0) {
      status = 'partial';
    } else if (isOverdue) {
      status = 'overdue';
    }

    return {
      monthKey,
      label: getMonthLabel(monthKey, false),
      labelWithYear: getMonthLabel(monthKey, true),
      feeAmount,
      paidAmount,
      remaining,
      dueDate,
      lastPaymentDate: lastPayDate,
      isOverdue,
      status,
      ledgerId: ledger?.id || null,
    };
  });

  const totalBilled = months.reduce((s, m) => s + m.feeAmount, 0);
  const totalPaidFromMonths = months.reduce((s, m) => s + m.paidAmount, 0);
  const totalPaidAll = studentPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalPaid = Math.max(totalPaidFromMonths, totalPaidAll);
  const totalPending = months.reduce((s, m) => s + m.remaining, 0);

  const pendingMonths = months.filter((m) => m.remaining > 0);
  const overdueMonthsCount = pendingMonths.filter((m) => m.isOverdue).length;

  let overallStatus = 'paid';
  if (totalPending > 0) {
    if (overdueMonthsCount > 0) overallStatus = 'overdue';
    else if (totalPaid > 0) overallStatus = 'partial';
    else overallStatus = 'pending';
  }

  return {
    student,
    monthlyFee,
    totalBilled,
    totalPaid,
    totalPending,
    pendingMonths,
    pendingMonthsCount: pendingMonths.length,
    overdueMonthsCount,
    lastPaymentDate: latestPaymentDate,
    overallStatus,
    months,
    payments: studentPayments,
  };
}

/**
 * Compute summaries for all students + batch-wise and institute-wide aggregates.
 * Guarantees Dashboard Pending Fees total === Fees page Total Pending Fees.
 */
export function computeInstituteFeeSummaries(
  students = [],
  batches = [],
  ledgerRows = [],
  payments = []
) {
  // Group ledger rows and payments by student_id for O(N) lookup instead of O(N*M)
  const ledgerByStudent = new Map();
  for (const row of ledgerRows) {
    const arr = ledgerByStudent.get(row.student_id) || [];
    arr.push(row);
    ledgerByStudent.set(row.student_id, arr);
  }

  const paymentsByStudent = new Map();
  for (const p of payments) {
    const arr = paymentsByStudent.get(p.student_id) || [];
    arr.push(p);
    paymentsByStudent.set(p.student_id, arr);
  }

  const studentSummaries = students.map((s) =>
    computeStudentFeeSummary(
      s,
      ledgerByStudent.get(s.id) || [],
      paymentsByStudent.get(s.id) || []
    )
  );

  const batchMap = new Map();
  for (const b of batches) {
    batchMap.set(b.id, {
      id: b.id,
      name: b.name,
      courseTitle: b.courses?.title || '',
      studentCount: 0,
      totalCollected: 0,
      totalPending: 0,
      pendingStudentsCount: 0,
    });
  }

  let totalCollected = 0;
  let totalPending = 0;
  let pendingStudentsCount = 0;

  for (const summary of studentSummaries) {
    totalCollected += summary.totalPaid;
    totalPending += summary.totalPending;
    if (summary.totalPending > 0) pendingStudentsCount += 1;

    const bId = summary.student.batch_id;
    if (bId && batchMap.has(bId)) {
      const bStat = batchMap.get(bId);
      bStat.studentCount += 1;
      bStat.totalCollected += summary.totalPaid;
      bStat.totalPending += summary.totalPending;
      if (summary.totalPending > 0) bStat.pendingStudentsCount += 1;
    }
  }

  return {
    studentSummaries,
    batchSummaries: Array.from(batchMap.values()),
    totals: {
      batchCount: batches.length,
      studentCount: students.length,
      totalCollected,
      totalPending,
      pendingStudentsCount,
    },
  };
}

/**
 * Record a fee payment in Supabase and update student_monthly_fees ledger
 * (either for a specific billingMonth or FIFO across oldest pending months).
 */
export async function recordStudentPayment(
  supabase,
  {
    student,
    amount,
    paymentDate,
    paymentMethod,
    receiptNo,
    billingMonth,
    remarks,
    existingMonths = [],
  }
) {
  const numAmount = Number(amount);
  const targetMonthKey = billingMonth ? toMonthKey(billingMonth) : null;

  // 1. Insert payment transaction
  const { error: payErr } = await supabase.from('fee_payments').insert({
    student_id: student.id,
    course_id: student.course_id || null,
    batch_id: student.batch_id || null,
    amount: numAmount,
    payment_date: paymentDate,
    payment_method: paymentMethod,
    receipt_no: receiptNo.trim().toUpperCase(),
    billing_month: targetMonthKey,
    status: 'paid',
    remarks: remarks?.trim() || null,
  });

  if (payErr) throw payErr;

  // 2. Sync student_monthly_fees ledger (non-blocking if table doesn't exist yet, but updates when present)
  const monthlyFeeDefault = Number(
    student.monthly_fee ?? student.courses?.fee_amount ?? 0
  );

  if (targetMonthKey) {
    const existing = existingMonths.find((m) => m.monthKey === targetMonthKey);
    const feeAmt = existing ? existing.feeAmount : monthlyFeeDefault;
    const newPaid = (existing ? existing.paidAmount : 0) + numAmount;
    const remaining = Math.max(0, feeAmt - newPaid);
    const dueDate = existing?.dueDate || getDefaultDueDate(targetMonthKey);
    const status =
      remaining <= 0 ? 'paid' : newPaid > 0 ? 'partial' : dueDate < getTodayISO() ? 'overdue' : 'pending';

    await supabase.from('student_monthly_fees').upsert(
      {
        student_id: student.id,
        batch_id: student.batch_id || null,
        billing_month: targetMonthKey,
        fee_amount: feeAmt,
        paid_amount: newPaid,
        due_date: dueDate,
        status,
        last_payment_date: paymentDate,
      },
      { onConflict: 'student_id,billing_month' }
    );
  } else if (existingMonths.length > 0) {
    // FIFO allocation across unpaid months
    let pool = numAmount;
    const upserts = [];
    for (const m of existingMonths) {
      if (pool <= 0) break;
      if (m.remaining <= 0) continue;
      const applied = Math.min(m.remaining, pool);
      const newPaid = m.paidAmount + applied;
      const newRemaining = Math.max(0, m.feeAmount - newPaid);
      const status =
        newRemaining <= 0
          ? 'paid'
          : newPaid > 0
          ? 'partial'
          : m.dueDate < getTodayISO()
          ? 'overdue'
          : 'pending';

      upserts.push({
        student_id: student.id,
        batch_id: student.batch_id || null,
        billing_month: m.monthKey,
        fee_amount: m.feeAmount,
        paid_amount: newPaid,
        due_date: m.dueDate,
        status,
        last_payment_date: paymentDate,
      });
      pool -= applied;
    }

    if (upserts.length > 0) {
      await supabase
        .from('student_monthly_fees')
        .upsert(upserts, { onConflict: 'student_id,billing_month' });
    }
  }
}
