import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useMicrophone } from '../../hooks/useMicrophone';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { Waveform } from '../Waveform/Waveform';

interface AudioRecorderProps {
  questionId: 'q1' | 'q2' | 'q3';
  value: string;
  isLocked: boolean;
  consentToRetainAudio: boolean;
  onConsentChange: (consent: boolean) => void;
  onChangeText: (text: string, mode: 'text' | 'voice') => void;
  onSubmitVoiceAnswer: (payload: {
    transcript: string;
    audioBlob: Blob | null;
    durationSeconds: number;
    mode: 'voice' | 'text';
  }) => Promise<void>;
}

export function AudioRecorder({
  questionId,
  value,
  isLocked,
  consentToRetainAudio,
  onConsentChange,
  onChangeText,
  onSubmitVoiceAnswer,
}: AudioRecorderProps) {
  const mic = useMicrophone();
  const speech = useSpeechRecognition();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedFileBlob, setUploadedFileBlob] = useState<Blob | null>(null);
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState('');

  // Sync live speech recognition transcript into parent value
  useEffect(() => {
    if (speech.transcript) {
      onChangeText(speech.transcript, 'voice');
    }
  }, [speech.transcript, onChangeText]);

  // Reset recorder state when switching questions
  useEffect(() => {
    mic.deleteRecording();
    speech.resetTranscript();
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    setUploadedFileBlob(null);
    setUploadedFileUrl(null);
    setStatusNotice('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  const handleStartVoice = async () => {
    setStatusNotice('');
    const ok = await mic.startRecording();
    if (ok && speech.isSupported) {
      speech.start();
    }
  };

  const handleStopVoice = () => {
    mic.stopRecording();
    if (speech.listening) {
      speech.stop();
    }
  };

  const handlePauseOrResume = () => {
    if (mic.isPaused) {
      mic.resumeRecording();
      if (speech.isSupported) speech.start();
    } else {
      mic.pauseRecording();
      if (speech.listening) speech.stop();
    }
  };

  const handleDelete = () => {
    mic.deleteRecording();
    speech.resetTranscript();
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    setUploadedFileBlob(null);
    setUploadedFileUrl(null);
    onChangeText('', 'text');
    setStatusNotice('Recording deleted.');
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    setUploadedFileBlob(file);
    setUploadedFileUrl(URL.createObjectURL(file));
    setStatusNotice(`Attached audio file "${file.name}". Review or type your transcript below before submitting.`);
    e.target.value = '';
  };

  const activeBlob = mic.audioBlob || uploadedFileBlob;
  const activeAudioUrl = mic.audioUrl || uploadedFileUrl;

  const handleSubmit = async () => {
    const combinedTranscript = [value, speech.interimTranscript].filter(Boolean).join(' ').trim();
    if (!combinedTranscript && !activeBlob) {
      setStatusNotice('Record or type an answer before submitting.');
      return;
    }
    setSubmitting(true);
    setStatusNotice('');
    try {
      await onSubmitVoiceAnswer({
        transcript: combinedTranscript,
        audioBlob: activeBlob,
        durationSeconds: mic.recordingSeconds,
        mode: activeBlob || speech.transcript ? 'voice' : 'text',
      });
      setStatusNotice('Voice transcript & evidence saved for evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  const permBadge = {
    idle: { label: 'Mic Permission: Not Requested', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
    requesting: { label: 'Requesting Mic...', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
    granted: { label: 'Mic Permission: Granted', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    denied: { label: 'Mic Permission: Denied', cls: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300' },
    unavailable: { label: 'Mic Unavailable', cls: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300' },
  }[mic.permission];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1628] p-4 sm:p-5 space-y-4">
      {/* Header & Permission Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              mic.isRecording && !mic.isPaused
                ? 'bg-orange-100 text-orange-600 animate-pulse dark:bg-orange-950/60'
                : 'bg-teal-50 text-teal-600 dark:bg-teal-950/60'
            }`}
          >
            {mic.permission === 'denied' ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </div>
          <div>
            <div className="text-xs font-bold text-navy-900 dark:text-white flex items-center gap-2">
              Voice Viva Microphone
              {mic.isRecording && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                  {mic.isPaused ? 'PAUSED' : 'REC'} • 00:{String(mic.recordingSeconds).padStart(2, '0')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Speak your answer naturally. Audio is only captured when you press Start Recording.
            </p>
          </div>
        </div>

        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${permBadge.cls}`}>
          {permBadge.label}
        </span>
      </div>

      {/* Live Audio Waveform */}
      <Waveform bars={mic.waveformBars} active={mic.isRecording || mic.permission === 'granted'} paused={mic.isPaused} />

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {mic.permission === 'idle' && (
          <button
            type="button"
            disabled={isLocked}
            onClick={() => mic.requestMicrophone()}
            className="tg-btn-secondary py-2 px-3 text-xs"
          >
            <Mic className="h-3.5 w-3.5 text-teal-600" />
            Allow Microphone
          </button>
        )}

        {!mic.isRecording ? (
          <button
            type="button"
            disabled={isLocked}
            onClick={handleStartVoice}
            className="tg-btn-primary py-2 px-3.5 text-xs"
          >
            <Mic className="h-3.5 w-3.5" />
            Start Recording
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleStopVoice}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold px-3.5 py-2 text-xs transition"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Recording
            </button>
            {mic.supportsPauseResume && (
              <button
                type="button"
                onClick={handlePauseOrResume}
                className="tg-btn-secondary py-2 px-3 text-xs"
              >
                {mic.isPaused ? <Play className="h-3.5 w-3.5 text-teal-600" /> : <Pause className="h-3.5 w-3.5" />}
                {mic.isPaused ? 'Resume' : 'Pause'}
              </button>
            )}
          </>
        )}

        <input
          ref={uploadInputRef}
          type="file"
          accept="audio/*"
          onChange={handleAudioUpload}
          className="hidden"
        />
        <button
          type="button"
          disabled={isLocked}
          onClick={() => uploadInputRef.current?.click()}
          className="tg-btn-secondary py-2 px-3 text-xs"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Audio
        </button>

        {activeAudioUrl && !mic.isRecording && (
          <button
            type="button"
            disabled={isLocked}
            onClick={handleDelete}
            className="tg-btn-secondary py-2 px-3 text-xs text-orange-600 hover:bg-orange-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Recording
          </button>
        )}
      </div>

      {/* Replay Audio Player */}
      {activeAudioUrl && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 dark:text-teal-300 shrink-0">
            <Volume2 className="h-4 w-4" />
            Replay Recording
          </div>
          <audio controls src={activeAudioUrl} className="w-full h-8" />
        </div>
      )}

      {/* Speech Recognition & Error Notices */}
      {!speech.isSupported && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          Browser Web Speech API is unavailable in this browser. You can record/upload audio and type or review your transcript below.
        </div>
      )}
      {(mic.error || speech.speechError) && (
        <div className="rounded-xl border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 px-3 py-2 text-[11px] text-orange-800 dark:text-orange-300 flex items-start gap-2">
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>{mic.error || speech.speechError}</span>
        </div>
      )}

      {/* Live & Editable Transcript */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Live Transcript (Editable for accuracy before evaluation)
          </label>
          {speech.listening && (
            <span className="text-[11px] font-semibold text-emerald-600">Transcribing speech...</span>
          )}
        </div>
        <textarea
          rows={3}
          disabled={isLocked}
          value={value}
          onChange={(e) => {
            speech.setTranscript(e.target.value);
            onChangeText(e.target.value, activeBlob ? 'voice' : 'text');
          }}
          placeholder="Speak into your microphone or type/correct your answer here..."
          className="tg-input resize-none text-xs"
        />
        {speech.interimTranscript && (
          <p className="mt-1 text-[11px] italic text-slate-400">Hearing: "{speech.interimTranscript}"</p>
        )}
      </div>

      {/* Consent & Submit Voice Answer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <label className="flex items-center gap-2 text-[11px] text-slate-500 cursor-pointer">
          <input
            type="checkbox"
            checked={consentToRetainAudio}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          <span>I consent to retain audio recording with my assessment (can delete anytime).</span>
        </label>

        <button
          type="button"
          disabled={isLocked || submitting || (!value.trim() && !activeBlob)}
          onClick={handleSubmit}
          className="tg-btn-primary py-2 px-4 text-xs shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? 'Saving Voice Answer...' : 'Submit Voice Answer'}
        </button>
      </div>

      {statusNotice && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}
    </div>
  );
}
