import { apiRequest } from './api';
import type { ASTSummary, MutationItem, TestInputHarness } from '../types';

export const codeAnalysisService = {
  analyze: (title: string, code: string) =>
    apiRequest<{
      title: string;
      ast_summary: ASTSummary;
      mutations: MutationItem[];
      test_inputs: TestInputHarness[];
      definitions_code: string;
    }>('/api/code/analyze', {
      method: 'POST',
      body: JSON.stringify({ title, code }),
    }),

  mutate: (title: string, code: string) =>
    apiRequest<{ valid: boolean; syntax_errors: unknown[]; mutations: MutationItem[] }>('/api/code/mutate', {
      method: 'POST',
      body: JSON.stringify({ title, code }),
    }),
};
