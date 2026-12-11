import { useCallback, useEffect, useState } from 'react';

export function useTimer(initialSeconds: number, active: boolean) {
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setTimeLeft(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setElapsed((e) => e + 1);
      setTimeLeft((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const resetQuestionTimer = useCallback((seconds: number) => {
    setTimeLeft(seconds);
  }, []);

  return { timeLeft, elapsed, resetQuestionTimer };
}
