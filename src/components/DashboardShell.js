'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  AlertCircle,
  Megaphone,
  UserCog,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Loader2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { getInitials } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/students', label: 'Students', icon: Users },
  { href: '/dashboard/courses', label: 'Courses & Batches', icon: BookOpen },
  { href: '/dashboard/attendance', label: 'Attendance', icon: CalendarCheck2 },
  { href: '/dashboard/fees', label: 'Fees & Receipts', icon: CreditCard },
  { href: '/dashboard/pending-fees', label: 'Pending Fees', icon: AlertCircle },
  { href: '/dashboard/inquiries', label: 'Inquiries & Notices', icon: Megaphone },
  { href: '/dashboard/staff', label: 'Staff & Faculty', icon: UserCog },
  { href: '/dashboard/reports', label: 'Reports & Export', icon: BarChart3 },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_TABS = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/dashboard/students', label: 'Students', icon: Users },
  { href: '/dashboard/attendance', label: 'Attend', icon: CalendarCheck2 },
  { href: '/dashboard/fees', label: 'Fees', icon: CreditCard },
  { href: '/dashboard/courses', label: 'Courses', icon: BookOpen },
];

export function DashboardShell({ user, profile, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !pathname?.startsWith('/dashboard')) {
      return;
    }
    localStorage.setItem('fhi_last_route', pathname);
    document.cookie = `fhi_last_route=${encodeURIComponent(
      pathname
    )}; path=/; max-age=2592000; SameSite=Lax`;
  }, [pathname]);

  const displayName =
    profile?.full_name || user?.email?.split('@')[0] || 'Staff Member';
  const roleLabel = profile?.role ? profile.role.toUpperCase() : 'STAFF';

  function isActive(href) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success('Signed out successfully.');
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Failed to sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30 no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm truncate">
              Fly High Institute
            </p>
            <p className="text-[11px] font-medium text-sky-600">
              Admin &amp; Staff Portal
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-50 text-sky-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${
                    active ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 mb-2">
            <div className="h-9 w-9 rounded-full bg-sky-100 text-sky-700 font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {displayName}
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-slate-500">
                {roleLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 min-h-14 pt-[env(safe-area-inset-top)] bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-bold text-slate-900 text-sm truncate">
              Fly High Institute
            </span>
          </div>
        </div>

        <Link
          href="/dashboard/settings"
          className="h-8 w-8 rounded-full bg-sky-100 text-sky-700 font-bold text-xs flex items-center justify-center shrink-0"
          aria-label="Profile settings"
        >
          {getInitials(displayName)}
        </Link>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div
            className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="font-bold text-slate-900 text-sm">
                  Fly High Institute
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-sky-50 text-sky-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${
                        active ? 'text-sky-600' : 'text-slate-400'
                      }`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-100">
              <div className="px-3 py-2 mb-2">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 w-full lg:pl-64 pb-24 lg:pb-8">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 py-4 sm:py-7 min-w-0">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (Android-friendly touch targets) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around no-print">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1 px-1 rounded-xl transition-colors ${
                active ? 'text-sky-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : ''}`} />
              <span className="text-[10px] font-medium mt-0.5 truncate max-w-full">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
