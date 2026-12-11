import { apiRequest, getStoredToken } from './api';
import type { MediaRecordingItem } from '../types';

export const mediaService = {
  uploadAudio: async (params: {
    blob: Blob;
    filename?: string;
    assessmentId: number;
    questionId: string;
    durationSeconds: number;
    transcript: string;
    consentGranted: boolean;
  }) => {
    const form = new FormData();
    form.append('file', params.blob, params.filename || `viva_${params.questionId}.webm`);
    form.append('assessment_id', String(params.assessmentId));
    form.append('question_id', params.questionId);
    form.append('duration_seconds', String(params.durationSeconds));
    form.append('transcript', params.transcript);
    form.append('consent_granted', String(params.consentGranted));
    return apiRequest<{ recording: MediaRecordingItem }>('/api/media/audio', {
      method: 'POST',
      body: form,
    });
  },

  uploadVideo: async (params: {
    blob: Blob;
    filename?: string;
    assessmentId: number;
    questionId: string;
    durationSeconds: number;
    transcript: string;
    consentGranted: boolean;
  }) => {
    const form = new FormData();
    form.append('file', params.blob, params.filename || `video_viva_${params.questionId}.webm`);
    form.append('assessment_id', String(params.assessmentId));
    form.append('question_id', params.questionId);
    form.append('duration_seconds', String(params.durationSeconds));
    form.append('transcript', params.transcript);
    form.append('consent_granted', String(params.consentGranted));
    return apiRequest<{ recording: MediaRecordingItem }>('/api/media/video', {
      method: 'POST',
      body: form,
    });
  },

  deleteMedia: (mediaId: string) =>
    apiRequest<{ ok: boolean; deleted_id: string }>(`/api/media/${mediaId}`, {
      method: 'DELETE',
    }),

  fetchAuthorizedBlobUrl: async (mediaId: string): Promise<string> => {
    const token = getStoredToken();
    const res = await fetch(`/api/media/${mediaId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error('Unable to load private recording');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
};
