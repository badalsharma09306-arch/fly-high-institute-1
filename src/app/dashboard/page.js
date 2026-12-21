'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  BookOpen,
  Layers,
  IndianRupee,
  Megaphone,
  UserPlus,
  CalendarCheck2,
  CreditCard,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Bell,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getCached, setCached } from '@/lib/cache';
import { computeInstituteFeeSummaries } from '@/lib/fees';
import { formatCurrency, formatDate, getFriendlyErrorMessage } from '@/lib/utils';

export default function DashboardOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [stats, setStats] = useState({
    studentsCount: 0,
    coursesCount: 0,
    batchesCount: 0,
    totalFees: 0,
    totalPendingFees: 0,
    pendingStudentsCount: 0,
    openInquiries: 0,
  });
  const [recentPayments, setRecentPayments] = useState([]);
  const [activeNotices, setActiveNotices] = useState([]);

  const loadDashboard = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh) {
      const cached = getCached('dashboard:overview', 25000);
      if (cached) {
        setStats(cached.stats);
        setRecentPayments(cached.recentPayments);
        setActiveNotices(cached.activeNotices);
        setLoading(false);
        return;
      }
    } else {
      setLoading(true);
    }

    setErrorMsg('');
    setSchemaMissing(false);
    try {
      const supabase = createClient();

      const [
        studentsRes,
        coursesRes,
        batchesRes,
        feesRes,
        ledgerRes,
        inquiriesRes,
        recentRes,
        noticesRes,
      ] = await Promise.all([
        supabase
          .from('students')
          .select(
            'id, status, course_id, batch_id, admission_date, monthly_fee, fee_start_date, fee_end_date, courses(fee_amount)'
          ),
        supabase
          .from('courses')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active'),
        supabase.from('batches').select('id, name, status'),
        supabase
          .from('fee_payments')
          .select('id, student_id, amount, payment_date, billing_month'),
        supabase
          .from('student_monthly_fees')
          .select(
            'id, student_id, billing_month, fee_amount, paid_amount, due_date, status, last_payment_date'
          ),
        supabase
          .from('inquiries')
          .select('id', { count: 'exact', head: true })
          .in('status', ['new', 'contacted']),
        supabase
          .from('fee_payments')
          .select(
            'id, amount, payment_date, payment_method, receipt_no, students(full_name, enrollment_no)'
          )
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('notices')
          .select('id, title, content, priority, created_at')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(4),
      ]);

      const firstErr =
        studentsRes.error ||
        coursesRes.error ||
        batchesRes.error ||
        feesRes.error ||
        inquiriesRes.error ||
        recentRes.error ||
        noticesRes.error;

      if (firstErr) {
        const msg = firstErr.message || '';
        if (
          msg.includes('relation') ||
          msg.includes('does not exist') ||
          firstErr.code === '42P01'
        ) {
          setSchemaMissing(true);
        } else {
          setErrorMsg(getFriendlyErrorMessage(firstErr));
        }
        return;
      }

      const studentsData = studentsRes.data || [];
      const batchesData = batchesRes.data || [];
      const paymentsData = feesRes.data || [];
      const ledgerData = ledgerRes.error ? [] : ledgerRes.data || [];

      const { totals } = computeInstituteFeeSummaries(
        studentsData,
        batchesData,
        ledgerData,
        paymentsData
      );

      const nextStats = {
        studentsCount: studentsData.filter((s) => s.status === 'active').length,
        coursesCount: coursesRes.count || 0,
        batchesCount: batchesData.filter((b) => b.status === 'active').length,
        totalFees: totals.totalCollected,
        totalPendingFees: totals.totalPending,
        pendingStudentsCount: totals.pendingStudentsCount,
        openInquiries: inquiriesRes.count || 0,
      };
      const nextRecent = recentRes.data || [];
      const nextNotices = noticesRes.data || [];

      setCached('dashboard:overview', {
        stats: nextStats,
        recentPayments: nextRecent,
        activeNotices: nextNotices,
      });

      setStats(nextStats);
      setRecentPayments(nextRecent);
      setActiveNotices(nextNotices);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadDashboard(false);
    }, 0);
    return () => clearTimeout(id);
  }, [loadDashboard]);

  const kpiCards = [
    {
      label: 'Active Students',
      value: stats.studentsCount,
      icon: Users,
      color: 'bg-sky-50 text-sky-600',
      href: '/dashboard/students',
    },
    {
      label: 'Active Courses',
      value: stats.coursesCount,
      icon: BookOpen,
      color: 'bg-indigo-50 text-indigo-600',
      href: '/dashboard/courses',
    },
    {
      label: 'Running Batches',
      value: stats.batchesCount,
      icon: Layers,
      color: 'bg-violet-50 text-violet-600',
      href: '/dashboard/courses',
    },
    {
      label: 'Fees Collected',
      value: formatCurrency(stats.totalFees),
      icon: IndianRupee,
      color: 'bg-emerald-50 text-emerald-600',
      href: '/dashboard/fees',
    },
    {
      label: 'Pending Fees',
      sublabel: `${stats.pendingStudentsCount} student(s)`,
      value: formatCurrency(stats.totalPendingFees),
      icon: AlertCircle,
      color: 'bg-rose-50 text-rose-600',
      href: '/dashboard/pending-fees',
      highlight: stats.totalPendingFees > 0,
    },
    {
      label: 'Open Inquiries',
      value: stats.openInquiries,
      icon: Megaphone,
      color: 'bg-amber-50 text-amber-600',
      href: '/dashboard/inquiries',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Institute Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time snapshot of Fly High Institute operations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadDashboard(true)}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Schema Missing Alert */}
      {schemaMissing && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900 space-y-1">
            <p className="font-semibold">
              Database tables are not created in Supabase yet
            </p>
            <p className="text-amber-800">
              Open your Supabase Dashboard → <strong>SQL Editor</strong>, paste
              the contents of{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                supabase/schema.sql
              </code>
              , click <strong>Run</strong>, and then click Refresh above.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`min-w-0 rounded-2xl border bg-white p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                card.highlight
                  ? 'border-rose-200 hover:border-rose-300'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center ${card.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                {card.href === '/dashboard/pending-fees' && (
                  <ArrowRight className="h-4 w-4 text-rose-400" />
                )}
              </div>
              <div>
                {loading ? (
                  <div className="h-7 w-16 bg-slate-100 rounded animate-pulse mb-1" />
                ) : (
                  <p
                    className={`text-xl font-bold ${
                      card.highlight ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {card.value}
                  </p>
                )}
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  {card.label}
                </p>
                {card.sublabel && !loading && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    {card.sublabel}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <Link
            href="/dashboard/students?action=new"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sky-50 hover:border-sky-200 px-3.5 py-3 text-sm font-medium text-slate-700 hover:text-sky-700 transition-colors"
          >
            <UserPlus className="h-4 w-4 text-sky-600 shrink-0" />
            <span>Add Student</span>
          </Link>
          <Link
            href="/dashboard/attendance"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sky-50 hover:border-sky-200 px-3.5 py-3 text-sm font-medium text-slate-700 hover:text-sky-700 transition-colors"
          >
            <CalendarCheck2 className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Mark Attendance</span>
          </Link>
          <Link
            href="/dashboard/fees?action=new"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sky-50 hover:border-sky-200 px-3.5 py-3 text-sm font-medium text-slate-700 hover:text-sky-700 transition-colors"
          >
            <CreditCard className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Record Fee</span>
          </Link>
          <Link
            href="/dashboard/inquiries?action=new"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sky-50 hover:border-sky-200 px-3.5 py-3 text-sm font-medium text-slate-700 hover:text-sky-700 transition-colors"
          >
            <Megaphone className="h-4 w-4 text-amber-600 shrink-0" />
            <span>New Inquiry</span>
          </Link>
        </div>
      </div>

      {/* Two-Column Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Fee Payments */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Fee Payments
            </h2>
            <Link
              href="/dashboard/fees"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : recentPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No fee payments recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPayments.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {p.students?.full_name || 'Student'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.receipt_no} • {formatDate(p.payment_date)} •{' '}
                      <span className="uppercase">{p.payment_method}</span>
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 shrink-0">
                    {formatCurrency(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Notices */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-sky-600" />
              Notice Board
            </h2>
            <Link
              href="/dashboard/inquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : activeNotices.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No active announcements right now.
            </p>
          ) : (
            <div className="space-y-3">
              {activeNotices.map((notice) => (
                <div
                  key={notice.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {notice.title}
                    </p>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        notice.priority === 'urgent'
                          ? 'bg-rose-100 text-rose-700'
                          : notice.priority === 'important'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {notice.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {notice.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
