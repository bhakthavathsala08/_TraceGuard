# TraceGuard 2.0

> **"Don't Just Test the Output. Verify the Understanding."**

TraceGuard 2.0 is an AI-assisted code comprehension, camera-enabled, and voice-based automated viva assessment platform for computer science education.

## Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Tailwind CSS, Framer Motion, Lucide React, Monaco Editor, Recharts, `jsPDF`.
- **Voice & Camera Viva (`frontend/src/hooks/`, `frontend/src/components/`)**:
  - `navigator.mediaDevices.getUserMedia` + `MediaRecorder` + Web Audio API live waveform + Web Speech API live transcription (with audio upload and manual transcript correction fallback).
  - Strictly optional webcam preview with explicit consent, visible recording indicators, zero facial recognition/emotion inference, and student-controlled recording deletion.
- **Isolated Execution (`frontend/public/pyodide-worker.js`)**: Pyodide WebAssembly running inside a dedicated Web Worker with `sys.settrace`, restricted built-ins/imports, 3,000 traced event limit, and 1,500 ms hard timeout. Untrusted student code never executes on the application server.
- **Backend (`backend/`)**: FastAPI, SQLAlchemy ORM + SQLite (`traceguard.db`), PyJWT + PBKDF2-HMAC-SHA256 authentication with token revocation, 6-category Python AST mutation engine, divergence & saliency filter, deterministic evidence-grounded viva evaluator, private media storage, and analytics/reports.

## Running Locally

### 1. Backend (FastAPI)
```bash
cd TraceGuard/backend
python -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Vite + React)
```bash
cd TraceGuard/frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Demo Accounts
- **Student**: `student@traceguard.edu` / `Student123!`
- **Teaching Assistant (TA)**: `ta@traceguard.edu` / `TA123456!`

## Prototype-Only Notes
- Speech-to-text transcription uses the browser Web Speech API when supported (and optional offline `SpeechRecognition` for WAV uploads); manual transcript review/editing and deterministic evidence evaluation ensure full functionality without external cloud AI keys.
- Audio/video media uploads are stored locally under `backend/media_storage/` behind JWT ownership/TA access checks (suitable for single-node prototype deployment).
