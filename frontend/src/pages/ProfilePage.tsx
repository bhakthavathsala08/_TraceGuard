import React, { useState } from 'react';
import { CheckCircle2, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppNavbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [institution, setInstitution] = useState(user?.institution ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      await api.updateProfile(name, institution);
      await refreshUser();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-8 space-y-6">
        <div className="tg-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600">
                <UserIcon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-navy-900 dark:text-white">Account & Privacy Profile</h1>
                <p className="text-xs text-slate-500">
                  {user?.email} • {user?.student_uid} • Role: {user?.role?.toUpperCase()}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="tg-btn-secondary text-xs text-orange-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-orange-200 bg-orange-50 dark:bg-orange-950/40 px-4 py-2.5 text-xs text-orange-700 dark:text-orange-300">
              {error}
            </div>
          )}
          {saved && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Profile updated successfully.
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="tg-input" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Course / Institution
              </label>
              <input
                type="text"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="tg-input"
              />
            </div>

            <button type="submit" disabled={saving} className="tg-btn-primary text-xs">
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        <div className="tg-card p-6 space-y-2 border-l-4 border-l-teal-600">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Recording & Privacy Policy
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            TraceGuard 2.0 only captures audio or camera video when you explicitly grant permission and start recording.
            Recordings are stored privately for your Teaching Assistant review and can be permanently deleted at any time
            from any Assessment Report page. TraceGuard never performs facial recognition or emotion/attention scoring.
          </p>
        </div>
      </main>
    </div>
  );
}
