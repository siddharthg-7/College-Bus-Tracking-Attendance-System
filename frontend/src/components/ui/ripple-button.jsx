import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/services/utils';

/**
 * Magic UI-style RippleButton: subtle click ripple over standard shadcn Button.
 */
export function RippleButton({ onClick, className, children, ...props }) {
  const [ripple, setRipple] = useState(null);

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      key: Date.now(),
    });
    if (onClick) onClick(e);
  };

  return (
    <Button
      onClick={handleClick}
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      {children}
      {ripple && (
        <span
          key={ripple.key}
          className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-400/25 animate-ping"
          style={{ left: ripple.x, top: ripple.y }}
          onAnimationEnd={() => setRipple(null)}
        />
      )}
    </Button>
  );
}
