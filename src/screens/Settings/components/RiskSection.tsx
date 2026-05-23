interface RiskSectionProps {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}

const PRESETS = [0.5, 1, 2, 3];

/**
 * Section chọn rủi ro mặc định mỗi lệnh. 4 preset chip + input số tùy chỉnh.
 * Giá trị clamp [0.1, 50] khi user nhập custom.
 */
export function RiskSection({ value, onChange, disabled }: RiskSectionProps) {
  const isPreset = PRESETS.includes(value);

  const handleCustomChange = (raw: string) => {
    const num = Number.parseFloat(raw);
    if (Number.isFinite(num) && num > 0 && num <= 50) {
      onChange(num);
    }
  };

  return (
    <section>
      <h2 className="mb-1 text-label font-medium text-ink">Rủi ro mặc định / lệnh</h2>
      <p className="mb-2 text-[11px] text-ink-tertiary">
        Dùng làm gợi ý ở Step 5. Mỗi lệnh có thể nhập SL khác.
      </p>
      <div role="radiogroup" aria-label="Rủi ro mặc định" className="grid grid-cols-5 gap-2">
        {PRESETS.map((p) => {
          const active = isPreset && value === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(p)}
              className={`h-10 rounded-md border text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40 ${
                active
                  ? 'border-ink bg-surface-secondary text-ink'
                  : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
              }`}
            >
              {p}%
            </button>
          );
        })}
        <div
          className={`flex items-center gap-1 rounded-md border bg-surface px-2 ${
            !isPreset ? 'border-ink' : 'border-border'
          }`}
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0.1"
            max="50"
            aria-label="Rủi ro tùy chỉnh"
            value={isPreset ? '' : value}
            onChange={(e) => handleCustomChange(e.target.value)}
            placeholder="Khác"
            disabled={disabled}
            className="h-9 w-full bg-transparent text-center font-mono text-label text-ink outline-none placeholder:text-ink-tertiary disabled:opacity-40"
          />
          <span className="text-[11px] text-ink-tertiary">%</span>
        </div>
      </div>
    </section>
  );
}
