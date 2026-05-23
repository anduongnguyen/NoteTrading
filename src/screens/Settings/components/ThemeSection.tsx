import { Monitor, Moon, Sun } from 'lucide-react';
import type { Theme } from '@/types/db';

interface ThemeSectionProps {
  value: Theme;
  onChange: (next: Theme) => void;
  disabled?: boolean;
}

const OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Sáng', icon: <Sun size={14} aria-hidden /> },
  { value: 'dark', label: 'Tối', icon: <Moon size={14} aria-hidden /> },
  { value: 'auto', label: 'Theo hệ thống', icon: <Monitor size={14} aria-hidden /> },
];

/**
 * Section chọn theme — UI có sẵn 3 option để khi V2 thực sự render được dark mode
 * thì chỉ cần connect Tailwind dark class. V1 lưu vào DB nhưng chưa thay đổi giao diện.
 */
export function ThemeSection({ value, onChange, disabled }: ThemeSectionProps) {
  return (
    <section>
      <h2 className="mb-1 text-label font-medium text-ink">Giao diện</h2>
      <p className="mb-2 text-[11px] text-ink-tertiary">
        Lưu lựa chọn của bạn. Dark mode sẽ thực sự bật ở V2.
      </p>
      <div role="radiogroup" aria-label="Giao diện" className="grid grid-cols-3 gap-2">
        {OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-md border text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40 ${
                active
                  ? 'border-ink bg-surface-secondary text-ink'
                  : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
              }`}
            >
              {opt.icon}
              {opt.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
