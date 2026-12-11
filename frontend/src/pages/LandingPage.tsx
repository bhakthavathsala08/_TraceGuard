import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Code2,
  Cpu,
  FileCheck2,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Mic,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Timer,
  Users,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.45 },
};

const DEMO_WAVEFORM = [28, 52, 74, 42, 88, 95, 62, 48, 82, 68, 35, 76, 92, 58, 40, 72, 84, 50, 32, 60];

export function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const startPath = user
    ? user.role === 'ta'
      ? '/ta/dashboard'
      : '/workspace'
    : '/auth?mode=register';

  return (
    <div id="home" className="min-h-screen bg-[#F4F8FC] dark:bg-[#081222] text-[#0B1F3A] dark:text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0B1526]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">TraceGuard</span>
              <span className="rounded-md bg-teal-50 dark:bg-teal-950/70 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                2.0
              </span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-teal-600 dark:hover:text-teal-400 transition">Home</a>
            <a href="#features" className="hover:text-teal-600 dark:hover:text-teal-400 transition">Features</a>
            <a href="#how-it-works" className="hover:text-teal-600 dark:hover:text-teal-400 transition">How It Works</a>
            <a href="#for-students" className="hover:text-teal-600 dark:hover:text-teal-400 transition">For Students</a>
            <a href="#for-educators" className="hover:text-teal-600 dark:hover:text-teal-400 transition">For Educators</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link
                to={user.role === 'ta' ? '/ta/dashboard' : '/student/dashboard'}
                className="tg-btn-primary"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/auth?mode=login" className="tg-btn-secondary">
                  Login
                </Link>
                <Link to="/auth?mode=register" className="tg-btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F4F8FC] to-[#EFF6FF] dark:from-[#0B1526] dark:via-[#081222] dark:to-[#081222] pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 dark:border-teal-800 bg-teal-50/80 dark:bg-teal-950/50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              Don't Just Test the Output. Verify the Understanding.
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-navy-900 dark:text-white leading-[1.12]">
              Prove Understanding.{' '}
              <span className="text-teal-600 dark:text-teal-400">Not Just Working Output.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              An intelligent code comprehension platform that analyzes Python programs, detects meaningful behavioral
              changes, and verifies student understanding through AI-assisted voice and video viva assessments.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to={startPath} className="tg-btn-primary px-6 py-3 text-base">
                Start Assessment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="tg-btn-secondary px-6 py-3 text-base">
                Explore Platform
              </a>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-slate-200/80 dark:border-slate-800">
              <div>
                <div className="text-xl font-extrabold text-navy-900 dark:text-white">AST + Trace</div>
                <div className="text-xs text-slate-500">Pyodide Web Worker</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-teal-600">Voice + Cam</div>
                <div className="text-xs text-slate-500">Oral Viva Verification</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-navy-900 dark:text-white">Evidence</div>
                <div className="text-xs text-slate-500">Privacy-First Reports</div>
              </div>
            </div>
          </motion.div>

          {/* Hero Visual: Code Editor + AST Tree + Mutation + Execution Trace + Camera Viva + Mic Waveform */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="tg-card p-5 space-y-3.5 border border-slate-200/90 dark:border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <span className="ml-2 text-xs font-mono font-semibold text-slate-500">
                    TraceGuard 2.0 • Live Verification Suite
                  </span>
                </div>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  VERIFIED
                </span>
              </div>

              {/* Row 1: Python Editor + AST Tree */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900 text-slate-100 p-3 font-mono text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-sans font-semibold text-slate-400 mb-1">
                    <Code2 className="h-3 w-3 text-teal-400" />
                    Python Editor (sum_natural.py)
                  </div>
                  <div><span className="text-teal-400">def</span> sum_natural(n):</div>
                  <div className="pl-3">total = <span className="text-amber-300">0</span></div>
                  <div className="pl-3"><span className="text-teal-400">for</span> i <span className="text-teal-400">in</span> range(1, n + 1):</div>
                  <div className="pl-6">total += i</div>
                  <div className="pl-3"><span className="text-teal-400">return</span> total</div>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1628] border border-slate-200 dark:border-slate-800 p-3 font-mono text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-sans font-semibold text-slate-500 mb-1">
                    <GitBranch className="h-3 w-3 text-teal-600" />
                    Parsed AST Tree
                  </div>
                  <div className="text-teal-700 dark:text-teal-300">Module</div>
                  <div className="pl-3 border-l border-slate-300 dark:border-slate-700">FunctionDef: sum_natural(n)</div>
                  <div className="pl-6 border-l border-slate-300 dark:border-slate-700">For: range(1, n + 1)</div>
                  <div className="pl-9 border-l border-slate-300 dark:border-slate-700 text-orange-600">AugAssign: total += i</div>
                </div>
              </div>

              {/* Row 2: Mutation Comparison + Execution Trace */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1628] border border-slate-200 dark:border-slate-800 p-3 font-mono text-[11px]">
                  <div className="text-[10px] font-sans font-semibold text-slate-500 mb-1.5">Mutation Comparison</div>
                  <div className="text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">
                    - for i in range(1, n + 1):
                  </div>
                  <div className="mt-1 text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded">
                    + for i in range(1, n + 2):
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1628] border border-slate-200 dark:border-slate-800 p-3 text-[11px] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                    <Activity className="h-3 w-3 text-teal-600" />
                    sys.settrace Divergence (n = 5)
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-500">Original:</span>
                    <span className="font-bold text-teal-700 dark:text-teal-300">15 (19 events)</span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-slate-500">Mutated:</span>
                    <span className="font-bold text-orange-600">21 (22 events)</span>
                  </div>
                </div>
              </div>

              {/* Row 3: Camera-Enabled Viva + Microphone Waveform */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 rounded-xl bg-slate-900 border border-slate-800 p-3 flex flex-col justify-between text-white">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                      <Video className="h-3 w-3" /> Camera Opt-In
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px]">Private</span>
                  </div>
                  <div className="my-2 flex items-center justify-center">
                    <div className="h-10 w-10 rounded-full bg-teal-600/30 border border-teal-400/50 flex items-center justify-center">
                      <Camera className="h-4 w-4 text-teal-300" />
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-300 text-center">No facial recognition</div>
                </div>

                <div className="sm:col-span-7 rounded-xl border border-teal-200/80 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-navy-900 dark:text-white flex items-center gap-1.5">
                      <Mic className="h-3.5 w-3.5 text-teal-600" />
                      Voice Viva Transcript
                    </span>
                    <span className="font-mono text-teal-700 dark:text-teal-300 font-semibold">00:48</span>
                  </div>
                  <div className="h-7 flex items-center gap-1 px-1">
                    {DEMO_WAVEFORM.map((h, i) => (
                      <div key={i} className="w-1.5 rounded-full bg-teal-500/80" style={{ height: `${h}%` }} />
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                    "Shifting n + 1 to n + 2 adds i = 6, changing output from 15 to 21."
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 1. The Problem & 2. Our Solution */}
      <section className="py-16 bg-white dark:bg-[#0B1526] border-y border-slate-200/70 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <motion.div {...fadeUp} className="tg-card p-7 border-l-4 border-l-orange-500">
            <span className="text-xs font-bold uppercase tracking-wider text-orange-600">01. The Problem</span>
            <h2 className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">
              Passing Unit Tests No Longer Proves Comprehension
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Students can submit syntactically valid, test-passing Python code generated by AI assistants or copied from
              peers without understanding loop bounds, edge conditions, or state updates. Traditional autograders only
              inspect final output—missing conceptual gaps until high-stakes exams.
            </p>
          </motion.div>

          <motion.div {...fadeUp} className="tg-card p-7 border-l-4 border-l-teal-600">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">02. Our Solution</span>
            <h2 className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">
              AST Mutations + Trace-Grounded Voice & Video Vivas
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              TraceGuard 2.0 parses each student's Python program into an AST, injects surgical 6-category behavioral
              mutations, traces execution safely in an isolated Pyodide Web Worker, and administers a 2-minute spoken
              or typed viva backed by verified runtime evidence.
            </p>
          </motion.div>
        </div>
      </section>

      {/* 3. How TraceGuard Works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">03. How TraceGuard Works</span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              Four-Stage Evidence Pipeline
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Every viva question and diagnostic report is anchored directly to deterministic AST transformations and live{' '}
              <code className="font-mono">sys.settrace</code> execution traces.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'AST Structural Parse',
                desc: 'Validates syntax and extracts functions, classes, loops, conditionals, variables, and imports.',
                icon: GitBranch,
              },
              {
                step: '02',
                title: '6-Category Mutations',
                desc: 'Applies Boundary Shifts, Comparison Changes, Loop-Bound Changes, Condition Inversions, Update Perturbations, and Accumulator Shifts.',
                icon: Code2,
              },
              {
                step: '03',
                title: 'Pyodide Worker Trace',
                desc: 'Executes original vs. mutated programs in a 1,500 ms sandboxed Web Worker using sys.settrace.',
                icon: Activity,
              },
              {
                step: '04',
                title: 'Voice/Video Viva & Report',
                desc: 'Filters salient divergences, runs a 3-question spoken or written viva, and generates an evidence-based TA report.',
                icon: FileCheck2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <motion.div key={item.step} {...fadeUp} className="tg-card p-6 hover:shadow-card-hover transition">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-400">STEP {item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-navy-900 dark:text-white">{item.title}</h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Core Features */}
      <section id="features" className="py-20 bg-white dark:bg-[#0B1526] border-y border-slate-200/70 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">04. Core Features</span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              Built for Rigorous Code Comprehension
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'True AST Transformations',
                desc: 'Uses Python AST node traversal across 6 semantic categories instead of brittle text regexes.',
                icon: Layers,
              },
              {
                title: 'Client-Side Pyodide Sandbox',
                desc: 'Untrusted student code never executes on the application server. Enforces 3,000 events & 1,500 ms timeout.',
                icon: Lock,
              },
              {
                title: 'Divergence & Saliency Filter',
                desc: 'Discards dead, equivalent, and monotonic counter mutations to isolate selective failures.',
                icon: Sparkles,
              },
              {
                title: '15-Program Sample Library',
                desc: 'Beginner, Intermediate, and Advanced Python programs with live Pyodide execution outputs.',
                icon: Terminal,
              },
              {
                title: 'Timed 3-Question Viva',
                desc: 'Tests Failure-Mode Prediction (60s), Input-Sensitivity Pinpoint (60s), and Causal Why Check (15s).',
                icon: Timer,
              },
              {
                title: 'Human-Centered TA Reports',
                desc: 'Categorizes outcomes as Verified, Concept Gap Identified, or Oral Spot-Check Recommended—never accusing students.',
                icon: Award,
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <motion.div key={f.title} {...fadeUp} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F1D32] p-6">
                  <Icon className="h-5 w-5 text-teal-600" />
                  <h3 className="mt-3 text-base font-bold text-navy-900 dark:text-white">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Voice and Video Viva */}
      <section className="py-20 bg-gradient-to-b from-[#EFF6FF] to-[#F4F8FC] dark:from-[#0B172A] dark:to-[#081222]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div {...fadeUp} className="lg:col-span-6 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">05. Voice & Video Viva</span>
            <h2 className="text-3xl font-extrabold text-navy-900 dark:text-white">
              Speak Your Reasoning Naturally—With Privacy by Design
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Students can answer viva questions orally using their microphone with real-time waveform feedback,
              MediaRecorder playback, and automatic speech-to-text transcription (with manual edit & audio upload fallback).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="tg-card p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white">
                  <Mic className="h-4 w-4 text-teal-600" />
                  Voice Viva Controls
                </div>
                <p className="text-xs text-slate-500">
                  Start, pause, resume, replay, delete, and review live speech transcripts before submitting.
                </p>
              </div>
              <div className="tg-card p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white">
                  <Video className="h-4 w-4 text-teal-600" />
                  Optional Camera Mode
                </div>
                <p className="text-xs text-slate-500">
                  Explicit opt-in only. Zero facial recognition, zero emotion inference, zero penalty for camera denial.
                </p>
              </div>
            </div>
          </motion.div>

          <motion.div {...fadeUp} className="lg:col-span-6 tg-card p-6 space-y-4 border-l-4 border-l-teal-600">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-navy-900 dark:text-white">Ethical Oral Assessment Commitments</span>
              <ShieldCheck className="h-5 w-5 text-teal-600" />
            </div>
            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              {[
                'Never activates microphone or camera without explicit user permission and visible REC indicators.',
                'Students can complete every viva via voice or text even if camera permission is declined.',
                'Never performs facial recognition or infers honesty, attention, or emotions from video.',
                'Private recordings are protected by JWT role/owner authorization and deletable anytime.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* 6. Student Benefits & 7. Teaching Assistant Benefits */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <motion.div id="for-students" {...fadeUp} className="tg-card p-8">
            <div className="inline-flex items-center gap-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 px-3 py-1 text-xs font-bold text-teal-700 dark:text-teal-300">
              <GraduationCap className="h-4 w-4" />
              06. Student Benefits
            </div>
            <h3 className="mt-4 text-2xl font-bold text-navy-900 dark:text-white">
              Build True Mental Models of Your Code
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {[
                'Visualize exactly how loops, variables, and branches execute line by line.',
                'Answer oral viva prompts naturally with your microphone or keyboard.',
                'Receive instant, constructive feedback on conceptual misunderstandings.',
                'Control your own audio/video recordings with transparent deletion controls.',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div id="for-educators" {...fadeUp} className="tg-card p-8">
            <div className="inline-flex items-center gap-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 px-3 py-1 text-xs font-bold text-sky-700 dark:text-sky-300">
              <Users className="h-4 w-4" />
              07. Teaching Assistant Benefits
            </div>
            <h3 className="mt-4 text-2xl font-bold text-navy-900 dark:text-white">
              Scale Oral Vivas Without Burning Out Staff
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {[
                'Prioritize office hours toward students flagged for Concept Gaps or Oral Spot-Checks.',
                'Inspect AST diffs, verified trace timelines, voice transcripts, and optional recordings in one view.',
                'Track cohort-wide conceptual gaps, voice vs. text usage, and export PDF reports.',
                'Keep human educators in full control with diagnostic—not punitive—signals.',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* 8. Technology Stack */}
      <section className="py-16 bg-white dark:bg-[#0B1526] border-y border-slate-200/70 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600">08. Technology Stack</span>
          <h2 className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
            Engineered for Safety, Speed, and Determinism
          </h2>
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { name: 'React + TypeScript', sub: 'Tailwind & Recharts' },
              { name: 'Monaco Editor', sub: 'Python IDE' },
              { name: 'Pyodide + Workers', sub: 'WASM Sandbox' },
              { name: 'Python AST + Trace', sub: 'sys.settrace Engine' },
              { name: 'MediaDevices + Speech', sub: 'Voice & Video Viva' },
              { name: 'FastAPI + SQLAlchemy', sub: 'JWT & SQLite' },
            ].map((tech) => (
              <div key={tech.name} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F1D32] p-4">
                <Cpu className="h-5 w-5 text-teal-600 mx-auto" />
                <div className="mt-2 text-xs font-bold text-navy-900 dark:text-white">{tech.name}</div>
                <div className="text-[11px] text-slate-500">{tech.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Call to Action */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="tg-card p-10 text-center bg-gradient-to-br from-navy-900 to-navy-800 text-white border-0">
            <BookOpen className="h-9 w-9 text-teal-400 mx-auto" />
            <h2 className="mt-4 text-3xl font-extrabold">Ready to Verify Real Code Understanding?</h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Launch the interactive TraceGuard 2.0 workspace using demo Student or Teaching Assistant credentials—no setup required.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3.5">
              <Link to="/auth?mode=login" className="tg-btn-primary px-6 py-3">
                Try Demo Accounts
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 px-6 py-3 text-sm font-semibold text-white transition"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1526] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="font-bold text-navy-900 dark:text-white">TraceGuard 2.0</span>
              <span className="ml-2 text-xs text-slate-500">Don't Just Test the Output. Verify the Understanding.</span>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Diagnostic Code Comprehension Platform • Isolated Browser Sandbox • Privacy-First Viva
          </div>
        </div>
      </footer>
    </div>
  );
}
