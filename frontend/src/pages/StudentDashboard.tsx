import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  FileCode2,
  Mic,
  Play,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import {
  ConceptPerformanceChart,
  StudentProgressLineChart,
} from '../components/AnalyticsChart/AnalyticsChart';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AppNavbar } from '../components/Navbar';
import { UnderstandingBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { AssessmentRecord } from '../types';

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [conceptPerf, setConceptPerf] = useState<Array<{ concept: string; avg_score: number; attempts: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AssessmentRecord | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [assmRes, repRes] = await Promise.all([
        api.listAssessments(),
        user ? api.getStudentReport(user.id).catch(() => null) : Promise.resolve(null),
      ]);
      setAssessments(assmRes.assessments);
      if (repRes?.concept_performance) {
        setConceptPerf(repRes.concept_performance);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const completed = assessments.filter((a) => a.status === 'completed' || a.status === 'reviewed');
  const pending = assessments.filter((a) => a.status === 'pending_viva');
  const verifiedCount = completed.filter((a) => a.understanding_result === 'VERIFIED').length;
  const latestStatus = completed[0]?.understanding_result ?? (pending.length > 0 ? 'PENDING VIVA' : 'READY');

  const progressSeries = [...completed]
    .reverse()
    .map((a) => ({ name: a.title.split(' ')[0].replace('.py', ''), score: Number(a.score ?? 0) }));

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.deleteAssessment(deleteTarget.id);
    setAssessments((prev) => prev.filter((a) => a.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Banner */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="tg-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-gradient-to-r from-white to-[#EFF6FF] dark:from-[#0F1D32] dark:to-[#0B172A]"
        >
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              {user?.institution} • {user?.student_uid}
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-navy-900 dark:text-white">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Submit Python programs, inspect AST mutations, and verify comprehension via voice, video, or text viva.
            </p>
          </div>
          <Link to="/workspace" className="tg-btn-primary px-5 py-3 text-sm shrink-0">
            <Plus className="h-4 w-4" />
            Start New Assessment
          </Link>
        </motion.div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'Total Assessments', value: assessments.length, icon: FileCode2, accent: 'text-navy-900 dark:text-white' },
            { label: 'Completed Vivas', value: completed.length, icon: CheckCircle2, accent: 'text-teal-600' },
            { label: 'Pending Vivas', value: pending.length, icon: Clock, accent: 'text-orange-600' },
            {
              label: 'Understanding Status',
              value: verifiedCount > 0 ? `${verifiedCount}/${completed.length} Verified` : latestStatus,
              icon: Code2,
              accent: 'text-emerald-600',
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="tg-card p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">{stat.label}</div>
                  <div className={`mt-1.5 text-2xl font-extrabold ${stat.accent}`}>{stat.value}</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Performance Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="tg-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-teal-600" />
                Assessment Progress
              </h2>
              <span className="text-xs text-slate-400">Comprehension score (%)</span>
            </div>
            <StudentProgressLineChart data={progressSeries} />
          </div>

          <div className="tg-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900 dark:text-white">Performance by Python Concept</h2>
              <span className="text-xs text-slate-400">AST mutation categories</span>
            </div>
            <ConceptPerformanceChart data={conceptPerf} />
          </div>
        </div>

        {/* Assessment History */}
        <div className="tg-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900 dark:text-white">Recent Assessment History</h2>
              <p className="text-xs text-slate-500">Review your AST mutation checks, voice/video vivas, and feedback.</p>
            </div>
            <Link to="/workspace" className="text-xs font-semibold text-teal-600 hover:underline flex items-center gap-1">
              Open Workspace <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {error && (
            <div className="m-6 rounded-xl bg-orange-50 border border-orange-200 p-4 text-xs text-orange-800">{error}</div>
          )}

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading your assessments...</div>
          ) : assessments.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Code2 className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-navy-900 dark:text-white">No assessments yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Start your first Python comprehension check using one of the 15 built-in samples or your own code.
              </p>
              <button onClick={() => navigate('/workspace')} className="tg-btn-primary mt-2">
                Start New Assessment
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase text-slate-500 border-b border-slate-200/80 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">Submission</th>
                    <th className="px-6 py-3.5 font-semibold">Mutation Tested</th>
                    <th className="px-6 py-3.5 font-semibold">Modality</th>
                    <th className="px-6 py-3.5 font-semibold">Score</th>
                    <th className="px-6 py-3.5 font-semibold">Understanding Status</th>
                    <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {assessments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30 transition">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-navy-900 dark:text-white">{a.title}</div>
                        <div className="text-xs text-slate-500">{new Date(a.created_at).toLocaleDateString()}</div>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {a.selected_mutation?.category ?? 'AST Mutation'}
                        </span>
                        <div className="font-mono text-[11px] text-slate-400 truncate max-w-[200px]">
                          {a.selected_mutation?.mutated_snippet}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {a.voice_viva_status && a.voice_viva_status !== 'not_used' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                              <Mic className="h-3 w-3" /> {a.voice_viva_status}
                            </span>
                          )}
                          {a.camera_viva_status && a.camera_viva_status !== 'not_used' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                              <Video className="h-3 w-3" /> {a.camera_viva_status}
                            </span>
                          )}
                          {(!a.voice_viva_status || a.voice_viva_status === 'not_used') &&
                            (!a.camera_viva_status || a.camera_viva_status === 'not_used') && (
                              <span className="text-slate-400">Text</span>
                            )}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-bold text-navy-900 dark:text-white">
                        {a.score !== null && a.score !== undefined ? `${a.score}%` : '--'}
                      </td>
                      <td className="px-6 py-4">
                        <UnderstandingBadge status={a.status === 'pending_viva' ? 'pending_viva' : a.understanding_result} />
                      </td>
                      <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                        {a.status === 'pending_viva' ? (
                          <Link to={`/viva/${a.id}/voice`} className="tg-btn-primary px-3 py-1.5 text-xs">
                            <Play className="h-3.5 w-3.5" />
                            Start Viva
                          </Link>
                        ) : (
                          <Link to={`/assessment/${a.id}`} className="tg-btn-secondary px-3 py-1.5 text-xs">
                            <Eye className="h-3.5 w-3.5" />
                            View Report
                          </Link>
                        )}
                        <button
                          onClick={() => setDeleteTarget(a)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-orange-50 hover:text-orange-600 transition"
                          title="Delete assessment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assessment?"
        message={`This will permanently delete "${deleteTarget?.title}", its trace history, and any associated media recordings.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
