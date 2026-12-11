import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const TEAL_COLORS = ['#0D9488', '#14B8A6', '#F59E0B', '#EA580C', '#0B1F3A'];

export function ScoreDistributionChart({ data }: { data: Array<{ range: string; count: number }> }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="range" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Bar dataKey="count" name="Students" fill="#0D9488" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ConceptPerformanceChart({
  data,
}: {
  data: Array<{ concept: string; avg_score: number; submissions?: number; attempts?: number }>;
}) {
  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">Complete at least one viva to view concept-wise performance.</p>;
  }
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 16, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey="concept" width={135} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Bar dataKey="avg_score" name="Avg Score (%)" fill="#10B981" radius={[0, 8, 8, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ModalityUsagePieChart({ data }: { data: Array<{ mode: string; count: number }> }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="count" nameKey="mode" cx="50%" cy="50%" outerRadius={78} label>
            {data.map((entry, idx) => (
              <Cell key={entry.mode} fill={TEAL_COLORS[idx % TEAL_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AssessmentTrendsChart({
  data,
}: {
  data: Array<{ date: string; verified: number; flagged: number; total: number }>;
}) {
  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">No trend data available yet.</p>;
  }
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Area type="monotone" dataKey="verified" name="Verified" stackId="1" stroke="#10B981" fill="#10B981" fillOpacity={0.35} />
          <Area type="monotone" dataKey="flagged" name="Needs Review" stackId="1" stroke="#EA580C" fill="#EA580C" fillOpacity={0.35} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StudentProgressLineChart({
  data,
}: {
  data: Array<{ name: string; score: number }>;
}) {
  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">Complete your first viva to visualize progress.</p>;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Area type="monotone" dataKey="score" name="Score (%)" stroke="#0D9488" fill="#0D9488" fillOpacity={0.25} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
