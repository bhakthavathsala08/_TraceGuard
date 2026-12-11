import { jsPDF } from 'jspdf';
import type { AssessmentRecord, TAAnalyticsData } from '../types';

export function exportAssessmentReportPDF(assessment: AssessmentRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;
  const left = 44;
  const maxWidth = 505;

  const addLine = (text: string, size = 10, bold = false, color: [number, number, number] = [11, 31, 58]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxWidth);
    for (const line of lines) {
      if (y > 780) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, left, y);
      y += size + 5;
    }
  };

  addLine('TRACEGUARD 2.0 — EVIDENCE-BASED ASSESSMENT REPORT', 15, true, [13, 148, 136]);
  addLine('Tagline: "Don\'t Just Test the Output. Verify the Understanding."', 9, false, [100, 116, 139]);
  y += 10;

  addLine(`Submission: ${assessment.title}`, 12, true);
  addLine(`Student: ${assessment.student_name ?? 'Student'} (${assessment.student_uid ?? ''})`, 10);
  addLine(`Status: ${assessment.understanding_result ?? assessment.status} | Score: ${assessment.score ?? '--'}%`, 10, true);
  addLine(`Voice Viva: ${assessment.voice_viva_status ?? 'not_used'} | Camera Viva: ${assessment.camera_viva_status ?? 'not_used'}`, 9);
  addLine(`Submitted: ${new Date(assessment.created_at).toLocaleString()}`, 9, false, [100, 116, 139]);
  y += 10;

  addLine('1. Selected AST Mutation', 11, true, [15, 37, 68]);
  addLine(`Category: ${assessment.selected_mutation?.category ?? 'N/A'} (Line ${assessment.selected_mutation?.line_number ?? '-'})`, 10);
  addLine(`Original: ${assessment.selected_mutation?.original_snippet ?? ''}`, 9);
  addLine(`Mutated:  ${assessment.selected_mutation?.mutated_snippet ?? ''}`, 9);
  addLine(`Description: ${assessment.selected_mutation?.description ?? ''}`, 9);
  y += 8;

  addLine('2. Execution Trace Comparison', 11, true, [15, 37, 68]);
  addLine(
    `Original Output: ${assessment.original_trace?.stdout?.trim() || assessment.original_trace?.return_value || '(none)'} | Events: ${assessment.original_trace?.event_count ?? 0}`,
    9
  );
  addLine(
    `Mutated Output: ${assessment.mutated_trace?.stdout?.trim() || assessment.mutated_trace?.exception || '(none)'} | Events: ${assessment.mutated_trace?.event_count ?? 0}`,
    9
  );
  y += 8;

  addLine('3. Viva Questions & Student Responses', 11, true, [15, 37, 68]);
  const evalMap = new Map((assessment.evaluation?.question_evaluations ?? []).map((e) => [e.id, e]));
  for (const q of assessment.viva_questions ?? []) {
    const ans = assessment.student_answers?.[q.id] || '(no answer)';
    const ev = evalMap.get(q.id);
    addLine(`${q.title}: ${q.prompt}`, 10, true);
    addLine(`Student Answer: ${ans}`, 9);
    if (ev) {
      addLine(`Verdict: ${ev.verdict} (${ev.score}%) — ${ev.feedback}`, 9, false, [13, 148, 136]);
    }
    y += 4;
  }

  if (assessment.evaluation?.concept_gaps?.length) {
    y += 6;
    addLine('4. Identified Conceptual Gaps', 11, true, [234, 88, 12]);
    for (const gap of assessment.evaluation.concept_gaps) {
      addLine(`• ${gap}`, 9);
    }
  }

  if (assessment.ta_notes) {
    y += 6;
    addLine('5. Teaching Assistant Notes', 11, true, [15, 37, 68]);
    addLine(assessment.ta_notes, 9);
  }

  y += 10;
  addLine(
    'Note: TraceGuard is a diagnostic code comprehension tool designed to assist human educators. It does not automatically label students as cheaters.',
    8,
    false,
    [100, 116, 139]
  );

  doc.save(`TraceGuard_Report_${assessment.id}.pdf`);
}

export function exportAnalyticsSummaryPDF(analytics: TAAnalyticsData): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;
  const left = 44;

  const line = (txt: string, size = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(txt, left, y);
    y += size + 7;
  };

  doc.setTextColor(13, 148, 136);
  line('TRACEGUARD 2.0 — COHORT ANALYTICS REPORT', 15, true);
  doc.setTextColor(11, 31, 58);
  line(`Generated: ${new Date().toLocaleString()}`, 9);
  y += 8;

  line('Cohort Key Performance Indicators', 12, true);
  line(`Total Students: ${analytics.kpis.total_students}`);
  line(`Total Assessments: ${analytics.kpis.total_assessments}`);
  line(`Completed: ${analytics.kpis.completed_assessments} (${analytics.kpis.completion_rate}%)`);
  line(`Requiring TA Review: ${analytics.kpis.requiring_review}`);
  line(`Average Viva Score: ${analytics.kpis.avg_score}%`);
  line(`Average Viva Duration: ${analytics.kpis.avg_viva_seconds}s`);
  y += 8;

  line('Understanding Outcomes Distribution', 12, true);
  Object.entries(analytics.understanding_distribution).forEach(([k, v]) => {
    line(`• ${k}: ${v}`);
  });
  y += 8;

  line('Common Conceptual Gaps', 12, true);
  if (analytics.common_concept_gaps.length === 0) {
    line('No conceptual gaps recorded yet.');
  } else {
    analytics.common_concept_gaps.forEach((g) => {
      line(`• ${g.concept}: ${g.count} student(s)`);
    });
  }

  doc.save('TraceGuard_Cohort_Analytics.pdf');
}
