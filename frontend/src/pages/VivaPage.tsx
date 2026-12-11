import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { AudioRecorder } from '../components/AudioRecorder/AudioRecorder';
import { CameraPreview } from '../components/CameraPreview/CameraPreview';
import { AppNavbar } from '../components/Navbar';
import { VivaQuestionCard } from '../components/VivaQuestion/VivaQuestion';
import { useCamera } from '../hooks/useCamera';
import { useTimer } from '../hooks/useTimer';
import { api } from '../lib/api';
import { mediaService } from '../services/media';
import type { AssessmentRecord } from '../types';

type VivaMode = 'text' | 'voice' | 'video';

export function VivaPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const initialMode: VivaMode = location.pathname.endsWith('/video')
    ? 'video'
    : location.pathname.endsWith('/voice')
      ? 'voice'
      : 'voice';

  const [vivaMode, setVivaMode] = useState<VivaMode>(initialMode);
  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<{ q1: string; q2: string; q3: string }>({ q1: '', q2: '', q3: '' });
  const [answerModes, setAnswerModes] = useState<{ q1: 'text' | 'voice'; q2: 'text' | 'voice'; q3: 'text' | 'voice' }>({
    q1: 'text',
    q2: 'text',
    q3: 'text',
  });
  const [submittedQuestions, setSubmittedQuestions] = useState<Record<string, boolean>>({});
  const [submittingFinal, setSubmittingFinal] = useState(false);

  const [consentAudioRetention, setConsentAudioRetention] = useState(true);
  const [voiceUsedStatus, setVoiceUsedStatus] = useState<'not_used' | 'transcribed' | 'recorded'>('not_used');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoSavedBanner, setVideoSavedBanner] = useState('');

  const camera = useCamera();

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getAssessment(Number(id))
      .then((res) => {
        const rec = res.assessment;
        setAssessment(rec);
        if (rec.status !== 'pending_viva') {
          navigate(`/assessment/${rec.id}`, { replace: true });
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load viva session'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const questions = assessment?.viva_questions ?? [];
  const currentQ = questions[stepIdx];
  const { timeLeft, elapsed, resetQuestionTimer } = useTimer(
    currentQ?.duration_seconds ?? 60,
    Boolean(currentQ && !submittingFinal)
  );

  const goToStep = (nextIdx: number) => {
    const nextQ = questions[nextIdx];
    if (!nextQ) return;
    setStepIdx(nextIdx);
    resetQuestionTimer(nextQ.duration_seconds);
  };

  const handleUpdateAnswer = useCallback(
    (qId: 'q1' | 'q2' | 'q3', text: string, mode: 'text' | 'voice') => {
      setAnswers((prev) => ({ ...prev, [qId]: text }));
      setAnswerModes((prev) => ({ ...prev, [qId]: mode }));
      if (mode === 'voice') {
        setVoiceUsedStatus((prev) => (prev === 'recorded' ? 'recorded' : 'transcribed'));
      }
    },
    []
  );

  const handleLockCurrent = async () => {
    if (!currentQ || !assessment) return;
    setSubmittedQuestions((prev) => ({ ...prev, [currentQ.id]: true }));
    await api
      .saveVivaAnswer({
        assessment_id: assessment.id,
        question_id: currentQ.id,
        answer: answers[currentQ.id],
        mode: answerModes[currentQ.id],
      })
      .catch(() => {});
  };

  const handleSubmitVoiceAnswer = async ({
    transcript,
    audioBlob,
    durationSeconds,
    mode,
  }: {
    transcript: string;
    audioBlob: Blob | null;
    durationSeconds: number;
    mode: 'voice' | 'text';
  }) => {
    if (!currentQ || !assessment) return;
    handleUpdateAnswer(currentQ.id, transcript, mode);

    if (audioBlob && consentAudioRetention) {
      await mediaService.uploadAudio({
        blob: audioBlob,
        assessmentId: assessment.id,
        questionId: currentQ.id,
        durationSeconds,
        transcript,
        consentGranted: consentAudioRetention,
      });
      setVoiceUsedStatus('recorded');
    } else if (mode === 'voice') {
      setVoiceUsedStatus((prev) => (prev === 'recorded' ? 'recorded' : 'transcribed'));
    }

    await api.saveVivaAnswer({
      assessment_id: assessment.id,
      question_id: currentQ.id,
      answer: transcript,
      mode,
    });
    setSubmittedQuestions((prev) => ({ ...prev, [currentQ.id]: true }));
  };

  const handleUploadVideoClip = async () => {
    if (!camera.videoBlob || !assessment || !currentQ) return;
    setUploadingVideo(true);
    setVideoSavedBanner('');
    try {
      await mediaService.uploadVideo({
        blob: camera.videoBlob,
        assessmentId: assessment.id,
        questionId: currentQ.id,
        durationSeconds: camera.videoSeconds,
        transcript: answers[currentQ.id],
        consentGranted: true,
      });
      setVideoSavedBanner('Video clip securely attached to your private assessment record.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload video clip');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleFinishViva = async () => {
    if (!assessment) return;
    setSubmittingFinal(true);
    setError('');
    try {
      const camStatus = videoSavedBanner
        ? 'recorded'
        : camera.cameraActive
          ? 'enabled'
          : camera.permission === 'denied'
            ? 'denied'
            : 'not_used';

      await api.submitViva(assessment.id, {
        q1: answers.q1,
        q2: answers.q2,
        q3: answers.q3,
        duration_seconds: elapsed,
        answer_modes: answerModes,
        voice_viva_status: voiceUsedStatus,
        camera_viva_status: camStatus,
        camera_consent: camera.cameraActive || camera.permission === 'granted',
        recording_retention_consent: consentAudioRetention,
      });
      camera.stopCamera();
      navigate(`/assessment/${assessment.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit viva answers');
      setSubmittingFinal(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
        <AppNavbar />
        <div className="p-16 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          Preparing personalized viva session...
        </div>
      </div>
    );
  }

  if (error || !assessment || !currentQ) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
        <AppNavbar />
        <div className="mx-auto max-w-xl mt-12 tg-card p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-orange-600">
            {error || 'No viva questions available for this submission.'}
          </p>
          <button onClick={() => navigate('/workspace')} className="tg-btn-primary">
            Return to Workspace
          </button>
        </div>
      </div>
    );
  }

  const currentVal = answers[currentQ.id];
  const isLocked = Boolean(submittedQuestions[currentQ.id]);

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Progress, Mode Switcher & Timer Header */}
        <div className="tg-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600">
              <ShieldCheck className="h-4 w-4" />
              TraceGuard 2.0 Viva • {assessment.title}
            </div>
            <div className="mt-2 flex items-center gap-2">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`h-2 w-16 rounded-full transition ${
                    idx < stepIdx
                      ? 'bg-teal-600'
                      : idx === stepIdx
                        ? 'bg-teal-500'
                        : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              ))}
              <span className="ml-2 text-xs font-semibold text-slate-500">
                Question {stepIdx + 1} of {questions.length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Modality Selector */}
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
              {[
                { id: 'text' as const, label: 'Text', icon: Keyboard },
                { id: 'voice' as const, label: 'Voice Viva', icon: Mic },
                { id: 'video' as const, label: 'Video Viva', icon: Video },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setVivaMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      vivaMode === m.id
                        ? 'bg-white dark:bg-[#0F1D32] text-teal-700 dark:text-teal-300 shadow-sm'
                        : 'text-slate-500 hover:text-navy-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-sm font-bold ${
                timeLeft <= 10
                  ? 'border-orange-300 bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:border-orange-800 dark:text-orange-300'
                  : 'border-teal-200 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:border-teal-800 dark:text-teal-300'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>00:{String(timeLeft).padStart(2, '0')}</span>
            </div>
          </div>
        </div>

        {/* Main Content Grid (Two-Panel Layout in Video Mode, Focused Panel in Voice/Text) */}
        <div className={vivaMode === 'video' ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'mx-auto max-w-4xl'}>
          {/* LEFT PANEL: Viva Question, Code Evidence & Answer Input */}
          <motion.div
            key={currentQ.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            className={`${vivaMode === 'video' ? 'lg:col-span-7' : ''} tg-card p-6 sm:p-7 space-y-6`}
          >
            <VivaQuestionCard
              question={currentQ}
              stepIdx={stepIdx}
              assessment={assessment}
              selectedOption={answers.q2}
              isLocked={isLocked}
              onSelectOption={(label) => handleUpdateAnswer('q2', label, 'text')}
            />

            {/* Voice Recorder in Voice or Video Mode */}
            {(vivaMode === 'voice' || vivaMode === 'video') && (
              <AudioRecorder
                questionId={currentQ.id}
                value={currentVal}
                isLocked={isLocked}
                consentToRetainAudio={consentAudioRetention}
                onConsentChange={setConsentAudioRetention}
                onChangeText={(txt, mode) => handleUpdateAnswer(currentQ.id, txt, mode)}
                onSubmitVoiceAnswer={handleSubmitVoiceAnswer}
              />
            )}

            {/* Pure Text Box when in Text Mode for Q1 & Q3 */}
            {vivaMode === 'text' && currentQ.type !== 'input_sensitivity_pinpoint' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Your Written Answer</label>
                <textarea
                  rows={currentQ.type === 'why_check' ? 3 : 4}
                  disabled={isLocked}
                  value={currentVal}
                  onChange={(e) => handleUpdateAnswer(currentQ.id, e.target.value, 'text')}
                  placeholder={
                    currentQ.type === 'failure_mode_prediction'
                      ? 'Describe the output, return value, exception, or loop behavior for the mutated code...'
                      : 'Write one concise sentence explaining why the AST change alters program behavior...'
                  }
                  className="tg-input resize-none"
                />
              </div>
            )}

            {/* Navigation & Submission Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">
                {isLocked ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Answer saved for evidence evaluation
                  </span>
                ) : (
                  <span>Submit your answer or proceed to the next question.</span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {!isLocked && (
                  <button
                    type="button"
                    onClick={handleLockCurrent}
                    disabled={!currentVal.trim()}
                    className="tg-btn-secondary text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Submit Answer
                  </button>
                )}

                {stepIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isLocked && currentVal.trim()) handleLockCurrent();
                      goToStep(stepIdx + 1);
                    }}
                    className="tg-btn-primary text-xs"
                  >
                    Next Question
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingFinal}
                    onClick={handleFinishViva}
                    className="tg-btn-primary text-xs"
                  >
                    {submittingFinal ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Complete & Evaluate Viva
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          {/* RIGHT PANEL: Optional Camera Preview (in Video Viva Mode) */}
          {vivaMode === 'video' && (
            <div className="lg:col-span-5 space-y-4">
              <CameraPreview
                permission={camera.permission}
                cameraActive={camera.cameraActive}
                micMuted={camera.micMuted}
                error={camera.error}
                isRecordingVideo={camera.isRecordingVideo}
                videoSeconds={camera.videoSeconds}
                videoUrl={camera.videoUrl}
                attachStreamToElement={camera.attachStreamToElement}
                onStartCamera={() => camera.startCamera(true)}
                onStopCamera={camera.stopCamera}
                onToggleMic={camera.toggleMicTrack}
                onStartVideoRecording={camera.startVideoRecording}
                onStopVideoRecording={camera.stopVideoRecording}
                onClearVideoRecording={camera.clearVideoRecording}
                onUploadVideoRecording={handleUploadVideoClip}
                uploadingVideo={uploadingVideo}
                videoSavedBanner={videoSavedBanner}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
