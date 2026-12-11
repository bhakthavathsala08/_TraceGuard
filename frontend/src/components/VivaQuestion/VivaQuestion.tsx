import React from 'react';
import { CheckCircle2, GitBranch, HelpCircle } from 'lucide-react';
import type { AssessmentRecord, VivaQuestion } from '../../types';

interface VivaQuestionProps {
  question: VivaQuestion;
  stepIdx: number;
  assessment: AssessmentRecord;
  selectedOption: string;
  isLocked: boolean;
  onSelectOption: (label: string) => void;
}

export function VivaQuestionCard({
  question,
  stepIdx,
  assessment,
  selectedOption,
  isLocked,
  onSelectOption,
}: VivaQuestionProps) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-navy-900 dark:text-slate-200">
          <HelpCircle className="h-3.5 w-3.5 text-teal-600" />
          QUESTION {stepIdx + 1}: {question.title.toUpperCase()}
        </span>
        <span className="text-xs text-slate-400">Target duration: {question.duration_seconds}s</span>
      </div>

      <h2 className="text-xl font-bold text-navy-900 dark:text-white">{question.prompt}</h2>

      {question.type === 'failure_mode_prediction' && (
        <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1">Original Code Section</div>
              <pre className="font-mono text-xs bg-white dark:bg-slate-900 rounded-lg p-3 border border-slate-200 dark:border-slate-800 text-navy-900 dark:text-slate-200 overflow-x-auto">
                {question.code_section}
              </pre>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-orange-500 mb-1 flex items-center gap-1">
                <GitBranch className="h-3 w-3" />
                Controlled AST Mutation
              </div>
              <pre className="font-mono text-xs bg-orange-50/70 dark:bg-orange-950/30 rounded-lg p-3 border border-orange-200 dark:border-orange-900 text-orange-800 dark:text-orange-300 overflow-x-auto whitespace-pre-wrap">
                {question.ast_difference}
              </pre>
            </div>
          </div>
          <div className="pt-1 text-xs">
            <span className="font-semibold text-slate-500">Verified Input: </span>
            <code className="font-mono font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded">
              {question.verified_input}
            </code>
          </div>
        </div>
      )}

      {question.type === 'input_sensitivity_pinpoint' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] p-4 text-xs">
            <span className="font-bold text-navy-900 dark:text-slate-200">Mutation Applied: </span>
            <span className="text-slate-600 dark:text-slate-300">{question.mutation_summary}</span>
          </div>
          <div className="space-y-2.5">
            {question.options?.map((opt) => {
              const selected = selectedOption === opt.label;
              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={isLocked}
                  onClick={() => onSelectOption(opt.label)}
                  className={`w-full text-left rounded-xl border p-4 flex items-center justify-between transition ${
                    selected
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-2 ring-teal-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                        selected
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-navy-900 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <code className="font-mono text-xs sm:text-sm text-navy-900 dark:text-slate-100">{opt.input}</code>
                  </div>
                  {selected && <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {question.type === 'why_check' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] p-4 text-xs space-y-1">
          <div className="font-semibold text-slate-500">Mutation Context ({assessment.selected_mutation?.category})</div>
          <div className="font-mono text-navy-900 dark:text-slate-200">
            {assessment.selected_mutation?.original_snippet} → {assessment.selected_mutation?.mutated_snippet}
          </div>
        </div>
      )}
    </div>
  );
}
