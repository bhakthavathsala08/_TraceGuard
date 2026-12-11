import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Code2, LayoutDashboard, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Sidebar() {
  const { user } = useAuth();
  const location = useLocation();

  const items =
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
    <aside className="hidden xl:flex w-56 shrink-0 flex-col gap-1 border-r border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-[#0B1526]/70 p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-2">TraceGuard 2.0</div>
      {items.map((item) => {
        const Icon = item.icon;
        const active = location.pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              active
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </aside>
  );
}
