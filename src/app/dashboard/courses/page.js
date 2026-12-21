'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Layers,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Clock,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatCurrency, formatDate, getFriendlyErrorMessage } from '@/lib/utils';

const EMPTY_COURSE = {
  title: '',
  code: '',
  description: '',
  duration_months: '6',
  fee_amount: '15000',
  status: 'active',
};

const EMPTY_BATCH = {
  course_id: '',
  name: '',
  instructor_name: '',
  schedule: '',
  start_date: '',
  end_date: '',
  max_students: '30',
  status: 'active',
};

export default function CoursesAndBatchesPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  // Course modal state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [savingCourse, setSavingCourse] = useState(false);

  // Batch modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [batchForm, setBatchForm] = useState(EMPTY_BATCH);
  const [savingBatch, setSavingBatch] = useState(false);

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async (withSpinner = true) => {
    if (withSpinner) setLoading(true);
    try {
      const supabase = createClient();
      const [cRes, bRes] = await Promise.all([
        supabase.from('courses').select('*').order('created_at', { ascending: false }),
        supabase
          .from('batches')
          .select('*, courses(title, code)')
          .order('created_at', { ascending: false }),
      ]);

      if (cRes.error) throw cRes.error;
      if (bRes.error) throw bRes.error;

      setCourses(cRes.data || []);
      setBatches(bRes.data || []);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchData(false);
    }, 0);
    return () => clearTimeout(id);
  }, [fetchData]);

  // --- Course Handlers ---
  function openNewCourse() {
    setEditingCourse(null);
    setCourseForm(EMPTY_COURSE);
    setCourseModalOpen(true);
  }

  function openEditCourse(course) {
    setEditingCourse(course);
    setCourseForm({
      title: course.title || '',
      code: course.code || '',
      description: course.description || '',
      duration_months: String(course.duration_months || 6),
      fee_amount: String(course.fee_amount || 0),
      status: course.status || 'active',
    });
    setCourseModalOpen(true);
  }

  async function handleSaveCourse(e) {
    e.preventDefault();
    if (!courseForm.title.trim() || !courseForm.code.trim()) {
      toast.error('Course title and code are required.');
      return;
    }
    const duration = Number(courseForm.duration_months);
    const fee = Number(courseForm.fee_amount);
    if (Number.isNaN(duration) || duration <= 0) {
      toast.error('Duration must be greater than 0 months.');
      return;
    }
    if (Number.isNaN(fee) || fee < 0) {
      toast.error('Fee amount cannot be negative.');
      return;
    }

    setSavingCourse(true);
    try {
      const supabase = createClient();
      const payload = {
        title: courseForm.title.trim(),
        code: courseForm.code.trim().toUpperCase(),
        description: courseForm.description.trim() || null,
        duration_months: duration,
        fee_amount: fee,
        status: courseForm.status,
      };

      if (editingCourse) {
        const { error } = await supabase
          .from('courses')
          .update(payload)
          .eq('id', editingCourse.id);
        if (error) throw error;
        toast.success('Course updated.');
      } else {
        const { error } = await supabase.from('courses').insert(payload);
        if (error) throw error;
        toast.success('Course created.');
      }

      setCourseModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSavingCourse(false);
    }
  }

  // --- Batch Handlers ---
  function openNewBatch() {
    setEditingBatch(null);
    setBatchForm({
      ...EMPTY_BATCH,
      course_id: courses[0]?.id || '',
    });
    setBatchModalOpen(true);
  }

  function openEditBatch(batch) {
    setEditingBatch(batch);
    setBatchForm({
      course_id: batch.course_id || '',
      name: batch.name || '',
      instructor_name: batch.instructor_name || '',
      schedule: batch.schedule || '',
      start_date: batch.start_date || '',
      end_date: batch.end_date || '',
      max_students: String(batch.max_students || 30),
      status: batch.status || 'active',
    });
    setBatchModalOpen(true);
  }

  async function handleSaveBatch(e) {
    e.preventDefault();
    if (!batchForm.course_id) {
      toast.error('Please select a course first.');
      return;
    }
    if (!batchForm.name.trim()) {
      toast.error('Batch name is required.');
      return;
    }
    const maxStudents = Number(batchForm.max_students);
    if (Number.isNaN(maxStudents) || maxStudents <= 0) {
      toast.error('Max students must be at least 1.');
      return;
    }

    setSavingBatch(true);
    try {
      const supabase = createClient();
      const payload = {
        course_id: batchForm.course_id,
        name: batchForm.name.trim(),
        instructor_name: batchForm.instructor_name.trim() || null,
        schedule: batchForm.schedule.trim() || null,
        start_date: batchForm.start_date || null,
        end_date: batchForm.end_date || null,
        max_students: maxStudents,
        status: batchForm.status,
      };

      if (editingBatch) {
        const { error } = await supabase
          .from('batches')
          .update(payload)
          .eq('id', editingBatch.id);
        if (error) throw error;
        toast.success('Batch updated.');
      } else {
        const { error } = await supabase.from('batches').insert(payload);
        if (error) throw error;
        toast.success('Batch created.');
      }

      setBatchModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSavingBatch(false);
    }
  }

  // --- Delete Handler ---
  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const table = deleteTarget.type === 'course' ? 'courses' : 'batches';
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', deleteTarget.item.id);
      if (error) throw error;

      toast.success(
        `${deleteTarget.type === 'course' ? 'Course' : 'Batch'} deleted.`
      );
      setDeleteTarget(null);
      await fetchData();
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
            Courses &amp; Batches
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure institute programs, fee structures, and class schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={activeTab === 'courses' ? openNewCourse : openNewBatch}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          {activeTab === 'courses' ? 'Add Course' : 'Add Batch'}
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl bg-slate-200/70 p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('courses')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'courses'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Courses ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('batches')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'batches'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="h-4 w-4" />
          Batches ({batches.length})
        </button>
      </div>

      {/* Courses List */}
      {activeTab === 'courses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))
          ) : courses.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-900">No courses yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Add your first course to start enrolling students and creating batches.
              </p>
            </div>
          ) : (
            courses.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-700 font-mono text-xs font-semibold">
                      {c.code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                        c.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {c.title}
                  </h3>
                  {c.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {c.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {formatCurrency(c.fee_amount)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.duration_months} months
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCourse(c)}
                      className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                      aria-label="Edit course"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ type: 'course', item: c })
                      }
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      aria-label="Delete course"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Batches List */}
      {activeTab === 'batches' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))
          ) : batches.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Layers className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-900">No batches yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Create a batch linked to a course to manage schedules and attendance.
              </p>
            </div>
          ) : (
            batches.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-indigo-600 truncate">
                      {b.courses?.title || 'Course'}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                        b.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : b.status === 'upcoming'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{b.name}</h3>
                  {b.instructor_name && (
                    <p className="text-xs text-slate-600 mt-1">
                      Instructor: <span className="font-medium">{b.instructor_name}</span>
                    </p>
                  )}
                  <div className="mt-3 space-y-1 text-xs text-slate-500">
                    {b.schedule && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {b.schedule}
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      Max Capacity: {b.max_students} students
                    </p>
                    {b.start_date && (
                      <p>Starts: {formatDate(b.start_date)}</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openEditBatch(b)}
                    className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                    aria-label="Edit batch"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'batch', item: b })}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    aria-label="Delete batch"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Course Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Add New Course'}
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Course Title *
              </label>
              <input
                type="text"
                required
                value={courseForm.title}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, title: e.target.value })
                }
                placeholder="e.g. Full-Stack Web Development"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Code *
              </label>
              <input
                type="text"
                required
                value={courseForm.code}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, code: e.target.value })
                }
                placeholder="FSWD-01"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm uppercase focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Duration (Months) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={courseForm.duration_months}
                onChange={(e) =>
                  setCourseForm({
                    ...courseForm,
                    duration_months: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Course Fee (₹) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={courseForm.fee_amount}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, fee_amount: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={courseForm.status}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, status: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={courseForm.description}
              onChange={(e) =>
                setCourseForm({ ...courseForm, description: e.target.value })
              }
              placeholder="Syllabus highlights, eligibility, etc."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCourse}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {savingCourse && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingCourse ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? 'Edit Batch' : 'Add New Batch'}
      >
        <form onSubmit={handleSaveBatch} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Course *
            </label>
            <select
              required
              value={batchForm.course_id}
              onChange={(e) =>
                setBatchForm({ ...batchForm, course_id: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">Select a course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batch Name *
              </label>
              <input
                type="text"
                required
                value={batchForm.name}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, name: e.target.value })
                }
                placeholder="e.g. Morning Batch A"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Instructor Name
              </label>
              <input
                type="text"
                value={batchForm.instructor_name}
                onChange={(e) =>
                  setBatchForm({
                    ...batchForm,
                    instructor_name: e.target.value,
                  })
                }
                placeholder="e.g. Rahul Verma"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Schedule / Timings
            </label>
            <input
              type="text"
              value={batchForm.schedule}
              onChange={(e) =>
                setBatchForm({ ...batchForm, schedule: e.target.value })
              }
              placeholder="e.g. Mon - Fri, 10:00 AM - 12:00 PM"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={batchForm.start_date}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, start_date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Max Students
              </label>
              <input
                type="number"
                min="1"
                value={batchForm.max_students}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, max_students: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={batchForm.status}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, status: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="upcoming">Upcoming</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBatch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {savingBatch && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingBatch ? 'Save Changes' : 'Create Batch'}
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
        title={`Delete ${deleteTarget?.type === 'course' ? 'Course' : 'Batch'}`}
        message={
          deleteTarget?.type === 'course'
            ? `Are you sure you want to delete "${deleteTarget?.item?.title}"? Associated batches will also be removed.`
            : `Are you sure you want to delete batch "${deleteTarget?.item?.name}"?`
        }
      />
    </div>
  );
}
