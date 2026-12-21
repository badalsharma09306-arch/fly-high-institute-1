'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  Loader2,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { getFriendlyErrorMessage, getTodayISO, getInitials } from '@/lib/utils';

export default function AttendancePage() {
  const toast = useToast();
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(getTodayISO());
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({});
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadBatches = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('batches')
        .select('id, name, schedule, courses(title)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setBatches(data || []);
      if (data?.length && !selectedBatchId) {
        setSelectedBatchId(data[0].id);
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setLoadingBatches(false);
    }
  }, [selectedBatchId, toast]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadBatches();
    }, 0);
    return () => clearTimeout(id);
  }, [loadBatches]);

  const loadBatchStudents = useCallback(async () => {
    if (!selectedBatchId || !attendanceDate) return;
    try {
      const supabase = createClient();
      const [sRes, aRes] = await Promise.all([
        supabase
          .from('students')
          .select('id, full_name, enrollment_no, photo_url')
          .eq('batch_id', selectedBatchId)
          .eq('status', 'active')
          .order('full_name'),
        supabase
          .from('attendance')
          .select('student_id, status, remarks')
          .eq('batch_id', selectedBatchId)
          .eq('attendance_date', attendanceDate),
      ]);

      if (sRes.error) throw sRes.error;
      if (aRes.error) throw aRes.error;

      const map = {};
      (aRes.data || []).forEach((row) => {
        map[row.student_id] = row.status;
      });

      setStudents(sRes.data || []);
      setRecords(map);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setLoadingList(false);
    }
  }, [selectedBatchId, attendanceDate, toast]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadBatchStudents();
    }, 0);
    return () => clearTimeout(id);
  }, [loadBatchStudents]);

  function setStudentStatus(studentId, status) {
    setRecords((prev) => ({ ...prev, [studentId]: status }));
  }

  function markAllPresent() {
    const next = {};
    students.forEach((s) => {
      next[s.id] = 'present';
    });
    setRecords(next);
  }

  async function handleSaveAttendance() {
    if (!selectedBatchId || students.length === 0) return;

    const rowsToSave = students
      .filter((s) => records[s.id])
      .map((s) => ({
        student_id: s.id,
        batch_id: selectedBatchId,
        attendance_date: attendanceDate,
        status: records[s.id],
      }));

    if (rowsToSave.length === 0) {
      toast.error('Please mark attendance for at least one student.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('attendance')
        .upsert(rowsToSave, {
          onConflict: 'student_id,batch_id,attendance_date',
        });
      if (error) throw error;
      toast.success(`Saved attendance for ${rowsToSave.length} student(s).`);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const presentCount = students.filter((s) => records[s.id] === 'present').length;
  const absentCount = students.filter((s) => records[s.id] === 'absent').length;
  const lateCount = students.filter((s) => records[s.id] === 'late').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Daily Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Select a batch and date to mark student attendance.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveAttendance}
          disabled={saving || students.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs disabled:opacity-50 transition-colors"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Attendance
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Select Batch
          </label>
          <select
            value={selectedBatchId}
            onChange={(e) => setSelectedBatchId(e.target.value)}
            disabled={loadingBatches}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
          >
            {batches.length === 0 ? (
              <option value="">No batches available</option>
            ) : (
              batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.courses?.title || 'Course'}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Date
          </label>
          <input
            type="date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Summary & Quick Action */}
      {students.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              Present: {presentCount}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
              Absent: {absentCount}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              Late: {lateCount}
            </span>
          </div>

          <button
            type="button"
            onClick={markAllPresent}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Mark All Present
          </button>
        </div>
      )}

      {/* Student Attendance List */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loadingList || loadingBatches ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : !selectedBatchId ? (
          <div className="p-10 text-center text-sm text-slate-500">
            <CalendarCheck2 className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            Create a batch first in Courses &amp; Batches to track attendance.
          </div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            No active students assigned to this batch yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {students.map((student) => {
              const current = records[student.id] || '';
              return (
                <div
                  key={student.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-sky-100 text-sky-700 font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {student.photo_url ? (
                        <img
                          src={student.photo_url}
                          alt={student.full_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(student.full_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {student.full_name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {student.enrollment_no}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 w-full sm:w-72">
                    <button
                      type="button"
                      onClick={() => setStudentStatus(student.id, 'present')}
                      className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors ${
                        current === 'present'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Present</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentStatus(student.id, 'absent')}
                      className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors ${
                        current === 'absent'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Absent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentStatus(student.id, 'late')}
                      className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors ${
                        current === 'late'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Late</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
