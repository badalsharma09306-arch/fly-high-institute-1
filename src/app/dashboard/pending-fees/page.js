'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  MessageCircle,
  Search,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { getCached, setCached } from '@/lib/cache';
import { computeInstituteFeeSummaries } from '@/lib/fees';
import { buildWhatsAppFeeReminderUrl } from '@/lib/whatsapp';
import { formatCurrency, getFriendlyErrorMessage } from '@/lib/utils';

export default function PendingFeesPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [ledgerRows, setLedgerRows] = useState([]);
  const [payments, setPayments] = useState([]);

  const [batchFilter, setBatchFilter] = useState('all');
  const [overdueFilter, setOverdueFilter] = useState('all');
  const [search, setSearch] = useState('');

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
          supabase.from('batches').select('id, name, courses(title)').order('name'),
          supabase
            .from('fee_payments')
            .select(
              'id, student_id, course_id, batch_id, amount, payment_date, payment_method, receipt_no, billing_month, status, remarks'
            ),
          supabase
            .from('student_monthly_fees')
            .select(
              'id, student_id, batch_id, billing_month, fee_amount, paid_amount, due_date, status, last_payment_date'
            ),
        ]);

        if (sRes.error) throw sRes.error;
        if (bRes.error) throw bRes.error;
        if (pRes.error) throw pRes.error;

        const payload = {
          students: sRes.data || [],
          batches: bRes.data || [],
          payments: pRes.data || [],
          ledgerRows: lRes.error ? [] : lRes.data || [],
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

  const { studentSummaries, totals } = useMemo(
    () => computeInstituteFeeSummaries(students, batches, ledgerRows, payments),
    [students, batches, ledgerRows, payments]
  );

  const pendingList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentSummaries
      .filter((item) => item.totalPending > 0)
      .filter((item) => {
        if (batchFilter !== 'all' && item.student.batch_id !== batchFilter) {
          return false;
        }
        if (overdueFilter === 'overdue' && item.overdueMonthsCount === 0) {
          return false;
        }
        if (overdueFilter === 'not_overdue' && item.overdueMonthsCount > 0) {
          return false;
        }
        if (!q) return true;
        return (
          item.student.full_name?.toLowerCase().includes(q) ||
          item.student.phone?.toLowerCase().includes(q) ||
          item.student.enrollment_no?.toLowerCase().includes(q)
        );
      });
  }, [studentSummaries, batchFilter, overdueFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:text-sky-700 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Pending Fees Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            All students with outstanding balances (zero-pending students excluded).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/dashboard/fees"
            className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700"
          >
            Batch-Wise Fees
          </Link>
        </div>
      </div>

      {/* Total Outstanding Banner */}
      <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50/50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Total Outstanding Amount
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-rose-700">
              {formatCurrency(totals.totalPending)}
            </p>
          </div>
        </div>
        <div className="text-sm font-semibold text-slate-700">
          {totals.pendingStudentsCount} student
          {totals.pendingStudentsCount === 1 ? '' : 's'} with pending fees
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name or mobile number..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={overdueFilter}
          onChange={(e) => setOverdueFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Outstanding</option>
          <option value="overdue">Overdue Only</option>
          <option value="not_overdue">Current Month Due</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : pendingList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 p-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">
            All fees are cleared!
          </p>
          <p className="text-sm text-slate-500 mt-1">
            No students currently match this pending fees filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pendingList.map((item) => {
            const waUrl = buildWhatsAppFeeReminderUrl({
              studentName: item.student.full_name,
              phone: item.student.phone,
              pendingAmount: item.totalPending,
              pendingMonthNames: item.pendingMonths.map((m) => m.label),
            });

            return (
              <div
                key={item.student.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-slate-900">
                      {item.student.full_name}
                    </h2>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                      {item.student.batches?.name || 'No Batch'}
                    </span>
                    {item.overdueMonthsCount > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        {item.overdueMonthsCount} Overdue
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    Mobile: <span className="font-medium">{item.student.phone}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Pending Months:{' '}
                    <span className="font-semibold text-slate-800">
                      {item.pendingMonths.map((m) => m.labelWithYear).join(', ')}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="sm:text-right">
                    <p className="text-[11px] text-slate-500">Outstanding</p>
                    <p className="text-lg font-bold text-rose-600">
                      {formatCurrency(item.totalPending)}
                    </p>
                  </div>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shadow-xs"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
