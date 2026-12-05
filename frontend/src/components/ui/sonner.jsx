import { Toaster as Sonner } from 'sonner';

const Toaster = ({ ...props }) => (
  <Sonner
    theme="light"
    className="toaster group"
    toastOptions={{
      classNames: {
        toast: 'group toast bg-white text-slate-900 border border-slate-200 shadow-lg rounded-xl',
        description: 'text-slate-500',
        actionButton: 'bg-blue-600 text-white rounded-md px-2.5 py-1 text-xs font-medium',
        cancelButton: 'bg-slate-100 text-slate-600 rounded-md px-2.5 py-1 text-xs font-medium',
      },
    }}
    {...props}
  />
);

export { Toaster };
