/** Các mức rủi ro mặc định mỗi lệnh (%). */
const RISK_OPTIONS = [0.5, 1, 2, 3];

interface RiskSelectorProps {
  selected: number;
  onSelect: (riskPct: number) => void;
}

/** Lưới 4 cột chọn % rủi ro mặc định mỗi lệnh. */
export function RiskSelector({ selected, onSelect }: RiskSelectorProps) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-2">
      {RISK_OPTIONS.map((risk) => {
        const active = selected === risk;
        return (
          <button
            key={risk}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(risk)}
            className={`h-12 rounded-md border text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
              active
                ? 'border-ink bg-surface-secondary font-medium text-ink'
                : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
            }`}
          >
            {risk}%
          </button>
        );
      })}
    </div>
  );
}
