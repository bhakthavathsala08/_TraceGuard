import React from 'react';

interface WaveformProps {
  bars: number[];
  active: boolean;
  paused?: boolean;
  heightClass?: string;
}

export function Waveform({ bars, active, paused = false, heightClass = 'h-12' }: WaveformProps) {
  return (
    <div
      className={`flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1628] px-3 py-2 ${heightClass}`}
      aria-label="Live microphone waveform"
    >
      {bars.map((val, idx) => {
        const pct = active && !paused ? Math.max(12, val) : 12;
        return (
          <div
            key={idx}
            className={`w-1.5 rounded-full transition-all duration-75 ${
              active && !paused
                ? 'bg-gradient-to-t from-teal-600 to-emerald-400'
                : paused
                  ? 'bg-amber-400/70'
                  : 'bg-slate-300 dark:bg-slate-700'
            }`}
            style={{ height: `${pct}%` }}
          />
        );
      })}
    </div>
  );
}
