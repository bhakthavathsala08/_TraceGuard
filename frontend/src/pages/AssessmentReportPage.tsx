import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  Keyboard,
  Loader2,
  Mic,
  Save,
  ShieldCheck,
  Trash2,
  Video,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ExecutionTimeline } from '../components/ExecutionTimeline';
import { MutationDiffViewer } from '../components/MutationDiffViewer';
import { AppNavbar } from '../components/Navbar';
import { UnderstandingBadge, VerdictBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { exportAssessmentReportPDF } from '../lib/pdfExport';
import { mediaService } from '../services/media';
import type { AssessmentRecord, MediaRecordingItem } from '../types';

function AuthorizedMediaPlayer({
  recording,
  onRequestDelete,
}: {
  recording: MediaRecordingItem;
  onRequestDelete: (rec: MediaRecordingItem) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    let localUrl: string | null = null;
    mediaService
      .fetchAuthorizedBlobUrl(recording.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        localUrl = url;
        setBlobUrl(url);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Unable to load media'));

    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [recording.id]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white">
          {recording.media_type === 'video' ? (
            <Video className="h-4 w-4 text-sky-600" />
          ) : (
            <Mic className="h-4 w-4 text-teal-600" />
          )}
          <span className="capitalize">{recording.media_type} Recording</span>
          <span className="font-mono text-[11px] text-slate-400">({recording.question_id.toUpperCase()})</span>
          <span className="font-mono text-[11px] text-slate-500">• {Math.round(recording.duration_seconds)}s</span>
        </div>

        <button
          type="button"
          onClick={() => onRequestDelete(recording)}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Recording
        </button>
      </div>

      {err ? (
        <p className="text-xs text-orange-600">{err}</p>
      ) : !blobUrl ? (
        <p className="text-xs text-slate-400">Loading private media stream...</p>
      ) : recording.media_type === 'video' ? (
        <video controls src={blobUrl} className="w-full max-h-60 rounded-lg bg-black" />
      ) : (
        <audio controls src={blobUrl} className="w-full h-9" />
      )}

      {recording.transcript && (
        <div className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-slate-200/70 dark:border-slate-800">
          <span className="font-semibold text-slate-400">Saved Transcript: </span>
          {recording.transcript}
        </div>
      )}
    </div>
  );
}

export function AssessmentReportPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [taCategory, setTaCategory] = useState<'VERIFIED' | 'CONCEPT GAP IDENTIFIED' | 'ORAL SPOT-CHECK RECOMMENDED'>('VERIFIED');
  const [taNotes, setTaNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [deleteMediaTarget, setDeleteMediaTarget] = useState<MediaRecordingItem | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getAssessment(Number(id))
      .then((res) => {
        setAssessment(res.assessment);
        if (res.assessment.understanding_result) {
          setTaCategory(res.assessment.understanding_result);
        }
        setTaNotes(res.assessment.ta_notes ?? '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load assessment report'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSaveTAReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessment) return;
    setSavingReview(true);
    setSavedBanner(false);
    try {
      const res = await api.taReviewAssessment(assessment.id, {
        understanding_result: taCategory,
        ta_notes: taNotes,
      });
      setAssessment(res.assessment);
      setSavedBanner(true);
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteMedia = async () => {
    if (!deleteMediaTarget || !assessment) return;
    await mediaService.deleteMedia(deleteMediaTarget.id);
    setAssessment((prev) =>
      prev
        ? {
            ...prev,
            media_recordings: (prev.media_recordings ?? []).filter((r) => r.id !== deleteMediaTarget.id),
          }
        : prev
    );
    setDeleteMediaTarget(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
        <AppNavbar />
        <div className="p-16 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          Loading evidence-based assessment report...
        </div>
      </div>
    );
  }

  if (error || !assessment) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
        <AppNavbar />
        <div className="mx-auto max-w-xl mt-12 tg-card p-8 text-center">
          <p className="text-sm font-semibold text-orange-600">{error || 'Report not found.'}</p>
        </div>
      </div>
    );
  }

  const backLink = user?.role === 'ta' ? '/ta/dashboard' : '/student/dashboard';
  const evalMap = new Map((assessment.evaluation?.question_evaluations ?? []).map((e) => [e.id, e]));
  const recordings = assessment.media_recordings ?? [];

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to={backLink} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-600">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>

          <button onClick={() => exportAssessmentReportPDF(assessment)} className="tg-btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Download PDF Report
          </button>
        </div>

        {/* Summary Header */}
        <div className="tg-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">{assessment.title}</h1>
              <UnderstandingBadge status={assessment.understanding_result ?? assessment.status} />
            </div>
            <p className="text-xs text-slate-500">
              Student: <strong>{assessment.student_name}</strong> ({assessment.student_uid}) • Duration:{' '}
              {assessment.viva_duration_seconds}s • Voice:{' '}
              <strong className="capitalize">{(assessment.voice_viva_status || 'not_used').replace('_', ' ')}</strong> • Camera:{' '}
              <strong className="capitalize">{(assessment.camera_viva_status || 'not_used').replace('_', ' ')}</strong>
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-500">Comprehension Score</div>
            <div className="text-3xl font-extrabold text-teal-600">
              {assessment.score !== null && assessment.score !== undefined ? `${assessment.score}%` : '--'}
            </div>
          </div>
        </div>

        {/* Diagnostic Disclaimer */}
        <div className="rounded-xl border border-teal-200/80 dark:border-teal-900 bg-teal-50/50 dark:bg-teal-950/30 px-4 py-3 text-xs text-teal-900 dark:text-teal-200 flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
          <span>
            <strong>Diagnostic Assessment Notice:</strong> TraceGuard 2.0 provides objective AST & execution-trace evidence
            to support human educators. It never labels students as cheaters and keeps final review in TA control.
          </span>
        </div>

        {/* Viva Questions, Voice Transcripts, and Deterministic Evaluation */}
        <div className="tg-card p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-600" />
              Viva Questions, Voice Transcripts & Evidence Evaluation
            </h2>
            {assessment.evaluation?.concept_gaps && assessment.evaluation.concept_gaps.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {assessment.evaluation.concept_gaps.map((gap) => (
                  <span
                    key={gap}
                    className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 dark:text-orange-300"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {gap}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4">
            {(assessment.viva_questions ?? []).map((q, idx) => {
              const ev = evalMap.get(q.id);
              const ans = assessment.student_answers?.[q.id] || '(No response submitted)';
              const mode = assessment.answer_modes?.[q.id] ?? ev?.mode ?? 'text';
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900 dark:text-white">
                      Q{idx + 1}: {q.title} — {q.prompt}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {mode === 'voice' ? <Mic className="h-3 w-3 text-teal-600" /> : <Keyboard className="h-3 w-3" />}
                        {mode === 'voice' ? 'Voice Transcript' : 'Text Answer'}
                      </span>
                      {ev && (
                        <>
                          <VerdictBadge verdict={ev.verdict} />
                          <span className="font-mono text-xs font-bold text-navy-900 dark:text-slate-200">{ev.score}%</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-xs">
                    <span className="font-semibold text-slate-400 block mb-0.5">
                      {mode === 'voice' ? 'Reviewed Speech Transcript:' : 'Student Response:'}
                    </span>
                    <span className="text-navy-900 dark:text-slate-100">{ans}</span>
                  </div>
                  {ev && <p className="text-xs text-slate-600 dark:text-slate-300">{ev.feedback}</p>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Private Retained Recordings (Authorized Owner & TA Only) */}
        {recordings.length > 0 && (
          <div className="tg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-navy-900 dark:text-white">
                Retained Audio / Video Viva Recordings ({recordings.length})
              </h2>
              <span className="text-xs text-slate-500">
                Access restricted to student owner and assigned Teaching Assistants.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recordings.map((rec) => (
                <AuthorizedMediaPlayer key={rec.id} recording={rec} onRequestDelete={setDeleteMediaTarget} />
              ))}
            </div>
          </div>
        )}

        {/* Mutation Diff & Execution Trace Evidence */}
        {assessment.selected_mutation && (
          <div className="tg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Controlled AST Mutation Evidence</h2>
            <MutationDiffViewer mutation={assessment.selected_mutation} />
          </div>
        )}

        {assessment.original_trace && assessment.mutated_trace && (
          <div className="tg-card p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Verified Execution Trace Comparison</h2>
            <ExecutionTimeline originalTrace={assessment.original_trace} mutatedTrace={assessment.mutated_trace} />
          </div>
        )}

        {/* Submitted Code & AST Summary */}
        <div className="tg-card p-6 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <Code2 className="h-4 w-4 text-teal-600" />
              Submitted Python Source
            </h2>
            <div className="text-xs text-slate-500">
              {assessment.ast_summary?.function_count ?? 0} function(s) • {assessment.ast_summary?.class_count ?? 0}{' '}
              class(es) • {assessment.ast_summary?.loop_count ?? 0} loop(s) •{' '}
              {assessment.ast_summary?.conditional_count ?? 0} conditional(s)
            </div>
          </div>
          <pre className="rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto">{assessment.code}</pre>
        </div>

        {/* Human TA Review Controls */}
        {user?.role === 'ta' && (
          <form onSubmit={handleSaveTAReview} className="tg-card p-6 space-y-4 border-l-4 border-l-teal-600">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-navy-900 dark:text-white">Teaching Assistant Review & Decision</h2>
                <p className="text-xs text-slate-500">
                  Confirm or adjust the diagnostic classification and record office-hour follow-up notes.
                </p>
              </div>
              {savedBanner && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" /> Review Saved
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['VERIFIED', 'CONCEPT GAP IDENTIFIED', 'ORAL SPOT-CHECK RECOMMENDED'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTaCategory(cat)}
                  className={`rounded-xl border p-3 text-left text-xs font-bold transition ${
                    taCategory === cat
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 ring-2 ring-teal-500/20'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">TA Notes / Concept Feedback</label>
              <textarea
                rows={3}
                value={taNotes}
                onChange={(e) => setTaNotes(e.target.value)}
                placeholder="Document specific conceptual guidance or live office-hour check results..."
                className="tg-input resize-none"
              />
            </div>

            <button type="submit" disabled={savingReview} className="tg-btn-primary text-xs">
              <Save className="h-3.5 w-3.5" />
              {savingReview ? 'Saving Review...' : 'Save TA Review'}
            </button>
          </form>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(deleteMediaTarget)}
        title="Delete Recording?"
        message="This will permanently delete this audio/video recording from TraceGuard storage while keeping your text/transcript evaluation intact."
        confirmLabel="Delete Recording"
        onConfirm={handleDeleteMedia}
        onCancel={() => setDeleteMediaTarget(null)}
      />
    </div>
  );
}
