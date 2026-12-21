'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserCog,
  Plus,
  Search,
  Pencil,
  Trash2,
  Phone,
  Mail,
  Loader2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  formatCurrency,
  formatDate,
  getFriendlyErrorMessage,
  getInitials,
  getTodayISO,
  isValidEmail,
  isValidPhone,
} from '@/lib/utils';

const EMPTY_STAFF = {
  employee_code: '',
  full_name: '',
  role: 'instructor',
  department: '',
  phone: '',
  email: '',
  salary: '',
  joining_date: getTodayISO(),
  status: 'active',
  notes: '',
};

function generateEmployeeCode() {
  const rand = Math.floor(100 + Math.random() * 900);
  return `EMP-${rand}`;
}

export default function StaffPage() {
  const toast = useToast();
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(
    async (withSpinner = true) => {
      if (withSpinner) setLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('staff')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        setStaffList(data || []);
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

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((item) => {
      if (roleFilter !== 'all' && item.role !== roleFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.full_name?.toLowerCase().includes(q) ||
        item.employee_code?.toLowerCase().includes(q) ||
        item.department?.toLowerCase().includes(q) ||
        item.phone?.toLowerCase().includes(q)
      );
    });
  }, [staffList, search, roleFilter, statusFilter]);

  function openNew() {
    setEditing(null);
    setForm({
      ...EMPTY_STAFF,
      employee_code: generateEmployeeCode(),
      joining_date: getTodayISO(),
    });
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      employee_code: item.employee_code || '',
      full_name: item.full_name || '',
      role: item.role || 'instructor',
      department: item.department || '',
      phone: item.phone || '',
      email: item.email || '',
      salary: item.salary != null ? String(item.salary) : '',
      joining_date: item.joining_date || getTodayISO(),
      status: item.status || 'active',
      notes: item.notes || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.employee_code.trim()) {
      toast.error('Full name and employee code are required.');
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
    const salaryNum = form.salary === '' ? 0 : Number(form.salary);
    if (Number.isNaN(salaryNum) || salaryNum < 0) {
      toast.error('Salary cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        employee_code: form.employee_code.trim().toUpperCase(),
        full_name: form.full_name.trim(),
        role: form.role,
        department: form.department.trim() || null,
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        salary: salaryNum,
        joining_date: form.joining_date || getTodayISO(),
        status: form.status,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        const { error } = await supabase
          .from('staff')
          .update(payload)
          .eq('id', editing.id);
        if (error) throw error;
        toast.success('Staff member updated.');
      } else {
        const { error } = await supabase.from('staff').insert(payload);
        if (error) throw error;
        toast.success('Staff member added.');
      }

      setModalOpen(false);
      await fetchData(false);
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
        .from('staff')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Staff member removed.');
      setDeleteTarget(null);
      await fetchData(false);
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
            Staff &amp; Faculty
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {staffList.length} team member{staffList.length === 1 ? '' : 's'} registered
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, code, department, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Roles</option>
          <option value="instructor">Instructor</option>
          <option value="admin">Admin</option>
          <option value="counselor">Counselor</option>
          <option value="accountant">Accountant</option>
          <option value="support">Support</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="on_leave">On Leave</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <UserCog className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">No staff members found</p>
          <p className="text-sm text-slate-500 mt-1">
            Add instructors, counselors, and administrative staff to manage your team.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(s.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {s.full_name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {s.employee_code}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                      s.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : s.status === 'on_leave'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {s.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs font-semibold capitalize px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-700">
                    {s.role}
                  </span>
                  {s.department && (
                    <span className="text-xs text-slate-600 truncate">
                      {s.department}
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {s.phone}
                  </p>
                  {s.email && (
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{s.email}</span>
                    </p>
                  )}
                  <p className="text-slate-500">
                    Joined: {formatDate(s.joining_date)}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  {formatCurrency(s.salary)}
                  <span className="text-xs font-normal text-slate-500">/mo</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                    aria-label="Edit staff member"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(s)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    aria-label="Delete staff member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Staff Member' : 'Add Staff Member'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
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
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Emp Code *
              </label>
              <input
                type="text"
                required
                value={form.employee_code}
                onChange={(e) =>
                  setForm({ ...form, employee_code: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="instructor">Instructor</option>
                <option value="admin">Admin</option>
                <option value="counselor">Counselor</option>
                <option value="accountant">Accountant</option>
                <option value="support">Support</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department / Subject
              </label>
              <input
                type="text"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                placeholder="e.g. Web Development"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly Salary (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.salary}
                onChange={(e) => setForm({ ...form, salary: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={form.joining_date}
                onChange={(e) =>
                  setForm({ ...form, joining_date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-sky-500 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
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
              {editing ? 'Save Changes' : 'Add Staff'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Staff Member"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}" (${deleteTarget?.employee_code})?`}
      />
    </div>
  );
}
