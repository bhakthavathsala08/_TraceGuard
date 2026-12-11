import React, { useEffect, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Mic,
  MicOff,
  ShieldCheck,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import type { PermissionStatusState } from '../../hooks/useMicrophone';

interface CameraPreviewProps {
  permission: PermissionStatusState;
  cameraActive: boolean;
  micMuted: boolean;
  error: string;
  isRecordingVideo: boolean;
  videoSeconds: number;
  videoUrl: string | null;
  attachStreamToElement: (el: HTMLVideoElement | null) => void;
  onStartCamera: () => Promise<boolean>;
  onStopCamera: () => void;
  onToggleMic: () => void;
  onStartVideoRecording: () => boolean;
  onStopVideoRecording: () => void;
  onClearVideoRecording: () => void;
  onUploadVideoRecording?: () => Promise<void>;
  uploadingVideo?: boolean;
  videoSavedBanner?: string;
}

export function CameraPreview({
  permission,
  cameraActive,
  micMuted,
  error,
  isRecordingVideo,
  videoSeconds,
  videoUrl,
  attachStreamToElement,
  onStartCamera,
  onStopCamera,
  onToggleMic,
  onStartVideoRecording,
  onStopVideoRecording,
  onClearVideoRecording,
  onUploadVideoRecording,
  uploadingVideo = false,
  videoSavedBanner = '',
}: CameraPreviewProps) {
  const [explicitConsent, setExplicitConsent] = useState(false);

  const permBadge = {
    idle: 'Camera: Standby',
    requesting: 'Requesting Camera...',
    granted: 'Camera: Permitted',
    denied: 'Camera: Declined (Voice/Text Active)',
    unavailable: 'Camera Unavailable',
  }[permission];

  useEffect(() => {
    return () => {
      attachStreamToElement(null);
    };
  }, [attachStreamToElement]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1628] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-teal-600" />
          <span className="text-xs font-bold text-navy-900 dark:text-white">Optional Video Viva Preview</span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            cameraActive
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : permission === 'denied'
                ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {permBadge}
        </span>
      </div>

      {/* Video Viewport */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
        {cameraActive ? (
          <video
            ref={attachStreamToElement}
            autoPlay
            muted
            playsInline
            className="h-full w-full object-cover scale-x-[-1]"
          />
        ) : (
          <div className="p-6 text-center space-y-2">
            <CameraOff className="h-8 w-8 text-slate-500 mx-auto" />
            <p className="text-xs font-semibold text-slate-300">Camera Preview Off</p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Camera is strictly optional. You can complete your viva with voice or text even without camera access.
            </p>
          </div>
        )}

        {isRecordingVideo && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white shadow">
            <span className="h-2 w-2 rounded-full bg-white animate-ping" />
            REC VIDEO • 00:{String(videoSeconds).padStart(2, '0')}
          </div>
        )}

        {cameraActive && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2 py-1 text-[11px] text-white">
            {micMuted ? <MicOff className="h-3 w-3 text-orange-400" /> : <Mic className="h-3 w-3 text-emerald-400" />}
            {micMuted ? 'Mic Muted' : 'Mic Live'}
          </div>
        )}
      </div>

      {/* Privacy & Ethical Assessment Guarantee */}
      <div className="rounded-xl border border-teal-200/80 dark:border-teal-900 bg-teal-50/50 dark:bg-teal-950/20 p-3 text-[11px] text-teal-900 dark:text-teal-200 space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
          Student Privacy & Zero-Surveillance Guarantee
        </div>
        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
          Audio/video is requested only for optional TA office-hour review. TraceGuard performs{' '}
          <strong>no facial recognition</strong>, no emotion/eye-tracking inference, and never penalizes students for
          looking away, lighting, or camera refusal. Recordings remain private and deletable anytime.
        </p>
        <label className="flex items-center gap-2 pt-1 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={explicitConsent}
            onChange={(e) => setExplicitConsent(e.target.checked)}
            className="rounded border-slate-300 text-teal-600"
          />
          <span>I understand and explicitly choose to enable my camera.</span>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 px-3 py-2 text-[11px] text-orange-800 dark:text-orange-300">
          {error}
        </div>
      )}

      {/* Camera Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {!cameraActive ? (
          <button
            type="button"
            disabled={!explicitConsent}
            onClick={() => onStartCamera()}
            className="tg-btn-primary py-2 px-3.5 text-xs"
          >
            <Camera className="h-3.5 w-3.5" />
            Start Camera
          </button>
        ) : (
          <>
            <button type="button" onClick={onStopCamera} className="tg-btn-secondary py-2 px-3 text-xs">
              <CameraOff className="h-3.5 w-3.5 text-orange-600" />
              Stop Camera
            </button>
            <button type="button" onClick={onToggleMic} className="tg-btn-secondary py-2 px-3 text-xs">
              {micMuted ? <MicOff className="h-3.5 w-3.5 text-orange-600" /> : <Mic className="h-3.5 w-3.5 text-teal-600" />}
              {micMuted ? 'Enable Mic' : 'Mute Mic'}
            </button>
            {!isRecordingVideo ? (
              <button type="button" onClick={onStartVideoRecording} className="tg-btn-primary py-2 px-3 text-xs">
                <Video className="h-3.5 w-3.5" />
                Record Video Clip
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopVideoRecording}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold px-3 py-2 text-xs"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Video
              </button>
            )}
          </>
        )}
      </div>

      {/* Recorded Video Playback & Save/Delete */}
      {videoUrl && (
        <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-900/40">
          <video controls src={videoUrl} className="w-full rounded-lg max-h-44 bg-black" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClearVideoRecording}
              className="tg-btn-secondary py-1.5 px-3 text-xs text-orange-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Clip
            </button>
            {onUploadVideoRecording && (
              <button
                type="button"
                disabled={uploadingVideo}
                onClick={onUploadVideoRecording}
                className="tg-btn-primary py-1.5 px-3 text-xs"
              >
                {uploadingVideo ? 'Saving...' : 'Attach Video to Assessment'}
              </button>
            )}
          </div>
        </div>
      )}

      {videoSavedBanner && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{videoSavedBanner}</span>
        </div>
      )}
    </div>
  );
}
