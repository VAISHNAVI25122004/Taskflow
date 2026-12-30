import { Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-slate-600'
    : 'inline-flex items-center gap-2 text-sm text-slate-600';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <Loader2 className={fullScreen ? 'h-7 w-7 animate-spin text-indigo-600' : 'h-4 w-4 animate-spin'} />
      {label && <span className={fullScreen ? 'mt-3 text-sm font-medium' : ''}>{label}</span>}
    </div>
  );
}

export default Spinner;
