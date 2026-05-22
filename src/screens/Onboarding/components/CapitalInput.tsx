interface CapitalInputProps {
  value: string;
  currencySymbol: string;
  error: string | null;
  warning: string | null;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/** Ô nhập số vốn — số lớn căn giữa, prefix ký hiệu tiền tệ bên trái. */
export function CapitalInput({
  value,
  currencySymbol,
  error,
  warning,
  onChange,
  onBlur,
}: CapitalInputProps) {
  const hasError = error !== null;

  return (
    <div>
      <label
        htmlFor="capital-input"
        className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
      >
        Số vốn ban đầu
      </label>
      <div
        className={`flex items-center gap-1.5 rounded-md border bg-surface px-4 ${
          hasError ? 'border-bearish' : 'border-border focus-within:border-ink'
        }`}
      >
        <span className="text-[22px] font-medium text-ink-tertiary" aria-hidden>
          {currencySymbol}
        </span>
        <input
          id="capital-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className="h-14 w-full bg-transparent text-center font-mono text-[22px] font-medium text-ink outline-none placeholder:text-ink-tertiary"
        />
      </div>
      {hasError && <p className="mt-1.5 text-label text-bearish">{error}</p>}
      {!hasError && warning && <p className="mt-1.5 text-label text-warning">{warning}</p>}
    </div>
  );
}
