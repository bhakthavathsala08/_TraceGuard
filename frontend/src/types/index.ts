export type UserRole = 'student' | 'ta';

export interface User {
  id: number;
  student_uid: string;
  name: string;
  email: string;
  role: UserRole;
  institution: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning';
  is_read: number;
  created_at: string;
}

export interface SyntaxErrorItem {
  line: number;
  offset: number;
  message: string;
  text: string;
}

export interface ASTNodeSummary {
  type: string;
  line: number | null;
  detail?: string;
  children?: ASTNodeSummary[];
}

export interface ASTSummary {
  valid: boolean;
  syntax_errors: SyntaxErrorItem[];
  functions: string[];
  function_details?: Array<{ name: string; args: string[]; line: number; signature: string }>;
  function_count: number;
  classes?: string[];
  class_details?: Array<{ name: string; line: number; methods: string[] }>;
  class_count?: number;
  loop_count: number;
  conditional_count: number;
  variables: string[];
  imports?: string[];
  line_count: number;
  ast_nodes: ASTNodeSummary[];
  ast_tree?: ASTNodeSummary | null;
}

export interface MutationItem {
  id: string;
  category:
    | 'Boundary Shift'
    | 'Update Perturbation'
    | 'Condition Inversion'
    | 'Accumulator Shift'
    | 'Loop-Bound Change'
    | 'Comparison Operator Change'
    | string;
  line_number: number;
  end_line_number?: number;
  changed_lines?: number[];
  original_snippet: string;
  mutated_snippet: string;
  description: string;
  original_code: string;
  mutated_code: string;
  definitions_mutated_code?: string;
  original_ast_node: ASTNodeSummary;
  mutated_ast_node: ASTNodeSummary;
  is_monotonic_counter?: boolean;
  filter_status?: 'meaningful' | 'discarded';
  discard_reason?: string;
  outcome_type?: 'Selective Failure' | 'Runtime Crash' | 'Non-termination' | string;
  saliency_score?: number;
  divergent_runs?: Array<{
    input_label: string;
    original_stdout: string;
    mutated_stdout: string;
    original_return: string | null;
    mutated_return: string | null;
    original_status: string;
    mutated_status: string;
    original_exception: string | null;
    mutated_exception: string | null;
    outcome: string;
  }>;
  equivalent_runs?: Array<{
    input_label: string;
    original_stdout: string;
    mutated_stdout: string;
    original_return: string | null;
    mutated_return: string | null;
  }>;
}

export interface TestInputHarness {
  label: string;
  setup_code: string;
  call_code: string;
}

export interface TraceEvent {
  step: number;
  line: number;
  event: string;
  func?: string;
  return_val?: string;
  exception?: string;
  locals: Record<string, string>;
}

export interface ExecutionTraceResult {
  status: 'completed' | 'error' | 'timeout' | 'trace_limit';
  stdout: string;
  return_value: string | null;
  exception: string | null;
  event_count: number;
  duration_ms: number;
  truncated: boolean;
  events: TraceEvent[];
  input_label?: string;
}

export interface TraceRunSummary {
  input_label: string;
  input_setup: string;
  original_status: string;
  original_stdout: string;
  original_return: string | null;
  original_exception: string | null;
  original_event_count: number;
  original_duration_ms: number;
  original_events: TraceEvent[];
  mutated_status: string;
  mutated_stdout: string;
  mutated_return: string | null;
  mutated_exception: string | null;
  mutated_event_count: number;
  mutated_duration_ms: number;
  mutated_events: TraceEvent[];
}

export interface VivaQuestion {
  id: 'q1' | 'q2' | 'q3';
  type: 'failure_mode_prediction' | 'input_sensitivity_pinpoint' | 'why_check';
  title: string;
  duration_seconds: number;
  prompt: string;
  code_section?: string;
  mutated_section?: string;
  ast_difference?: string;
  verified_input?: string;
  verified_original_output?: string;
  verified_mutated_output?: string;
  outcome_type?: string;
  expected_outcome?: string;
  mutation_summary?: string;
  options?: Array<{
    label: string;
    input: string;
    diverges?: boolean;
    original_output?: string;
    mutated_output?: string;
    detail?: string;
  }>;
  correct_option?: string;
  category?: string;
  reference_explanation?: string;
}

export interface QuestionEvaluation {
  id: 'q1' | 'q2' | 'q3';
  verdict:
    | 'Correct Understanding'
    | 'Partially Correct Understanding'
    | 'Conceptual Misunderstanding'
    | 'Missing Explanation';
  feedback: string;
  score: number;
  mode?: 'text' | 'voice';
}

export interface AssessmentEvaluation {
  overall_status: 'VERIFIED' | 'CONCEPT GAP IDENTIFIED' | 'ORAL SPOT-CHECK RECOMMENDED';
  score: number;
  concept_gaps: string[];
  question_evaluations: QuestionEvaluation[];
  evaluation_mode?: string;
  diagnostic_note?: string;
}

export interface MediaRecordingItem {
  id: string;
  assessment_id: number | null;
  student_id: number;
  question_id: string;
  media_type: 'audio' | 'video';
  mime_type: string;
  file_size_bytes: number;
  duration_seconds: number;
  transcript: string;
  consent_granted: boolean;
  retention_policy: string;
  created_at: string;
  stream_url: string;
  transcription_engine?: string;
}

export interface AssessmentRecord {
  id: number;
  student_id: number;
  student_name?: string;
  student_uid?: string;
  student_email?: string;
  title: string;
  code: string;
  ast_summary: ASTSummary;
  selected_mutation: MutationItem;
  all_mutations: MutationItem[];
  filtered_mutations: {
    meaningful_mutations: MutationItem[];
    discarded_mutations: MutationItem[];
  };
  original_trace: ExecutionTraceResult;
  mutated_trace: ExecutionTraceResult;
  viva_questions: VivaQuestion[];
  student_answers: { q1: string; q2: string; q3: string } | null;
  answer_modes?: { q1: 'text' | 'voice'; q2: 'text' | 'voice'; q3: 'text' | 'voice' } | null;
  evaluation: AssessmentEvaluation | null;
  status: 'pending_viva' | 'completed' | 'reviewed';
  understanding_result: 'VERIFIED' | 'CONCEPT GAP IDENTIFIED' | 'ORAL SPOT-CHECK RECOMMENDED' | null;
  score: number | null;
  viva_duration_seconds: number;
  voice_viva_status?: 'not_used' | 'transcribed' | 'recorded' | 'deleted' | string;
  camera_viva_status?: 'not_used' | 'enabled' | 'recorded' | 'denied' | 'deleted' | string;
  camera_consent?: boolean;
  recording_retention_consent?: boolean;
  media_recordings?: MediaRecordingItem[];
  ta_notes: string;
  created_at: string;
  completed_at: string | null;
}

export interface TAAnalyticsData {
  kpis: {
    total_students: number;
    total_assessments: number;
    completed_assessments: number;
    pending_assessments: number;
    requiring_review: number;
    completion_rate: number;
    avg_viva_seconds: number;
    avg_score: number;
  };
  understanding_distribution: Record<string, number>;
  score_distribution: Array<{ range: string; count: number }>;
  common_concept_gaps: Array<{ concept: string; count: number }>;
  concept_performance?: Array<{ concept: string; avg_score: number; submissions: number }>;
  modality_usage?: Array<{ mode: string; count: number }>;
  trends: Array<{ date: string; verified: number; flagged: number; total: number }>;
}
