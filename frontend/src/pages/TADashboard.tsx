import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  Mic,
  Search,
  Users,
  Video,
} from 'lucide-react';
import { AppNavbar } from '../components/Navbar';
import { UnderstandingBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import type { AssessmentRecord, TAAnalyticsData } from '../types';

export function TADashboard() {
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [analytics, setAnalytics] = useState<TAAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterResult, setFilterResult] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'score_asc' | 'score_desc'>('newest');

  useEffect(() => {
    Promise.all([api.listAssessments(), api.getTAAnalytics()])
      .then(([aRes, anRes]) => {
        setAssessments(aRes.assessments);
        setAnalytics(anRes);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = [...assessments];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) =>
          (a.student_name ?? '').toLowerCase().includes(q) ||
          (a.student_uid ?? '').toLowerCase().includes(q) ||
          a.title.toLowerCase().includes(q)
      );
    }
    if (filterResult !== 'ALL') {
      if (filterResult === 'PENDING') {
        list = list.filter((a) => a.status === 'pending_viva');
      } else {
        list = list.filter((a) => a.understanding_result === filterResult);
      }
    }
    if (sortBy === 'score_asc') {
      list.sort((a, b) => (a.score ?? -1) - (b.score ?? -1));
    } else if (sortBy === 'score_desc') {
      list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    } else {
      list.sort((a, b) => b.id - a.id);
    }
    return list;
  }, [assessments, search, filterResult, sortBy]);

  const kpis = analytics?.kpis;

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">Teaching Assistant Dashboard</h1>
            <p className="text-xs text-slate-500">
              Evidence-based comprehension diagnostics, voice transcripts, and optional video reviews across submissions.
            </p>
          </div>
          <Link to="/ta/analytics" className="tg-btn-primary text-xs">
            <BarChart3 className="h-4 w-4" />
            View Cohort Analytics & PDF Export
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'Total Students', value: kpis?.total_students ?? 0, icon: Users, color: 'text-navy-900 dark:text-white' },
            { label: 'Completed Assessments', value: kpis?.completed_assessments ?? 0, icon: CheckCircle2, color: 'text-teal-600' },
            { label: 'Pending Assessments', value: kpis?.pending_assessments ?? 0, icon: Clock, color: 'text-slate-600 dark:text-slate-300' },
            { label: 'Students Requiring Review', value: kpis?.requiring_review ?? 0, icon: AlertTriangle, color: 'text-orange-600' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="tg-card p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                  <div className={`mt-1.5 text-2xl font-extrabold ${card.color}`}>{card.value}</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Search, Filter & Student Assessment Table */}
        <div className="tg-card overflow-hidden">
          <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name, ID, or file..."
                className="tg-input pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={filterResult}
                onChange={(e) => setFilterResult(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1628] px-3 py-2 text-xs font-semibold text-navy-900 dark:text-slate-100"
              >
                <option value="ALL">All Results</option>
                <option value="VERIFIED">Verified</option>
                <option value="CONCEPT GAP IDENTIFIED">Concept Gap Identified</option>
                <option value="ORAL SPOT-CHECK RECOMMENDED">Oral Spot-Check Recommended</option>
                <option value="PENDING">Pending Viva</option>
              </select>

              <button
                type="button"
                onClick={() =>
                  setSortBy((s) => (s === 'newest' ? 'score_asc' : s === 'score_asc' ? 'score_desc' : 'newest'))
                }
                className="tg-btn-secondary py-2 px-3 text-xs"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'score_asc' ? 'Lowest Score' : 'Highest Score'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading student submissions...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No matching student submissions found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase text-slate-500 border-b border-slate-200/80 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Student Name</th>
                    <th className="px-5 py-3.5 font-semibold">Student ID</th>
                    <th className="px-5 py-3.5 font-semibold">Submission</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                    <th className="px-5 py-3.5 font-semibold">Voice Viva</th>
                    <th className="px-5 py-3.5 font-semibold">Camera Viva</th>
                    <th className="px-5 py-3.5 font-semibold">Understanding Result</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filtered.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30 transition">
                      <td className="px-5 py-4 font-semibold text-navy-900 dark:text-white">{a.student_name}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500">{a.student_uid}</td>
                      <td className="px-5 py-4 text-xs">
                        <div className="font-medium text-navy-900 dark:text-slate-200">{a.title}</div>
                        <div className="text-slate-400">
                          {a.status.replace('_', ' ')} • {a.score !== null && a.score !== undefined ? `${a.score}%` : '--'}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">{new Date(a.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-4 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 capitalize">
                          <Mic className="h-3 w-3 text-teal-600" />
                          {(a.voice_viva_status || 'not_used').replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 capitalize">
                          <Video className="h-3 w-3 text-sky-600" />
                          {(a.camera_viva_status || 'not_used').replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <UnderstandingBadge status={a.status === 'pending_viva' ? 'pending_viva' : a.understanding_result} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link to={`/assessment/${a.id}`} className="tg-btn-secondary px-3 py-1.5 text-xs">
                          <Eye className="h-3.5 w-3.5" />
                          Inspect Report
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
