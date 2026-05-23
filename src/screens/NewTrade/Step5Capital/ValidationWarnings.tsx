import { AlertTriangle } from 'lucide-react';
import type { Warning } from './validationLogic';

interface ValidationWarningsProps {
  warnings: Warning[];
}

/** Render list cảnh báo từ `computeWarnings()`. Mỗi warning là 1 row với icon + text. */
export function ValidationWarnings({ warnings }: ValidationWarningsProps) {
  if (warnings.length === 0) return null;
  return (
    <div className="space-y-2">
      {warnings.map((w, i) => {
        const bgClass = w.severity === 'red' ? 'bg-bearish-bg' : 'bg-warning-bg';
        const textClass = w.severity === 'red' ? 'text-bearish' : 'text-warning';
        return (
          <div
            key={i}
            role="alert"
            className={`flex gap-2.5 rounded-md px-3 py-2.5 ${bgClass}`}
          >
            <AlertTriangle
              size={16}
              className={`mt-0.5 shrink-0 ${textClass}`}
              aria-hidden
            />
            <p className={`text-[13px] leading-relaxed ${textClass}`}>{w.message}</p>
          </div>
        );
      })}
    </div>
  );
}
