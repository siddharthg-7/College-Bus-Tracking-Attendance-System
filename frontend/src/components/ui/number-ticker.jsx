import { useEffect, useRef, useState } from 'react';

/**
 * Magic UI-style NumberTicker: smoothly animates numeric changes with tabular numerals.
 */
export function NumberTicker({ value = 0, className = '' }) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(numericTarget);
  const prevRef = useRef(numericTarget);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = numericTarget;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    const duration = 350;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
}
