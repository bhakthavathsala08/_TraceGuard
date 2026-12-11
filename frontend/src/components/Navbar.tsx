import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Code2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../lib/api';
import type { NotificationItem } from '../types';

export function AppNavbar() {
  const { user, logout, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profileInst, setProfileInst] = useState(user?.institution ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfileInst(user.institution);
      api
        .getNotifications()
        .then((res) => setNotifications(res.notifications))
        .catch(() => {});
    }
  }, [user, location.pathname]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkRead = async (id: number) => {
    await api.markNotificationRead(id).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile(profileName, profileInst);
      await refreshUser();
      setProfileOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems =
    user?.role === 'ta'
      ? [
          { to: '/ta/dashboard', label: 'TA Dashboard', icon: LayoutDashboard },
          { to: '/ta/analytics', label: 'Analytics & Reports', icon: BarChart3 },
          { to: '/workspace', label: 'Code Sandbox', icon: Code2 },
          { to: '/profile', label: 'Profile', icon: UserIcon },
        ]
      : [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/workspace', label: 'Code Workspace', icon: Code2 },
          { to: '/profile', label: 'Profile', icon: UserIcon },
        ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0B1526]/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to={user ? (user.role === 'ta' ? '/ta/dashboard' : '/student/dashboard') : '/'} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-navy-900 dark:text-white">TraceGuard 2.0</span>
            <span className="hidden sm:inline-block ml-2 rounded-md bg-teal-50 dark:bg-teal-950/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              {user?.role === 'ta' ? 'Educator' : 'Student'}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Toggle Dark / Light Mode"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="relative rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white dark:ring-[#0B1526]" />
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 tg-card p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Notifications</span>
                  <button onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-3 text-center">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleMarkRead(n.id)}
                        className={`cursor-pointer rounded-xl p-2.5 text-xs border transition ${
                          n.is_read
                            ? 'border-transparent bg-slate-50/50 dark:bg-slate-900/40 opacity-75'
                            : 'border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/30'
                        }`}
                      >
                        <div className="font-semibold text-navy-900 dark:text-slate-100">{n.title}</div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-300">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile button */}
          <button
            onClick={() => setProfileOpen(true)}
            className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-navy-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <UserIcon className="h-3.5 w-3.5 text-teal-600" />
            <span className="max-w-[120px] truncate">{user?.name}</span>
          </button>

          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-orange-50 hover:text-orange-700 dark:hover:bg-orange-950/40 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1526] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-navy-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {item.label}
            </Link>
          ))}
          <button
            onClick={() => {
              setMobileOpen(false);
              setProfileOpen(true);
            }}
            className="w-full text-left rounded-xl px-3 py-2 text-sm font-medium text-navy-900 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Profile Settings
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="w-full text-left rounded-xl px-3 py-2 text-sm font-medium text-orange-600 hover:bg-orange-50"
          >
            Logout
          </button>
        </div>
      )}

      {/* Profile Management Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 backdrop-blur-sm p-4">
          <div className="tg-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-navy-900 dark:text-white">Profile Management</h3>
              <button onClick={() => setProfileOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Academic ID</label>
                <input type="text" value={user?.student_uid ?? ''} disabled className="tg-input opacity-70" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
                <input type="text" value={user?.email ?? ''} disabled className="tg-input opacity-70" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                  className="tg-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Institution / Course</label>
                <input
                  type="text"
                  value={profileInst}
                  onChange={(e) => setProfileInst(e.target.value)}
                  required
                  className="tg-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setProfileOpen(false)} className="tg-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={savingProfile} className="tg-btn-primary">
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
