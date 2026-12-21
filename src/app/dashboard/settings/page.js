'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, ShieldCheck, Save, Loader2, Database, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { clearAllCache } from '@/lib/cache';
import { getFriendlyErrorMessage } from '@/lib/utils';

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('staff');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    async function loadProfile() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        setUserId(user.id);
        setEmail(user.email || '');

        const { data: profile, error } = await supabase
          .from('profiles')
          .select('full_name, phone, role')
          .eq('id', user.id)
          .maybeSingle();

        if (!error && profile) {
          setFullName(profile.full_name || '');
          setPhone(profile.phone || '');
          setRole(profile.role || 'staff');
        }
      } catch (err) {
        toast.error(getFriendlyErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [toast]);

  async function handleSave(e) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Full name is required.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          email,
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        });

      if (error) throw error;
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      clearAllCache();
      toast.success('Signed out successfully.');
      router.push('/login');
      router.refresh();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Account &amp; Settings
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your staff profile and verify Supabase integration.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Staff Profile
            </h2>
            <p className="text-xs text-slate-500">
              Role: <span className="font-semibold uppercase">{role}</span>
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
            <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Profile
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Supabase Connection
            </h2>
            <p className="text-xs text-emerald-600 font-medium flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Connected via .env.local
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          All database operations, authentication sessions, and student photo
          uploads use your configured Supabase project with Row Level Security
          (RLS) enabled.
        </p>
      </div>

      <div className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Session &amp; Sign Out
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sign out of your Fly High Institute staff account on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-50 transition-colors shrink-0"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          {signingOut ? 'Signing out...' : 'Log Out'}
        </button>
      </div>
    </div>
  );
}
