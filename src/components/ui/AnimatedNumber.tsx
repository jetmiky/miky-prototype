'use client';

import { useEffect, useState } from 'react';

const animatedOnceIds = new Set<string>();

interface AnimatedNumberProps {
  id: string;
  value: number;
  format: (value: number) => string;
  durationMs?: number;
}

/**
 * Animates a numeric value from 0 on first page load only, respecting reduced motion.
 */
export function AnimatedNumber({
  id,
  value,
  format,
  durationMs = 700,
}: AnimatedNumberProps) {
  const [animatedValue, setAnimatedValue] = useState<number | null>(null);

  useEffect(() => {
    if (animatedOnceIds.has(id)) {
      return;
    }
    animatedOnceIds.add(id);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || value === 0) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    function step(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (progress < 1) {
        setAnimatedValue(value * eased);
        rafId = requestAnimationFrame(step);
      } else {
        setAnimatedValue(null);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, id, value]);

  return <>{format(animatedValue ?? value)}</>;
}
