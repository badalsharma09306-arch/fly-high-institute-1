'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Pencil,
  Trash2,
  Phone,
  Upload,
  Loader2,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { getCached, invalidatePrefix, setCached } from '@/lib/cache';
import {
  formatCurrency,
  formatDate,
  generateEnrollmentNo,
  getFriendlyErrorMessage,
  getInitials,
  getTodayISO,
  isValidEmail,
  isValidPhone,
} from '@/lib/utils';

const PAGE_SIZE = 15;

const EMPTY_STUDENT = {
  enrollment_no: '',
  full_name: '',
  email: '',
  phone: '',
  guardian_name: '',
  guardian_phone: '',
  address: '',
  date_of_birth: '',
  course_id: '',
  batch_id: '',
  monthly_fee: '',
  fee_start_date: getTodayISO(),
  fee_end_date: '',
  admission_date: getTodayISO(),
  photo_url: '',
  status: 'active',
  notes: '',
};

export default function StudentsPage() {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_STUDENT);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCached('students:list', 30000);
        if (cached) {
          setStudents(cached.students);
          setCourses(cached.courses);
          setBatches(cached.batches);
          setLoading(false);
          return;
        }
      } else {
        setLoading(true);
      }

      try {
        const supabase = createClient();
        const [sRes, cRes, bRes] = await Promise.all([
          supabase
            .from('students')
            .select(
              'id, enrollment_no, full_name, email, phone, guardian_name, guardian_phone, address, date_of_birth, course_id, batch_id, monthly_fee, fee_start_date, fee_end_date, admission_date, photo_url, status, notes, courses(title, code, fee_amount), batches(name)'
            )
            .order('created_at', { ascending: false }),
          supabase.from('courses').select('id, title, code, fee_amount').order('title'),
          supabase.from('batches').select('id, name, course_id').order('name'),
        ]);

        if (sRes.error) throw sRes.error;
        if (cRes.error) throw cRes.error;
        if (bRes.error) throw bRes.error;

        const payload = {
          students: sRes.data || [],
          courses: cRes.data || [],
          batches: bRes.data || [],
        };
        setCached('students:list', payload);
        setStudents(payload.students);
        setCourses(payload.courses);
        setBatches(payload.batches);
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
        setEditing(null);
        setForm({
          ...EMPTY_STUDENT,
          enrollment_no: generateEnrollmentNo(),
          admission_date: getTodayISO(),
          fee_start_date: getTodayISO(),
        });
        setModalOpen(true);
      }, 0);
      return () => clearTimeout(id);
    }
  }, []);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (courseFilter !== 'all' && s.course_id !== courseFilter) return false;
      if (!q) return true;
      return (
        s.full_name?.toLowerCase().includes(q) ||
        s.enrollment_no?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q)
      );
    });
  }, [students, search, statusFilter, courseFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedStudents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safePage]);

  const availableBatches = useMemo(() => {
    if (!form.course_id) return batches;
    return batches.filter((b) => b.course_id === form.course_id);
  }, [batches, form.course_id]);

  function openNew() {
    setEditing(null);
    setForm({
      ...EMPTY_STUDENT,
      enrollment_no: generateEnrollmentNo(),
      admission_date: getTodayISO(),
      fee_start_date: getTodayISO(),
    });
    setModalOpen(true);
  }

  function openEdit(student) {
    setEditing(student);
    setForm({
      enrollment_no: student.enrollment_no || '',
      full_name: student.full_name || '',
      email: student.email || '',
      phone: student.phone || '',
      guardian_name: student.guardian_name || '',
      guardian_phone: student.guardian_phone || '',
      address: student.address || '',
      date_of_birth: student.date_of_birth || '',
      course_id: student.course_id || '',
      batch_id: student.batch_id || '',
      monthly_fee:
        student.monthly_fee != null
          ? String(student.monthly_fee)
          : student.courses?.fee_amount != null
          ? String(student.courses.fee_amount)
          : '',
      fee_start_date: student.fee_start_date || student.admission_date || getTodayISO(),
      fee_end_date: student.fee_end_date || '',
      admission_date: student.admission_date || getTodayISO(),
      photo_url: student.photo_url || '',
      status: student.status || 'active',
      notes: student.notes || '',
    });
    setModalOpen(true);
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (JPG, PNG, WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be smaller than 2 MB.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const supabase = createClient();
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `students/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('student-photos')
        .upload(filePath, file, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: pubData } = supabase.storage
        .from('student-photos')
        .getPublicUrl(filePath);

      setForm((prev) => ({ ...prev, photo_url: pubData.publicUrl }));
      toast.success('Photo uploaded!');
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.full_name.trim()) {
      toast.error('Student full name is required.');
      return;
    }
    if (!form.enrollment_no.trim()) {
      toast.error('Enrollment number is required.');
      return;
    }
    if (!isValidPhone(form.phone)) {
      toast.error('Please enter a valid 10-15 digit phone number.');
      return;
    }
    if (!isValidEmail(form.email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    const monthlyFeeNum =
      form.monthly_fee === '' ? null : Number(form.monthly_fee);
    if (monthlyFeeNum !== null && (Number.isNaN(monthlyFeeNum) || monthlyFeeNum < 0)) {
      toast.error('Monthly fee cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        enrollment_no: form.enrollment_no.trim().toUpperCase(),
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim(),
        guardian_name: form.guardian_name.trim() || null,
        guardian_phone: form.guardian_phone.trim() || null,
        address: form.address.trim() || null,
        date_of_birth: form.date_of_birth || null,
        course_id: form.course_id || null,
        batch_id: form.batch_id || null,
        monthly_fee: monthlyFeeNum,
        fee_start_date: form.fee_start_date || form.admission_date || getTodayISO(),
        fee_end_date: form.fee_end_date || null,
        admission_date: form.admission_date || getTodayISO(),
        photo_url: form.photo_url || null,
        status: form.status,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        const { error } = await supabase
          .from('students')
          .update(payload)
          .eq('id', editing.id);
        if (error) throw error;
        toast.success('Student record updated.');
      } else {
        const { error } = await supabase.from('students').insert(payload);
        if (error) throw error;
        toast.success('Student admitted successfully!');
      }

      invalidatePrefix('students:');
      invalidatePrefix('fees:');
      invalidatePrefix('dashboard:');
      setModalOpen(false);
      await fetchData(true);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Student record deleted.');
      invalidatePrefix('students:');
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Students Directory
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {students.length} total student{students.length === 1 ? '' : 's'} registered
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            Admit Student
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, enrollment no, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="dropped">Dropped</option>
        </select>
      </div>

      {/* Loading / Empty */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">No students found</p>
          <p className="text-sm text-slate-500 mt-1">
            {students.length === 0
              ? 'Click "Admit Student" to register your first student.'
              : 'Try adjusting your search or filters.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {paginatedStudents.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-full bg-sky-100 text-sky-700 font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                      {s.photo_url ? (
                        <img
                          src={s.photo_url}
                          alt={s.full_name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(s.full_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {s.full_name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {s.enrollment_no}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                      s.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : s.status === 'completed'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <div className="space-y-0.5 min-w-0">
                    <p className="flex items-center gap-1.5">
                      <GraduationCap className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {s.courses?.title || 'No course'}{' '}
                        {s.batches?.name ? `• ${s.batches.name}` : ''}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {s.phone} • Fee:{' '}
                      {formatCurrency(s.monthly_fee ?? s.courses?.fee_amount ?? 0)}
                      /mo
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">Course &amp; Batch</th>
                    <th className="py-3.5 px-4">Monthly Fee</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Admission</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginatedStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-sky-100 text-sky-700 font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                            {s.photo_url ? (
                              <img
                                src={s.photo_url}
                                alt={s.full_name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(s.full_name)
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {s.full_name}
                            </p>
                            <p className="text-xs font-mono text-slate-500">
                              {s.enrollment_no}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800">
                          {s.courses?.title || '—'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {s.batches?.name || 'No batch assigned'}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {formatCurrency(
                          s.monthly_fee ?? s.courses?.fee_amount ?? 0
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{s.phone}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {formatDate(s.admission_date)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                            s.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : s.status === 'completed'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                            aria-label="Edit student"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            aria-label="Delete student"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredStudents.length)} of{' '}
                {filteredStudents.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 font-semibold">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Student Record' : 'Admit New Student'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Photo Upload */}
          <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="h-14 w-14 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center shrink-0 overflow-hidden">
              {form.photo_url ? (
                <img
                  src={form.photo_url}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(form.full_name)
              )}
            </div>
            <div className="flex-1">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploadingPhoto ? 'Uploading...' : 'Upload Student Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-500 mt-1">
                Stored securely in Supabase Storage (max 2 MB).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                placeholder="Student full name"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enrollment No *
              </label>
              <input
                type="text"
                required
                value={form.enrollment_no}
                onChange={(e) =>
                  setForm({ ...form, enrollment_no: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone / WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="student@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Course
              </label>
              <select
                value={form.course_id}
                onChange={(e) => {
                  const selectedCourse = courses.find(
                    (c) => c.id === e.target.value
                  );
                  setForm({
                    ...form,
                    course_id: e.target.value,
                    batch_id: '',
                    monthly_fee:
                      form.monthly_fee === '' && selectedCourse
                        ? String(selectedCourse.fee_amount)
                        : form.monthly_fee,
                  });
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batch
              </label>
              <select
                value={form.batch_id}
                onChange={(e) => setForm({ ...form, batch_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">Select batch</option>
                {availableBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly Fee (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.monthly_fee}
                onChange={(e) =>
                  setForm({ ...form, monthly_fee: e.target.value })
                }
                placeholder="1500"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admission Date *
              </label>
              <input
                type="date"
                required
                value={form.admission_date}
                onChange={(e) => {
                  const nextAdm = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    admission_date: nextAdm,
                    fee_start_date:
                      !prev.fee_start_date ||
                      prev.fee_start_date === prev.admission_date
                        ? nextAdm
                        : prev.fee_start_date,
                  }));
                }}
                className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fee Start Date
              </label>
              <input
                type="date"
                value={form.fee_start_date}
                onChange={(e) =>
                  setForm({ ...form, fee_start_date: e.target.value })
                }
                className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fee End Date (if left)
              </label>
              <input
                type="date"
                value={form.fee_end_date}
                onChange={(e) =>
                  setForm({ ...form, fee_end_date: e.target.value })
                }
                className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="dropped">Dropped</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guardian Name
              </label>
              <input
                type="text"
                value={form.guardian_name}
                onChange={(e) =>
                  setForm({ ...form, guardian_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="City, street address"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              {editing ? 'Save Changes' : 'Admit Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Student"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}" (${deleteTarget?.enrollment_no})? Their fee and attendance records will also be deleted.`}
      />
    </div>
  );
}
