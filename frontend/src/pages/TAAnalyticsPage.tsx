import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, Download, TrendingUp } from 'lucide-react';
import {
  AssessmentTrendsChart,
  ConceptPerformanceChart,
  ModalityUsagePieChart,
  ScoreDistributionChart,
} from '../components/AnalyticsChart/AnalyticsChart';
import { AppNavbar } from '../components/Navbar';
import { api } from '../lib/api';
import { exportAnalyticsSummaryPDF } from '../lib/pdfExport';
import type { TAAnalyticsData } from '../types';

export function TAAnalyticsPage() {
  const [data, setData] = useState<TAAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getTAAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
        <AppNavbar />
        <div className="p-16 text-center text-sm text-slate-500">Loading cohort analytics...</div>
      </div>
    );
  }

  const maxGapCount = Math.max(1, ...data.common_concept_gaps.map((g) => g.count));
  const distEntries = Object.entries(data.understanding_distribution);
  const totalOutcomeCount = Math.max(1, distEntries.reduce((acc, [, v]) => acc + v, 0));

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
              Cohort Analytics & Diagnostic Reports
            </h1>
            <p className="text-xs text-slate-500">
              Aggregate comprehension trends, concept-wise performance, voice vs. text usage, and viva completion metrics.
            </p>
          </div>
          <button onClick={() => exportAnalyticsSummaryPDF(data)} className="tg-btn-primary text-xs">
            <Download className="h-4 w-4" />
            Download Cohort Analytics PDF
          </button>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="tg-card p-6">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Assessment Completion Rate</span>
              <BarChart3 className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-teal-600">{data.kpis.completion_rate}%</div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-teal-600 rounded-full" style={{ width: `${data.kpis.completion_rate}%` }} />
            </div>
          </div>

          <div className="tg-card p-6">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Average Viva Completion Time</span>
              <Clock className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">{data.kpis.avg_viva_seconds}s</div>
            <p className="mt-2 text-xs text-slate-500">Across 3 timed comprehension checks (135s max budget)</p>
          </div>

          <div className="tg-card p-6">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Average Comprehension Score</span>
              <TrendingUp className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">{data.kpis.avg_score}%</div>
            <p className="mt-2 text-xs text-slate-500">{data.kpis.completed_assessments} evaluated submission(s)</p>
          </div>
        </div>

        {/* Interactive Recharts Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="tg-card p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Student Performance Distribution</h2>
            <ScoreDistributionChart data={data.score_distribution} />
          </div>

          <div className="tg-card p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Voice vs. Text & Camera Modality Usage</h2>
            <ModalityUsagePieChart data={data.modality_usage ?? []} />
          </div>

          <div className="tg-card p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Python Concept-Wise Performance</h2>
            <ConceptPerformanceChart data={data.concept_performance ?? []} />
          </div>

          <div className="tg-card p-6 space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Assessment Trends Over Time</h2>
            <AssessmentTrendsChart data={data.trends} />
          </div>

          {/* Understanding Outcome Breakdown */}
          <div className="tg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Diagnostic Outcome Breakdown</h2>
            <div className="space-y-3 pt-2">
              {distEntries.map(([label, count]) => {
                const pct = Math.round((count / totalOutcomeCount) * 100);
                const barColor =
                  label === 'VERIFIED'
                    ? 'bg-emerald-500'
                    : label === 'CONCEPT GAP IDENTIFIED'
                      ? 'bg-amber-500'
                      : 'bg-orange-500';
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-navy-900 dark:text-slate-200">{label}</span>
                      <span className="font-mono text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Common Programming Concept Gaps */}
          <div className="tg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Common Programming Concept Gaps</h2>
            {data.common_concept_gaps.length === 0 ? (
              <p className="text-xs text-slate-500">No conceptual gaps recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {data.common_concept_gaps.map((gap) => (
                  <div key={gap.concept} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-navy-900 dark:text-slate-200">{gap.concept}</span>
                      <span className="font-mono font-bold text-orange-600">{gap.count}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-orange-500"
                        style={{ width: `${(gap.count / maxGapCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
