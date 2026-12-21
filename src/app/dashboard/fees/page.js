'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  Printer,
  Trash2,
  Loader2,
  IndianRupee,
  MessageCircle,
  History,
  Layers,
  Users,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { getCached, invalidatePrefix, setCached } from '@/lib/cache';
import {
  computeInstituteFeeSummaries,
  recordStudentPayment,
  toMonthKey,
} from '@/lib/fees';
import { buildWhatsAppFeeReminderUrl } from '@/lib/whatsapp';
import {
  formatCurrency,
  formatDate,
  generateReceiptNo,
  getFriendlyErrorMessage,
  getTodayISO,
} from '@/lib/utils';

const STATUS_BADGES = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  partial: 'bg-amber-50 text-amber-700 border-amber-200',
  pending: 'bg-sky-50 text-sky-700 border-sky-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_LABELS = {
  paid: 'Paid',
  partial: 'Partially Paid',
  pending: 'Pending',
  overdue: 'Overdue',
};

export default function FeesPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [ledgerRows, setLedgerRows] = useState([]);
  const [payments, setPayments] = useState([]);

  const [selectedBatchId, setSelectedBatchId] = useState('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Record Payment Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    student_id: '',
    billing_month: '',
    amount: '',
    payment_date: getTodayISO(),
    payment_method: 'upi',
    receipt_no: '',
    remarks: '',
  });
  const [saving, setSaving] = useState(false);

  // Fee History Modal
  const [historyStudentId, setHistoryStudentId] = useState(null);

  // Receipt & Delete
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCached('fees:all', 25000);
        if (cached) {
          setStudents(cached.students);
          setBatches(cached.batches);
          setLedgerRows(cached.ledgerRows);
          setPayments(cached.payments);
          setLoading(false);
          return;
        }
      } else {
        setLoading(true);
      }

      try {
        const supabase = createClient();
        const [sRes, bRes, pRes, lRes] = await Promise.all([
          supabase
            .from('students')
            .select(
              'id, enrollment_no, full_name, phone, status, course_id, batch_id, admission_date, monthly_fee, fee_start_date, fee_end_date, courses(title, fee_amount), batches(id, name)'
            )
            .order('full_name'),
          supabase
            .from('batches')
            .select('id, name, courses(title)')
            .order('name'),
          supabase
            .from('fee_payments')
            .select(
              'id, student_id, course_id, batch_id, amount, payment_date, payment_method, receipt_no, billing_month, status, remarks, students(full_name, enrollment_no), courses(title)'
            )
            .order('payment_date', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('student_monthly_fees')
            .select(
              'id, student_id, batch_id, billing_month, fee_amount, paid_amount, due_date, status, last_payment_date'
            ),
        ]);

        if (sRes.error) throw sRes.error;
        if (bRes.error) throw bRes.error;
        if (pRes.error) throw pRes.error;

        // If 003 migration hasn't been applied yet, student_monthly_fees may return 42P01; degrade gracefully
        const safeLedger = lRes.error ? [] : lRes.data || [];

        const payload = {
          students: sRes.data || [],
          batches: bRes.data || [],
          payments: pRes.data || [],
          ledgerRows: safeLedger,
        };
        setCached('fees:all', payload);
        setStudents(payload.students);
        setBatches(payload.batches);
        setPayments(payload.payments);
        setLedgerRows(payload.ledgerRows);
      } catch (err) {
        toast.error(getFriendlyErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      fetchData(false);
    }, 0);
    return () => clearTimeout(id);
  }, [fetchData]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'new') {
      const id = setTimeout(() => {
        setPayForm({
          student_id: '',
          billing_month: '',
          amount: '',
          payment_date: getTodayISO(),
          payment_method: 'upi',
          receipt_no: generateReceiptNo(),
          remarks: '',
        });
        setPayModalOpen(true);
      }, 0);
      return () => clearTimeout(id);
    }
  }, []);

  const { studentSummaries, batchSummaries, totals } = useMemo(
    () => computeInstituteFeeSummaries(students, batches, ledgerRows, payments),
    [students, batches, ledgerRows, payments]
  );

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentSummaries.filter((item) => {
      if (
        selectedBatchId !== 'all' &&
        item.student.batch_id !== selectedBatchId
      ) {
        return false;
      }
      if (statusFilter !== 'all' && item.overallStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.student.full_name?.toLowerCase().includes(q) ||
        item.student.phone?.toLowerCase().includes(q) ||
        item.student.enrollment_no?.toLowerCase().includes(q)
      );
    });
  }, [studentSummaries, selectedBatchId, statusFilter, search]);

  const historySummary = useMemo(
    () =>
      studentSummaries.find((s) => s.student.id === historyStudentId) || null,
    [studentSummaries, historyStudentId]
  );

  function openRecordPayment(studentId = '', monthKey = '', suggestedAmount = '') {
    setPayForm({
      student_id: studentId || students[0]?.id || '',
      billing_month: monthKey || '',
      amount: suggestedAmount ? String(suggestedAmount) : '',
      payment_date: getTodayISO(),
      payment_method: 'upi',
      receipt_no: generateReceiptNo(),
      remarks: '',
    });
    setPayModalOpen(true);
  }

  async function handleSavePayment(e) {
    e.preventDefault();
    if (!payForm.student_id) {
      toast.error('Please select a student.');
      return;
    }
    const amt = Number(payForm.amount);
    if (Number.isNaN(amt) || amt <= 0) {
      toast.error('Payment amount must be greater than 0.');
      return;
    }

    const summary = studentSummaries.find(
      (s) => s.student.id === payForm.student_id
    );
    if (!summary) {
      toast.error('Student record not found.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      await recordStudentPayment(supabase, {
        student: summary.student,
        amount: amt,
        paymentDate: payForm.payment_date || getTodayISO(),
        paymentMethod: payForm.payment_method,
        receiptNo: payForm.receipt_no || generateReceiptNo(),
        billingMonth: payForm.billing_month || null,
        remarks: payForm.remarks,
        existingMonths: summary.months,
      });

      toast.success('Fee payment recorded & ledger updated!');
      invalidatePrefix('fees:');
      invalidatePrefix('dashboard:');
      setPayModalOpen(false);
      await fetchData(true);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePayment() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('fee_payments')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;

      // Also recalculate ledger row if it was tagged to a billing_month
      if (deleteTarget.billing_month && deleteTarget.student_id) {
        const mKey = toMonthKey(deleteTarget.billing_month);
        const remainingForMonth = payments
          .filter(
            (p) =>
              p.id !== deleteTarget.id &&
              p.student_id === deleteTarget.student_id &&
              p.billing_month &&
              toMonthKey(p.billing_month) === mKey
          )
          .reduce((s, p) => s + Number(p.amount || 0), 0);

        const existingLedger = ledgerRows.find(
          (l) =>
            l.student_id === deleteTarget.student_id &&
            toMonthKey(l.billing_month) === mKey
        );
        if (existingLedger) {
          const rem = Math.max(0, Number(existingLedger.fee_amount) - remainingForMonth);
          const nextStatus =
            rem <= 0
              ? 'paid'
              : remainingForMonth > 0
              ? 'partial'
              : existingLedger.due_date < getTodayISO()
              ? 'overdue'
              : 'pending';
          await supabase
            .from('student_monthly_fees')
            .update({ paid_amount: remainingForMonth, status: nextStatus })
            .eq('id', existingLedger.id);
        }
      }

      toast.success('Payment deleted.');
      invalidatePrefix('fees:');
      invalidatePrefix('dashboard:');
      setDeleteTarget(null);
      await fetchData(true);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Batch-Wise Fees Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track monthly fees, partial payments, overdue balances, and send WhatsApp reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => openRecordPayment()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Top Institute Summary Cards */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            Batches
          </p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {totals.batchCount}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            Total Students
          </p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {totals.studentCount}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            Fees Collected
          </p>
          <p className="text-xl font-bold text-emerald-600 mt-1 truncate">
            {formatCurrency(totals.totalCollected)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            Total Pending
          </p>
          <p className="text-xl font-bold text-rose-600 mt-1 truncate">
            {formatCurrency(totals.totalPending)}
          </p>
        </div>
        <div className="min-w-0 min-[360px]:col-span-2 sm:col-span-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Students w/ Pending
          </p>
          <p className="text-xl font-bold text-amber-600 mt-1">
            {totals.pendingStudentsCount}
          </p>
        </div>
      </div>

      {/* Dynamic Batch Selector Cards */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Select Batch
        </p>
        <div className="flex gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedBatchId('all')}
            className={`min-w-[170px] text-left rounded-2xl border p-3.5 transition-all shrink-0 ${
              selectedBatchId === 'all'
                ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <p className="font-bold text-sm text-slate-900">All Batches</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {totals.studentCount} students
            </p>
            <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-between text-[11px] font-semibold">
              <span className="text-emerald-600">
                {formatCurrency(totals.totalCollected)}
              </span>
              <span className="text-rose-600">
                Due: {formatCurrency(totals.totalPending)}
              </span>
            </div>
          </button>

          {batchSummaries.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedBatchId(b.id)}
              className={`min-w-[195px] text-left rounded-2xl border p-3.5 transition-all shrink-0 ${
                selectedBatchId === b.id
                  ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="font-bold text-sm text-slate-900 truncate">
                {b.name}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {b.studentCount} student{b.studentCount === 1 ? '' : 's'}
                {b.courseTitle ? ` • ${b.courseTitle}` : ''}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-between text-[11px] font-semibold">
                <span className="text-emerald-600">
                  {formatCurrency(b.totalCollected)}
                </span>
                <span className="text-rose-600">
                  Due: {formatCurrency(b.totalPending)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, phone, or enrollment no..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Payment Statuses</option>
          <option value="overdue">Overdue</option>
          <option value="pending">Pending</option>
          <option value="partial">Partially Paid</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      {/* Student Fee Table / Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredSummaries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <CreditCard className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">No students match</p>
          <p className="text-sm text-slate-500 mt-1">
            Try selecting another batch or clearing your search filter.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 lg:hidden">
            {filteredSummaries.map((item) => {
              const waUrl = buildWhatsAppFeeReminderUrl({
                studentName: item.student.full_name,
                phone: item.student.phone,
                pendingAmount: item.totalPending,
                pendingMonthNames: item.pendingMonths.map((m) => m.label),
              });

              return (
                <div
                  key={item.student.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.student.full_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.student.phone} •{' '}
                        {item.student.batches?.name || 'No batch'}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        STATUS_BADGES[item.overallStatus]
                      }`}
                    >
                      {STATUS_LABELS[item.overallStatus]}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                    <div>
                      <p className="text-slate-500">Monthly</p>
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(item.monthlyFee)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Pending Mo</p>
                      <p className="font-semibold text-slate-900">
                        {item.pendingMonthsCount}
                        {item.overdueMonthsCount > 0 && (
                          <span className="text-rose-600">
                            {' '}
                            ({item.overdueMonthsCount} due)
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500">Pending Amt</p>
                      <p
                        className={`font-bold ${
                          item.totalPending > 0
                            ? 'text-rose-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {formatCurrency(item.totalPending)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setHistoryStudentId(item.student.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5" />
                      Fee History
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openRecordPayment(
                            item.student.id,
                            item.pendingMonths[0]?.monthKey || '',
                            item.pendingMonths[0]?.remaining || item.monthlyFee
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                      >
                        Pay
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Student Name</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Monthly Fee</th>
                    <th className="py-3.5 px-4">Pending Months</th>
                    <th className="py-3.5 px-4">Total Pending</th>
                    <th className="py-3.5 px-4">Last Payment</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">WhatsApp</th>
                    <th className="py-3.5 px-4 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSummaries.map((item) => {
                    const waUrl = buildWhatsAppFeeReminderUrl({
                      studentName: item.student.full_name,
                      phone: item.student.phone,
                      pendingAmount: item.totalPending,
                      pendingMonthNames: item.pendingMonths.map((m) => m.label),
                    });

                    return (
                      <tr key={item.student.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">
                            {item.student.full_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.student.batches?.name || 'Unassigned'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {item.student.phone}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {formatCurrency(item.monthlyFee)}
                        </td>
                        <td className="py-3 px-4">
                          {item.pendingMonthsCount === 0 ? (
                            <span className="text-xs text-slate-400">0</span>
                          ) : (
                            <div>
                              <span className="font-semibold text-slate-900">
                                {item.pendingMonthsCount}
                              </span>
                              <p className="text-[11px] text-slate-500 max-w-[140px] truncate">
                                {item.pendingMonths
                                  .map((m) => m.label.slice(0, 3))
                                  .join(', ')}
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-bold ${
                              item.totalPending > 0
                                ? 'text-rose-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            {formatCurrency(item.totalPending)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {formatDate(item.lastPaymentDate)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                              STATUS_BADGES[item.overallStatus]
                            }`}
                          >
                            {STATUS_LABELS[item.overallStatus]}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Remind
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setHistoryStudentId(item.student.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <History className="h-3.5 w-3.5" />
                              History
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openRecordPayment(
                                  item.student.id,
                                  item.pendingMonths[0]?.monthKey || '',
                                  item.pendingMonths[0]?.remaining ||
                                    item.monthlyFee
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                            >
                              Pay
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Student Fee History Modal */}
      <Modal
        open={Boolean(historySummary)}
        onClose={() => setHistoryStudentId(null)}
        title={
          historySummary
            ? `Fee History — ${historySummary.student.full_name}`
            : 'Fee History'
        }
        subtitle={
          historySummary
            ? `Monthly Fee: ${formatCurrency(
                historySummary.monthlyFee
              )} • Total Paid: ${formatCurrency(
                historySummary.totalPaid
              )} • Pending: ${formatCurrency(historySummary.totalPending)}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {historySummary && (
          <div className="space-y-5">
            {/* Monthly Breakdown */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Month-Wise Fee Ledger
              </h3>

              {/* Mobile Cards (prevents horizontal clipping on 320px-430px screens) */}
              <div className="space-y-2.5 sm:hidden">
                {historySummary.months.map((m) => (
                  <div
                    key={m.monthKey}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {m.labelWithYear}
                        </p>
                        {m.lastPaymentDate && (
                          <p className="text-[11px] text-slate-500">
                            Paid: {formatDate(m.lastPaymentDate)}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          STATUS_BADGES[m.status]
                        }`}
                      >
                        {STATUS_LABELS[m.status]}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-white border border-slate-100 p-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-500">Fee</p>
                        <p className="font-semibold text-slate-900 truncate">
                          {formatCurrency(m.feeAmount)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-500">Paid</p>
                        <p className="font-semibold text-emerald-600 truncate">
                          {formatCurrency(m.paidAmount)}
                        </p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[10px] text-slate-500">Remaining</p>
                        <p className="font-bold text-rose-600 truncate">
                          {formatCurrency(m.remaining)}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      {m.remaining > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryStudentId(null);
                            openRecordPayment(
                              historySummary.student.id,
                              m.monthKey,
                              m.remaining
                            );
                          }}
                          className="w-full py-2 px-3 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 text-center"
                        >
                          Pay {formatCurrency(m.remaining)}
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-600 font-semibold">
                          Cleared
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table */}
              <div className="hidden sm:block rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3">Fee</th>
                      <th className="py-2.5 px-3">Paid</th>
                      <th className="py-2.5 px-3">Remaining</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historySummary.months.map((m) => (
                      <tr key={m.monthKey}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {m.labelWithYear}
                          {m.lastPaymentDate && (
                            <span className="block text-[10px] font-normal text-slate-400">
                              Paid: {formatDate(m.lastPaymentDate)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {formatCurrency(m.feeAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-emerald-600 font-semibold">
                          {formatCurrency(m.paidAmount)}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-rose-600">
                          {formatCurrency(m.remaining)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              STATUS_BADGES[m.status]
                            }`}
                          >
                            {STATUS_LABELS[m.status]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {m.remaining > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryStudentId(null);
                                openRecordPayment(
                                  historySummary.student.id,
                                  m.monthKey,
                                  m.remaining
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-semibold hover:bg-sky-700"
                            >
                              Pay
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-semibold">
                              Cleared
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Individual Payment Transactions */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Payment Transactions ({historySummary.payments.length})
              </h3>
              {historySummary.payments.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No payments recorded yet for this student.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {historySummary.payments.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(p.amount)}{' '}
                          <span className="font-mono text-slate-500 font-normal">
                            • {p.receipt_no}
                          </span>
                        </p>
                        <p className="text-slate-500">
                          {formatDate(p.payment_date)} •{' '}
                          <span className="uppercase">
                            {p.payment_method.replace('_', ' ')}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          aria-label="Delete payment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Record Fee Payment"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Student *
            </label>
            <select
              required
              value={payForm.student_id}
              onChange={(e) =>
                setPayForm({ ...payForm, student_id: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">Select a student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.enrollment_no})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Billing Month (optional)
              </label>
              <input
                type="month"
                value={payForm.billing_month ? payForm.billing_month.slice(0, 7) : ''}
                onChange={(e) =>
                  setPayForm({
                    ...payForm,
                    billing_month: e.target.value ? `${e.target.value}-01` : '',
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Leave blank to auto-apply to oldest unpaid months.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (₹) *
              </label>
              <div className="relative">
                <IndianRupee className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={payForm.amount}
                  onChange={(e) =>
                    setPayForm({ ...payForm, amount: e.target.value })
                  }
                  placeholder="1500"
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Date
              </label>
              <input
                type="date"
                value={payForm.payment_date}
                onChange={(e) =>
                  setPayForm({ ...payForm, payment_date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Method
              </label>
              <select
                value={payForm.payment_method}
                onChange={(e) =>
                  setPayForm({ ...payForm, payment_method: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Receipt No *
              </label>
              <input
                type="text"
                required
                value={payForm.receipt_no}
                onChange={(e) =>
                  setPayForm({ ...payForm, receipt_no: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono uppercase focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              type="text"
              value={payForm.remarks}
              onChange={(e) =>
                setPayForm({ ...payForm, remarks: e.target.value })
              }
              placeholder="e.g. Partial payment for January"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        title="Official Fee Receipt"
        maxWidth="max-w-md"
      >
        {receiptPayment && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 p-5 bg-slate-50/50 space-y-3">
              <div className="text-center border-b border-slate-200 pb-3">
                <p className="font-bold text-lg text-slate-900">
                  Fly High Institute
                </p>
                <p className="text-xs text-slate-500">Fee Payment Receipt</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-slate-500">Receipt No</p>
                  <p className="font-mono font-bold text-slate-900">
                    {receiptPayment.receipt_no}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500">Date</p>
                  <p className="font-semibold text-slate-900">
                    {formatDate(receiptPayment.payment_date)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Student</p>
                  <p className="font-semibold text-slate-900">
                    {receiptPayment.students?.full_name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500">Enrollment No</p>
                  <p className="font-mono text-slate-900">
                    {receiptPayment.students?.enrollment_no}
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">
                  Amount Paid
                </span>
                <span className="text-xl font-bold text-emerald-600">
                  {formatCurrency(receiptPayment.amount)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeletePayment}
        loading={deleting}
        title="Delete Payment"
        message={`Are you sure you want to delete receipt "${deleteTarget?.receipt_no}"?`}
      />
    </div>
  );
}
