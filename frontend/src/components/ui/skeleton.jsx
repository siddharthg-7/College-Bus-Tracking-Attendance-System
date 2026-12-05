import { cn } from '@/services/utils';

function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-slate-200/75', className)}
      {...props}
    />
  );
}

export { Skeleton };
