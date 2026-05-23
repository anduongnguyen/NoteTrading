import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

interface ApiKeySectionProps {
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
}

/**
 * Input Claude API key. Mặc định masked (type=password); toggle eye để hiện rõ.
 * Empty string → lưu null vào DB (signal là "chưa cấu hình").
 *
 * TODO V2: chuyển sang Tauri secure store thay vì SQLite text column (per CLAUDE.md).
 */
export function ApiKeySection({ value, onChange, disabled }: ApiKeySectionProps) {
  const [revealed, setRevealed] = useState(false);
  const isSet = value !== null && value !== '';

  return (
    <section>
      <h2 className="mb-1 text-label font-medium text-ink">Claude API key</h2>
      <p className="mb-2 text-[11px] text-ink-tertiary">
        Tùy chọn. Dùng cho phân tích AI ở V2.{' '}
        <a
          href="https://console.anthropic.com/settings/keys"
          target="_blank"
          rel="noreferrer"
          className="text-info hover:underline focus-visible:outline-none focus-visible:underline"
        >
          Cách lấy API key →
        </a>
      </p>
      <div className="flex items-stretch gap-2">
        <div className="relative flex-1">
          <input
            id="claude-api-key"
            type={revealed ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-..."
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
            disabled={disabled}
            className="h-11 w-full rounded-md border border-border bg-surface pl-3 pr-10 font-mono text-[13px] text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          />
          <button
            type="button"
            aria-label={revealed ? 'Ẩn API key' : 'Hiện API key'}
            onClick={() => setRevealed((r) => !r)}
            disabled={disabled}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-tertiary hover:bg-surface-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          >
            {revealed ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[11px] text-ink-tertiary">
        {isSet
          ? 'API key đã lưu cục bộ trong app — không upload server.'
          : 'Chưa cấu hình. App vẫn dùng được không có AI.'}
      </p>
    </section>
  );
}
