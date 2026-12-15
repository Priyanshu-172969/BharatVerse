import { AlertTriangle, RefreshCw } from 'lucide-react';

interface QueryErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function QueryErrorState({
  title = 'Unable to load archive records',
  message,
  onRetry,
}: QueryErrorStateProps) {
  return (
    <div
      role="alert"
      className="card-editorial flex flex-col items-start gap-4 border-terracotta/30 bg-terracotta/[0.06] p-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
        <div>
          <h3 className="font-heading text-lg font-medium text-ink">{title}</h3>
          <p className="mt-1 font-body text-sm text-ink-secondary">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary shrink-0 text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
