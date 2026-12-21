'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Megaphone,
  Bell,
  Plus,
  Pencil,
  Trash2,
  UserCheck,
  Loader2,
  Phone,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  formatDate,
  generateEnrollmentNo,
  getFriendlyErrorMessage,
  getTodayISO,
  isValidEmail,
  isValidPhone,
} from '@/lib/utils';

const EMPTY_INQUIRY = {
  full_name: '',
  phone: '',
  email: '',
  interested_course_id: '',
  source: 'walk_in',
  status: 'new',
  follow_up_date: '',
  notes: '',
};

const EMPTY_NOTICE = {
  title: '',
  content: '',
  priority: 'normal',
  is_active: true,
};

export default function InquiriesAndNoticesPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('inquiries');
  const [inquiries, setInquiries] = useState([]);
  const [notices, setNotices] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [inqModalOpen, setInqModalOpen] = useState(false);
  const [editingInq, setEditingInq] = useState(null);
  const [inqForm, setInqForm] = useState(EMPTY_INQUIRY);
  const [savingInq, setSavingInq] = useState(false);

  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [noticeForm, setNoticeForm] = useState(EMPTY_NOTICE);
  const [savingNotice, setSavingNotice] = useState(false);

  const [convertingId, setConvertingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async (withSpinner = true) => {
    if (withSpinner) setLoading(true);
    try {
      const supabase = createClient();
      const [iRes, nRes, cRes] = await Promise.all([
        supabase
          .from('inquiries')
          .select('*, courses(title)')
          .order('created_at', { ascending: false }),
        supabase
          .from('notices')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('courses').select('id, title').order('title'),
      ]);

      if (iRes.error) throw iRes.error;
      if (nRes.error) throw nRes.error;
      if (cRes.error) throw cRes.error;

      setInquiries(iRes.data || []);
      setNotices(nRes.data || []);
      setCourses(cRes.data || []);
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'new') {
      const id = setTimeout(() => {
        setEditingInq(null);
        setInqForm(EMPTY_INQUIRY);
        setInqModalOpen(true);
      }, 0);
      return () => clearTimeout(id);
    }
  }, []);

  // --- Inquiry Handlers ---
  function openNewInq() {
    setEditingInq(null);
    setInqForm(EMPTY_INQUIRY);
    setInqModalOpen(true);
  }

  function openEditInq(item) {
    setEditingInq(item);
    setInqForm({
      full_name: item.full_name || '',
      phone: item.phone || '',
      email: item.email || '',
      interested_course_id: item.interested_course_id || '',
      source: item.source || 'walk_in',
      status: item.status || 'new',
      follow_up_date: item.follow_up_date || '',
      notes: item.notes || '',
    });
    setInqModalOpen(true);
  }

  async function handleSaveInq(e) {
    e.preventDefault();
    if (!inqForm.full_name.trim()) {
      toast.error('Full name is required.');
      return;
    }
    if (!isValidPhone(inqForm.phone)) {
      toast.error('Please enter a valid 10-15 digit phone number.');
      return;
    }
    if (!isValidEmail(inqForm.email)) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setSavingInq(true);
    try {
      const supabase = createClient();
      const payload = {
        full_name: inqForm.full_name.trim(),
        phone: inqForm.phone.trim(),
        email: inqForm.email.trim() || null,
        interested_course_id: inqForm.interested_course_id || null,
        source: inqForm.source,
        status: inqForm.status,
        follow_up_date: inqForm.follow_up_date || null,
        notes: inqForm.notes.trim() || null,
      };

      if (editingInq) {
        const { error } = await supabase
          .from('inquiries')
          .update(payload)
          .eq('id', editingInq.id);
        if (error) throw error;
        toast.success('Inquiry updated.');
      } else {
        const { error } = await supabase.from('inquiries').insert(payload);
        if (error) throw error;
        toast.success('Inquiry added.');
      }

      setInqModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSavingInq(false);
    }
  }

  async function handleConvertToStudent(inq) {
    setConvertingId(inq.id);
    try {
      const supabase = createClient();
      const enrollmentNo = generateEnrollmentNo();

      const { error: insertErr } = await supabase.from('students').insert({
        enrollment_no: enrollmentNo,
        full_name: inq.full_name,
        phone: inq.phone,
        email: inq.email || null,
        course_id: inq.interested_course_id || null,
        admission_date: getTodayISO(),
        status: 'active',
        notes: inq.notes ? `Converted from inquiry: ${inq.notes}` : null,
      });

      if (insertErr) throw insertErr;

      const { error: updateErr } = await supabase
        .from('inquiries')
        .update({ status: 'enrolled' })
        .eq('id', inq.id);

      if (updateErr) throw updateErr;

      toast.success(
        `${inq.full_name} enrolled as Student (${enrollmentNo})!`
      );
      await fetchData();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setConvertingId(null);
    }
  }

  // --- Notice Handlers ---
  function openNewNotice() {
    setEditingNotice(null);
    setNoticeForm(EMPTY_NOTICE);
    setNoticeModalOpen(true);
  }

  function openEditNotice(item) {
    setEditingNotice(item);
    setNoticeForm({
      title: item.title || '',
      content: item.content || '',
      priority: item.priority || 'normal',
      is_active: Boolean(item.is_active),
    });
    setNoticeModalOpen(true);
  }

  async function handleSaveNotice(e) {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.content.trim()) {
      toast.error('Notice title and content are required.');
      return;
    }

    setSavingNotice(true);
    try {
      const supabase = createClient();
      const payload = {
        title: noticeForm.title.trim(),
        content: noticeForm.content.trim(),
        priority: noticeForm.priority,
        is_active: noticeForm.is_active,
      };

      if (editingNotice) {
        const { error } = await supabase
          .from('notices')
          .update(payload)
          .eq('id', editingNotice.id);
        if (error) throw error;
        toast.success('Notice updated.');
      } else {
        const { error } = await supabase.from('notices').insert(payload);
        if (error) throw error;
        toast.success('Notice published.');
      }

      setNoticeModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSavingNotice(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const table = deleteTarget.type === 'inquiry' ? 'inquiries' : 'notices';
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', deleteTarget.item.id);
      if (error) throw error;

      toast.success(
        `${deleteTarget.type === 'inquiry' ? 'Inquiry' : 'Notice'} deleted.`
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
            Inquiries &amp; Notices
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track admission leads and publish institute announcements.
          </p>
        </div>

        <button
          type="button"
          onClick={activeTab === 'inquiries' ? openNewInq : openNewNotice}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          {activeTab === 'inquiries' ? 'New Inquiry' : 'Post Notice'}
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl bg-slate-200/70 p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('inquiries')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'inquiries'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          Inquiries ({inquiries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notices')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'notices'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bell className="h-4 w-4" />
          Notices ({notices.length})
        </button>
      </div>

      {/* Inquiries Tab */}
      {activeTab === 'inquiries' && (
        <div className="space-y-3">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))
          ) : inquiries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Megaphone className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-900">No inquiries yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Log walk-in or phone inquiries and convert them to students in one click.
              </p>
            </div>
          ) : (
            inquiries.map((inq) => (
              <div
                key={inq.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900">
                      {inq.full_name}
                    </h3>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                        inq.status === 'enrolled'
                          ? 'bg-emerald-50 text-emerald-700'
                          : inq.status === 'new'
                          ? 'bg-sky-50 text-sky-700'
                          : inq.status === 'contacted'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {inq.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {inq.phone}
                    {inq.courses?.title ? ` • Interested in: ${inq.courses.title}` : ''}
                  </p>
                  {inq.follow_up_date && (
                    <p className="text-xs text-slate-500">
                      Follow-up: {formatDate(inq.follow_up_date)}
                    </p>
                  )}
                  {inq.notes && (
                    <p className="text-xs text-slate-500 italic">{inq.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {inq.status !== 'enrolled' && (
                    <button
                      type="button"
                      onClick={() => handleConvertToStudent(inq)}
                      disabled={convertingId === inq.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold disabled:opacity-50"
                    >
                      {convertingId === inq.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                      Enroll
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditInq(inq)}
                    className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                    aria-label="Edit inquiry"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({ type: 'inquiry', item: inq })
                    }
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    aria-label="Delete inquiry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Notices Tab */}
      {activeTab === 'notices' && (
        <div className="space-y-3">
          {loading ? (
            [1, 2].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))
          ) : notices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Bell className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-900">No notices posted</p>
              <p className="text-sm text-slate-500 mt-1">
                Post important announcements for staff and students.
              </p>
            </div>
          ) : (
            notices.map((n) => (
              <div
                key={n.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900">{n.title}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        n.priority === 'urgent'
                          ? 'bg-rose-100 text-rose-700'
                          : n.priority === 'important'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {n.priority}
                    </span>
                    {!n.is_active && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">{n.content}</p>
                  <p className="text-xs text-slate-400">
                    Posted {formatDate(n.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditNotice(n)}
                    className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({ type: 'notice', item: n })
                    }
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Inquiry Modal */}
      <Modal
        open={inqModalOpen}
        onClose={() => setInqModalOpen(false)}
        title={editingInq ? 'Edit Inquiry' : 'New Admission Inquiry'}
      >
        <form onSubmit={handleSaveInq} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={inqForm.full_name}
                onChange={(e) =>
                  setInqForm({ ...inqForm, full_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone *
              </label>
              <input
                type="tel"
                required
                value={inqForm.phone}
                onChange={(e) =>
                  setInqForm({ ...inqForm, phone: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Interested Course
              </label>
              <select
                value={inqForm.interested_course_id}
                onChange={(e) =>
                  setInqForm({
                    ...inqForm,
                    interested_course_id: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Follow-up Date
              </label>
              <input
                type="date"
                value={inqForm.follow_up_date}
                onChange={(e) =>
                  setInqForm({ ...inqForm, follow_up_date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Source
              </label>
              <select
                value={inqForm.source}
                onChange={(e) =>
                  setInqForm({ ...inqForm, source: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="walk_in">Walk-in</option>
                <option value="phone">Phone Call</option>
                <option value="website">Website</option>
                <option value="referral">Referral</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={inqForm.status}
                onChange={(e) =>
                  setInqForm({ ...inqForm, status: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="enrolled">Enrolled</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={inqForm.notes}
              onChange={(e) =>
                setInqForm({ ...inqForm, notes: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setInqModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingInq}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {savingInq && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingInq ? 'Save Changes' : 'Add Inquiry'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Notice Modal */}
      <Modal
        open={noticeModalOpen}
        onClose={() => setNoticeModalOpen(false)}
        title={editingNotice ? 'Edit Notice' : 'Post Announcement'}
      >
        <form onSubmit={handleSaveNotice} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={noticeForm.title}
              onChange={(e) =>
                setNoticeForm({ ...noticeForm, title: e.target.value })
              }
              placeholder="e.g. Holiday Notice"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Message *
            </label>
            <textarea
              rows={3}
              required
              value={noticeForm.content}
              onChange={(e) =>
                setNoticeForm({ ...noticeForm, content: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Priority
              </label>
              <select
                value={noticeForm.priority}
                onChange={(e) =>
                  setNoticeForm({ ...noticeForm, priority: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <label className="flex items-center gap-2 pt-5 cursor-pointer text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={noticeForm.is_active}
                onChange={(e) =>
                  setNoticeForm({ ...noticeForm, is_active: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
              Show on Dashboard
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setNoticeModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNotice}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {savingNotice && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingNotice ? 'Save Notice' : 'Publish Notice'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete ${deleteTarget?.type === 'inquiry' ? 'Inquiry' : 'Notice'}`}
        message="Are you sure you want to delete this item?"
      />
    </div>
  );
}
