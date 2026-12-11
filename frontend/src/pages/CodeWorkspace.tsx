import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  Code2,
  Download,
  FileUp,
  Filter,
  GitBranch,
  Loader2,
  Mic,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  Video,
  Wand2,
} from 'lucide-react';
import { ASTTreeViewer } from '../components/ASTTreeViewer';
import { CodeEditor } from '../components/CodeEditor/CodeEditor';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ExecutionTimeline } from '../components/ExecutionTimeline';
import { MutationDiffViewer } from '../components/MutationDiffViewer';
import { AppNavbar } from '../components/Navbar';
import { CategoryBadge } from '../components/StatusBadge';
import { useTheme } from '../context/ThemeContext';
import { api } from '../lib/api';
import { pyodideRunner } from '../lib/pyodideRunner';
import { SAMPLE_PROGRAMS, type SampleProgram } from '../lib/samples';
import type {
  ASTSummary,
  ExecutionTraceResult,
  MutationItem,
  TestInputHarness,
  TraceRunSummary,
} from '../types';

export function CodeWorkspace() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_PROGRAMS[0].id);
  const [title, setTitle] = useState(SAMPLE_PROGRAMS[0].title);
  const [code, setCode] = useState(SAMPLE_PROGRAMS[0].code);

  const [sampleOutput, setSampleOutput] = useState<ExecutionTraceResult | null>(null);
  const [runningSample, setRunningSample] = useState(false);

  const [astSummary, setAstSummary] = useState<ASTSummary | null>(null);
  const [mutations, setMutations] = useState<MutationItem[]>([]);
  const [testInputs, setTestInputs] = useState<TestInputHarness[]>([]);
  const [definitionsCode, setDefinitionsCode] = useState('');

  const [selectedMutationIdx, setSelectedMutationIdx] = useState(0);
  const [meaningfulMutations, setMeaningfulMutations] = useState<MutationItem[]>([]);
  const [discardedMutations, setDiscardedMutations] = useState<MutationItem[]>([]);
  const [originalTrace, setOriginalTrace] = useState<ExecutionTraceResult | null>(null);
  const [mutatedTrace, setMutatedTrace] = useState<ExecutionTraceResult | null>(null);
  const [vivaAssessmentId, setVivaAssessmentId] = useState<number | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [traceStageMsg, setTraceStageMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const currentSample: SampleProgram | undefined = SAMPLE_PROGRAMS.find((s) => s.id === selectedSampleId);

  const resetAnalysis = () => {
    setAstSummary(null);
    setMutations([]);
    setTestInputs([]);
    setMeaningfulMutations([]);
    setDiscardedMutations([]);
    setOriginalTrace(null);
    setMutatedTrace(null);
    setVivaAssessmentId(null);
    setSampleOutput(null);
    setErrorMsg('');
  };

  const handleLoadSample = (sampleId: string) => {
    const found = SAMPLE_PROGRAMS.find((s) => s.id === sampleId);
    if (!found) return;
    setSelectedSampleId(found.id);
    setTitle(found.title);
    setCode(found.code);
    resetAnalysis();
  };

  const handleRunLiveCode = async () => {
    if (!code.trim()) return;
    setRunningSample(true);
    setErrorMsg('');
    try {
      const trace = await pyodideRunner.runTraced(code, '', '');
      setSampleOutput(trace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to execute code in Pyodide sandbox');
    } finally {
      setRunningSample(false);
    }
  };

  const handleFormatCode = () => {
    const formatted = code
      .replace(/\t/g, '    ')
      .split('\n')
      .map((line) => line.replace(/\s+$/g, ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd()
      .concat('\n');
    setCode(formatted);
  };

  const handleDownloadCode = () => {
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = title.endsWith('.py') ? title : `${title || 'submission'}.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setTitle(file.name);
      setCode(String(reader.result ?? ''));
      resetAnalysis();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setCode(text);
        resetAnalysis();
      }
    } catch {
      setErrorMsg('Clipboard read blocked by browser permissions. Paste directly into the editor (Ctrl+V / Cmd+V).');
    }
  };

  const handleAnalyzeCode = async () => {
    if (!code.trim()) {
      setErrorMsg('Please enter or load Python code before analyzing.');
      return;
    }
    setAnalyzing(true);
    resetAnalysis();
    try {
      const res = await api.analyzeAST(title || 'submission.py', code);
      setAstSummary(res.ast_summary);
      setMutations(res.mutations);
      setTestInputs(res.test_inputs);
      setDefinitionsCode(res.definitions_code);
      setSelectedMutationIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AST analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRunTraceAndFilter = async () => {
    if (!astSummary?.valid || mutations.length === 0) {
      setErrorMsg('Run AST analysis on valid Python code with at least one mutation first.');
      return;
    }
    setTracing(true);
    setErrorMsg('');
    setTraceStageMsg('Booting isolated Pyodide WebAssembly Worker...');

    try {
      await pyodideRunner.ensureReady();
      const inputs = testInputs.length > 0 ? testInputs : [{ label: 'Default Run', setup_code: '', call_code: '' }];
      const mutationsToTest = mutations.slice(0, 6);

      setTraceStageMsg(`Tracing original program across ${inputs.length} input(s) using sys.settrace...`);
      const origRunsByInput: ExecutionTraceResult[] = [];
      for (const inp of inputs) {
        const useDefs = inp.call_code.trim().length > 0 && definitionsCode.trim().length > 0;
        const src = useDefs ? definitionsCode : code;
        const trace = await pyodideRunner.runTraced(src, inp.setup_code, inp.call_code);
        origRunsByInput.push(trace);
      }

      const mutationTraces: Array<{ mutation: MutationItem; runs: TraceRunSummary[] }> = [];
      for (let mIdx = 0; mIdx < mutationsToTest.length; mIdx += 1) {
        const mut = mutationsToTest[mIdx];
        setTraceStageMsg(`Executing mutation ${mIdx + 1}/${mutationsToTest.length} (${mut.category}) in worker...`);
        const runs: TraceRunSummary[] = [];

        for (let iIdx = 0; iIdx < inputs.length; iIdx += 1) {
          const inp = inputs[iIdx];
          const orig = origRunsByInput[iIdx];
          const useDefs = inp.call_code.trim().length > 0 && Boolean(mut.definitions_mutated_code?.trim());
          const mutSrc = useDefs ? (mut.definitions_mutated_code as string) : mut.mutated_code;
          const mutExec = await pyodideRunner.runTraced(mutSrc, inp.setup_code, inp.call_code);

          runs.push({
            input_label: inp.label,
            input_setup: inp.setup_code,
            original_status: orig.status,
            original_stdout: orig.stdout,
            original_return: orig.return_value,
            original_exception: orig.exception,
            original_event_count: orig.event_count,
            original_duration_ms: orig.duration_ms,
            original_events: orig.events,
            mutated_status: mutExec.status,
            mutated_stdout: mutExec.stdout,
            mutated_return: mutExec.return_value,
            mutated_exception: mutExec.exception,
            mutated_event_count: mutExec.event_count,
            mutated_duration_ms: mutExec.duration_ms,
            mutated_events: mutExec.events,
          });
        }
        mutationTraces.push({ mutation: mut, runs });
      }

      setTraceStageMsg('Applying divergence & saliency filter and generating verified viva...');
      const vivaRes = await api.generateViva({
        title: title || 'submission.py',
        code,
        ast_summary: astSummary,
        all_mutations: mutations,
        mutation_traces: mutationTraces,
      });

      setMeaningfulMutations(vivaRes.meaningful_mutations);
      setDiscardedMutations(vivaRes.discarded_mutations);
      setOriginalTrace(vivaRes.original_trace);
      setMutatedTrace(vivaRes.mutated_trace);
      setVivaAssessmentId(vivaRes.assessment_id);

      const winnerIdx = mutations.findIndex((m) => m.id === vivaRes.selected_mutation.id);
      if (winnerIdx >= 0) setSelectedMutationIdx(winnerIdx);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pyodide execution tracing failed');
    } finally {
      setTracing(false);
      setTraceStageMsg('');
    }
  };

  const activeMutation =
    meaningfulMutations.find((m) => m.id === mutations[selectedMutationIdx]?.id) ??
    mutations[selectedMutationIdx] ??
    null;

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222]">
      <AppNavbar />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Top Toolbar */}
        <div className="tg-card p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600">
              <Code2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-navy-900 dark:text-white">
                TraceGuard 2.0 Code & Trace Workspace
              </h1>
              <p className="text-xs text-slate-500">
                15-Program Library • 6-Category AST Mutations • Isolated Pyodide Web Worker (3,000 events / 1,500 ms limit)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sample Python Programs"
              value={selectedSampleId}
              onChange={(e) => handleLoadSample(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1628] px-3 py-2 text-xs font-semibold text-navy-900 dark:text-slate-100 max-w-[240px]"
            >
              {(['Beginner', 'Intermediate', 'Advanced'] as const).map((level) => (
                <optgroup key={level} label={`${level} Programs`}>
                  {SAMPLE_PROGRAMS.filter((s) => s.difficulty === level).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <input ref={fileInputRef} type="file" accept=".py,text/x-python" onChange={handleUploadFile} className="hidden" />
            <button onClick={() => fileInputRef.current?.click()} className="tg-btn-secondary py-2 px-3 text-xs">
              <FileUp className="h-3.5 w-3.5" />
              Upload .py
            </button>
            <button onClick={handleDownloadCode} className="tg-btn-secondary py-2 px-3 text-xs">
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button onClick={handleFormatCode} className="tg-btn-secondary py-2 px-3 text-xs">
              <Wand2 className="h-3.5 w-3.5" />
              Format
            </button>
            <button onClick={handlePaste} className="tg-btn-secondary py-2 px-3 text-xs">
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste
            </button>
            <button
              onClick={() => setClearConfirmOpen(true)}
              className="tg-btn-secondary py-2 px-3 text-xs text-orange-600 hover:bg-orange-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
            <button onClick={handleAnalyzeCode} disabled={analyzing || tracing} className="tg-btn-primary py-2 px-4 text-xs">
              {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Analyze Code
            </button>
          </div>
        </div>

        {/* Sample Library Info & Live Sandbox Output */}
        {currentSample && (
          <div className="tg-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-white to-[#EFF6FF] dark:from-[#0F1D32] dark:to-[#0B172A]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                  <BookOpen className="h-3 w-3" />
                  {currentSample.difficulty}
                </span>
                <span className="text-xs font-bold text-navy-900 dark:text-white">{currentSample.label}</span>
                <span className="text-xs text-slate-500">— {currentSample.description}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-500">Concepts:</span>
                {currentSample.concepts.map((c) => (
                  <span key={c} className="rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                    {c}
                  </span>
                ))}
                <span className="ml-2 font-semibold text-slate-500">Demo Inputs:</span>
                <code className="font-mono text-teal-700 dark:text-teal-300">
                  {currentSample.demonstrationInputs[0]}
                </code>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {sampleOutput && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-mono">
                  <span className="text-slate-500">Live Output: </span>
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {sampleOutput.exception || sampleOutput.stdout.trim() || sampleOutput.return_value || '(none)'}
                  </strong>
                  <span className="ml-2 text-[10px] text-slate-400">({sampleOutput.duration_ms}ms)</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleRunLiveCode}
                disabled={runningSample || tracing}
                className="tg-btn-secondary py-2 px-3.5 text-xs"
              >
                {runningSample ? <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" /> : <Play className="h-3.5 w-3.5 text-teal-600" />}
                Run Program in Pyodide
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/50 px-4 py-3 text-xs font-medium text-orange-800 dark:text-orange-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main Editor + AST Summary Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 tg-card overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Submission filename..."
                className="bg-transparent text-xs font-mono font-bold text-navy-900 dark:text-white focus:outline-none w-full"
              />
              <span className="text-[11px] font-mono text-slate-400 shrink-0">{code.split('\n').length} lines</span>
            </div>
            <div className="h-[390px] w-full">
              <CodeEditor value={code} onChange={setCode} theme={theme} />
            </div>
          </div>

          <div className="lg:col-span-5 tg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-teal-600" />
                <h2 className="text-sm font-bold text-navy-900 dark:text-white">AST Structural Analysis</h2>
              </div>
              {astSummary && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    astSummary.valid
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                  }`}
                >
                  {astSummary.valid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                  {astSummary.valid ? 'Valid Syntax' : 'Syntax Error'}
                </span>
              )}
            </div>

            {!astSummary ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
                <Sparkles className="h-7 w-7 text-teal-600 mx-auto" />
                <p className="text-xs font-semibold text-navy-900 dark:text-white">Ready to Parse Python AST</p>
                <p className="text-xs text-slate-500">
                  Click <strong>Analyze Code</strong> to inspect functions, classes, loops, conditionals, imports, and generate 6-category mutations.
                </p>
              </div>
            ) : !astSummary.valid ? (
              <div className="rounded-xl border border-orange-200 bg-orange-50 dark:bg-orange-950/40 p-4 space-y-2">
                {astSummary.syntax_errors.map((se, i) => (
                  <div key={i} className="text-xs text-orange-800 dark:text-orange-300">
                    <div className="font-bold">
                      Line {se.line}, Column {se.offset}: {se.message}
                    </div>
                    {se.text && <code className="block mt-1 font-mono bg-white/60 dark:bg-black/30 p-1.5 rounded">{se.text}</code>}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B1628] p-2.5 text-center">
                    <div className="text-base font-extrabold text-navy-900 dark:text-white">{astSummary.function_count}</div>
                    <div className="text-[10px] text-slate-500">Functions</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B1628] p-2.5 text-center">
                    <div className="text-base font-extrabold text-teal-600">{astSummary.class_count ?? 0}</div>
                    <div className="text-[10px] text-slate-500">Classes</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B1628] p-2.5 text-center">
                    <div className="text-base font-extrabold text-navy-900 dark:text-white">{astSummary.loop_count}</div>
                    <div className="text-[10px] text-slate-500">Loops</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B1628] p-2.5 text-center">
                    <div className="text-base font-extrabold text-navy-900 dark:text-white">{astSummary.conditional_count}</div>
                    <div className="text-[10px] text-slate-500">Conditionals</div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Variables ({astSummary.variables.length}) & Imports ({astSummary.imports?.length ?? 0})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {astSummary.variables.map((v) => (
                      <span
                        key={v}
                        className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-navy-900 dark:text-slate-200"
                      >
                        {v}
                      </span>
                    ))}
                    {(astSummary.imports ?? []).map((imp) => (
                      <span
                        key={imp}
                        className="rounded-md bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 font-mono text-xs text-teal-700 dark:text-teal-300"
                      >
                        import {imp}
                      </span>
                    ))}
                  </div>
                </div>

                <ASTTreeViewer astTree={astSummary.ast_tree} />
              </>
            )}
          </div>
        </div>

        {/* Step 2: Controlled AST Mutations + Run Pyodide Execution Trace */}
        {astSummary?.valid && (
          <div className="tg-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-navy-900 dark:text-white">
                  Controlled AST Mutations ({mutations.length} generated)
                </h2>
                <p className="text-xs text-slate-500">
                  Covers Boundary Shifts, Comparison Changes, Loop-Bound Changes, Condition Inversions, Update Perturbations, and Accumulator Shifts.
                </p>
              </div>
              <button
                onClick={handleRunTraceAndFilter}
                disabled={tracing || mutations.length === 0}
                className="tg-btn-primary px-5 py-2.5 text-xs shrink-0"
              >
                {tracing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                {tracing ? traceStageMsg || 'Tracing in Worker...' : 'Execute & Trace in Pyodide Worker'}
              </button>
            </div>

            {mutations.length === 0 ? (
              <p className="text-sm text-slate-500">
                No controlled AST mutations could be synthesized for this snippet. Try adding loops, conditionals, or numeric accumulators.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {mutations.map((m, idx) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMutationIdx(idx)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        idx === selectedMutationIdx
                          ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 ring-2 ring-teal-500/20'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CategoryBadge category={m.category} />
                        <span className="font-mono text-[11px] text-slate-400">L{m.line_number}</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-navy-900 dark:text-slate-200 truncate max-w-[220px]">
                        {m.original_snippet} → {m.mutated_snippet}
                      </div>
                    </button>
                  ))}
                </div>

                {activeMutation && <MutationDiffViewer mutation={activeMutation} />}
              </>
            )}
          </div>
        )}

        {/* Step 3: Execution Trace Comparison & Viva Launch */}
        {originalTrace && mutatedTrace && (
          <div className="space-y-6">
            <div className="tg-card p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
                    <Activity className="h-4 w-4 text-teal-600" />
                    Pyodide Execution Timeline (Original vs. Mutated)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verified input: <code className="font-mono font-semibold">{originalTrace.input_label}</code>
                  </p>
                </div>
                {vivaAssessmentId && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => navigate(`/viva/${vivaAssessmentId}/voice`)}
                      className="tg-btn-primary px-4 py-2.5 text-xs"
                    >
                      <Mic className="h-4 w-4" />
                      Launch Voice Viva
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => navigate(`/viva/${vivaAssessmentId}/video`)}
                      className="tg-btn-secondary px-4 py-2.5 text-xs"
                    >
                      <Video className="h-4 w-4 text-teal-600" />
                      Launch Camera + Voice Viva
                    </button>
                  </div>
                )}
              </div>

              <ExecutionTimeline originalTrace={originalTrace} mutatedTrace={mutatedTrace} />
            </div>

            <div className="tg-card p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-teal-600" />
                <h2 className="text-base font-bold text-navy-900 dark:text-white">
                  Divergence & Saliency Filtering Results
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    Meaningful Divergences ({meaningfulMutations.length})
                  </div>
                  {meaningfulMutations.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-3.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <CategoryBadge category={m.category} />
                        <span className="rounded-full bg-orange-100 dark:bg-orange-950/70 px-2 py-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-300">
                          {m.outcome_type}
                        </span>
                      </div>
                      <p className="text-navy-900 dark:text-slate-200 font-medium">{m.description}</p>
                      <div className="font-mono text-[11px] text-slate-500">
                        Divergent runs: {m.divergent_runs?.length ?? 0} | Equivalent runs: {m.equivalent_runs?.length ?? 0}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Discarded Low-Value / Equivalent Mutations ({discardedMutations.length})
                  </div>
                  {discardedMutations.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500">
                      All tested mutations produced observable divergence.
                    </div>
                  ) : (
                    discardedMutations.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1628] p-3.5 text-xs space-y-1 opacity-85"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="h-3.5 w-3.5 text-slate-400" />
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{m.category}</span>
                        </div>
                        <p className="text-slate-500">{m.discard_reason}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear Editor Code?"
        message="This will remove the current Python code and reset your AST analysis and trace results."
        confirmLabel="Clear Code"
        onConfirm={() => {
          setCode('');
          resetAnalysis();
          setClearConfirmOpen(false);
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
