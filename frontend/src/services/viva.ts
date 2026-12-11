import { apiRequest } from './api';
import type {
  ASTSummary,
  AssessmentRecord,
  MutationItem,
  TAAnalyticsData,
  TraceRunSummary,
  VivaQuestion,
} from '../types';

export const vivaService = {
  create: (payload: {
    title: string;
    code: string;
    ast_summary: ASTSummary;
    all_mutations: MutationItem[];
    mutation_traces: Array<{ mutation: MutationItem; runs: TraceRunSummary[] }>;
  }) =>
    apiRequest<{
      assessment_id: number;
      selected_mutation: MutationItem;
      meaningful_mutations: MutationItem[];
      discarded_mutations: MutationItem[];
      original_trace: AssessmentRecord['original_trace'];
      mutated_trace: AssessmentRecord['mutated_trace'];
      viva_questions: VivaQuestion[];
    }>('/api/viva/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveAnswer: (payload: {
    assessment_id: number;
    question_id: 'q1' | 'q2' | 'q3';
    answer: string;
    mode: 'text' | 'voice';
  }) =>
    apiRequest<{ ok: boolean }>('/api/viva/answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  evaluate: (payload: {
    assessment_id: number;
    q1: string;
    q2: string;
    q3: string;
    duration_seconds: number;
    answer_modes: Record<'q1' | 'q2' | 'q3', 'text' | 'voice'>;
    voice_viva_status: string;
    camera_viva_status: string;
    camera_consent: boolean;
    recording_retention_consent: boolean;
  }) =>
    apiRequest<{ assessment: AssessmentRecord }>('/api/viva/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getViva: (assessmentId: number) => apiRequest<{ assessment: AssessmentRecord }>(`/api/viva/${assessmentId}`),

  listAssessments: () => apiRequest<{ assessments: AssessmentRecord[] }>('/api/assessments'),

  getAssessment: (id: number) => apiRequest<{ assessment: AssessmentRecord }>(`/api/assessments/${id}`),

  deleteAssessment: (id: number) => apiRequest<{ ok: boolean }>(`/api/assessments/${id}`, { method: 'DELETE' }),

  taReview: (
    id: number,
    payload: { understanding_result: 'VERIFIED' | 'CONCEPT GAP IDENTIFIED' | 'ORAL SPOT-CHECK RECOMMENDED'; ta_notes: string }
  ) =>
    apiRequest<{ assessment: AssessmentRecord }>(`/api/ta/assessments/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAnalytics: () => apiRequest<TAAnalyticsData>('/api/analytics'),

  getStudentReport: (studentId: number) =>
    apiRequest<{
      student: { id: number; student_uid: string; name: string; email: string; institution: string };
      summary: { total_assessments: number; completed_vivas: number; pending_vivas: number; average_score: number; verified_count: number };
      concept_performance: Array<{ concept: string; avg_score: number; attempts: number }>;
      assessments: AssessmentRecord[];
    }>(`/api/reports/student/${studentId}`),
};
