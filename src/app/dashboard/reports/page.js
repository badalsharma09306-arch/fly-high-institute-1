'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  RefreshCw,
  Users,
  IndianRupee,
  CalendarCheck2,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { formatCurrency, getFriendlyErrorMessage } from '@/lib/utils';

function downloadCsv(filename, headers, rows) {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [staff, setStaff] = useState([]);

  const fetchAll = useCallback(
    async (withSpinner = true) => {
      if (withSpinner) setLoading(true);
      try {
        const supabase = createClient();
        const [sRes, cRes, pRes, aRes, iRes, stRes] = await Promise.all([
          supabase.from('students').select('id, enrollment_no, full_name, phone, status, course_id, admission_date'),
          supabase.from('courses').select('id, title, code, fee_amount'),
          supabase.from('fee_payments').select('id, receipt_no, amount, payment_date, payment_method, course_id, students(full_name, enrollment_no)'),
          supabase.from('attendance').select('id, status'),
          supabase.from('inquiries').select('id, status'),
          supabase.from('staff').select('id, employee_code, full_name, role, department, phone, salary, status'),
        ]);

        const err =
          sRes.error || cRes.error || pRes.error || aRes.error || iRes.error || stRes.error;
        if (err) throw err;

        setStudents(sRes.data || []);
        setCourses(cRes.data || []);
        setPayments(pRes.data || []);
        setAttendance(aRes.data || []);
        setInquiries(iRes.data || []);
        setStaff(stRes.data || []);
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
      fetchAll(false);
    }, 0);
    return () => clearTimeout(id);
  }, [fetchAll]);

  const totalRevenue = useMemo(
    () => payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [payments]
  );

  const paymentByMethod = useMemo(() => {
    const methods = ['upi', 'cash', 'card', 'bank_transfer'];
    return methods.map((m) => {
      const sum = payments
        .filter((p) => p.payment_method === m)
        .reduce((acc, p) => acc + Number(p.amount || 0), 0);
      const pct = totalRevenue > 0 ? Math.round((sum / totalRevenue) * 100) : 0;
      return { method: m, amount: sum, pct };
    });
  }, [payments, totalRevenue]);

  const attendanceStats = useMemo(() => {
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === 'present').length;
    const absent = attendance.filter((a) => a.status === 'absent').length;
    const late = attendance.filter((a) => a.status === 'late').length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { total, present, absent, late, rate };
  }, [attendance]);

  const inquiryConversion = useMemo(() => {
    const total = inquiries.length;
    const enrolled = inquiries.filter((i) => i.status === 'enrolled').length;
    const rate = total > 0 ? Math.round((enrolled / total) * 100) : 0;
    return { total, enrolled, rate };
  }, [inquiries]);

  const courseBreakdown = useMemo(() => {
    return courses.map((c) => {
      const enrolledCount = students.filter((s) => s.course_id === c.id).length;
      const collected = payments
        .filter((p) => p.course_id === c.id)
        .reduce((acc, p) => acc + Number(p.amount || 0), 0);
      return {
        id: c.id,
        title: c.title,
        code: c.code,
        enrolledCount,
        collected,
      };
    });
  }, [courses, students, payments]);

  function exportStudentsCsv() {
    downloadCsv(
      'fly-high-students.csv',
      ['Enrollment No', 'Full Name', 'Phone', 'Status', 'Admission Date'],
      students.map((s) => [
        s.enrollment_no,
        s.full_name,
        s.phone,
        s.status,
        s.admission_date,
      ])
    );
    toast.success('Students CSV exported.');
  }

  function exportPaymentsCsv() {
    downloadCsv(
      'fly-high-fee-payments.csv',
      ['Receipt No', 'Student', 'Enrollment No', 'Amount', 'Method', 'Date'],
      payments.map((p) => [
        p.receipt_no,
        p.students?.full_name || '',
        p.students?.enrollment_no || '',
        p.amount,
        p.payment_method,
        p.payment_date,
      ])
    );
    toast.success('Fee Payments CSV exported.');
  }

  function exportStaffCsv() {
    downloadCsv(
      'fly-high-staff.csv',
      ['Emp Code', 'Full Name', 'Role', 'Department', 'Phone', 'Salary', 'Status'],
      staff.map((s) => [
        s.employee_code,
        s.full_name,
        s.role,
        s.department || '',
        s.phone,
        s.salary,
        s.status,
      ])
    );
    toast.success('Staff CSV exported.');
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Financial, enrollment, and attendance performance across Fly High Institute.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => fetchAll(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <IndianRupee className="h-4 w-4 text-emerald-600" />
            Total Fee Revenue
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatCurrency(totalRevenue)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {payments.length} payment(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <Users className="h-4 w-4 text-sky-600" />
            Total Students
          </div>
          <p className="text-2xl font-bold text-slate-900">{students.length}</p>
          <p className="text-xs text-slate-500 mt-1">
            {students.filter((s) => s.status === 'active').length} active
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <CalendarCheck2 className="h-4 w-4 text-indigo-600" />
            Attendance Rate
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {attendanceStats.rate}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {attendanceStats.total} records logged
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <UserCheck className="h-4 w-4 text-amber-600" />
            Inquiry Conversion
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {inquiryConversion.rate}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {inquiryConversion.enrolled} of {inquiryConversion.total} enrolled
          </p>
        </div>
      </div>

      {/* Exports */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs no-print">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Export Data (CSV)
        </h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportStudentsCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700"
          >
            <Download className="h-3.5 w-3.5" />
            Students CSV
          </button>
          <button
            type="button"
            onClick={exportPaymentsCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700"
          >
            <Download className="h-3.5 w-3.5" />
            Fee Payments CSV
          </button>
          <button
            type="button"
            onClick={exportStaffCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700"
          >
            <Download className="h-3.5 w-3.5" />
            Staff Directory CSV
          </button>
        </div>
      </div>

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Payment Methods */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-sky-600" />
            Revenue by Payment Method
          </h2>
          <div className="space-y-4">
            {paymentByMethod.map((item) => (
              <div key={item.method} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="uppercase text-slate-700">
                    {item.method.replace('_', ' ')}
                  </span>
                  <span className="text-slate-900">
                    {formatCurrency(item.amount)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-all"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Course Performance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Course-wise Enrollment &amp; Revenue
          </h2>
          {courseBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No courses available yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {courseBreakdown.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {c.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.code} • {c.enrolledCount} student(s)
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 shrink-0">
                    {formatCurrency(c.collected)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
