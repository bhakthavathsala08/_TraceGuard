import { getStoredToken, setStoredToken } from '../services/api';
import { authService } from '../services/auth';
import { codeAnalysisService } from '../services/codeAnalysis';
import { vivaService } from '../services/viva';

export { getStoredToken, setStoredToken };

export const api = {
  login: authService.login,
  register: authService.register,
  logout: authService.logout,
  getMe: authService.getMe,
  updateProfile: authService.updateProfile,
  getNotifications: authService.getNotifications,
  markNotificationRead: authService.markNotificationRead,

  analyzeAST: codeAnalysisService.analyze,
  mutateCode: codeAnalysisService.mutate,
  generateViva: vivaService.create,
  saveVivaAnswer: vivaService.saveAnswer,
  listAssessments: vivaService.listAssessments,
  getAssessment: vivaService.getAssessment,
  submitViva: (
    id: number,
    payload: {
      q1: string;
      q2: string;
      q3: string;
      duration_seconds: number;
      answer_modes?: Record<'q1' | 'q2' | 'q3', 'text' | 'voice'>;
      voice_viva_status?: string;
      camera_viva_status?: string;
      camera_consent?: boolean;
      recording_retention_consent?: boolean;
    }
  ) =>
    vivaService.evaluate({
      assessment_id: id,
      q1: payload.q1,
      q2: payload.q2,
      q3: payload.q3,
      duration_seconds: payload.duration_seconds,
      answer_modes: payload.answer_modes ?? { q1: 'text', q2: 'text', q3: 'text' },
      voice_viva_status: payload.voice_viva_status ?? 'not_used',
      camera_viva_status: payload.camera_viva_status ?? 'not_used',
      camera_consent: Boolean(payload.camera_consent),
      recording_retention_consent: Boolean(payload.recording_retention_consent),
    }),
  deleteAssessment: vivaService.deleteAssessment,
  taReviewAssessment: vivaService.taReview,
  getTAAnalytics: vivaService.getAnalytics,
  getStudentReport: vivaService.getStudentReport,
};
