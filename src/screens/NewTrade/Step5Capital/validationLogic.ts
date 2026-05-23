import { riskAmount, rrRatio } from '@/lib/trading/calc';

export interface Warning {
  severity: 'amber' | 'red';
  /** Nếu true → block submit. */
  blocking: boolean;
  message: string;
}

const HIGH_SL_THRESHOLD = 5; // % SL được coi là "cao"
const RISK_CAPITAL_LIMIT = 0.1; // 10% — quá ngưỡng này thì block

/**
 * Tính các cảnh báo dựa trên .claude/rules/trading-logic.md.
 * Trả về mảng trống nếu không có gì cần cảnh báo.
 */
export function computeWarnings(
  slPct: number | null,
  tpPct: number | null,
  currentCapital: number | null,
): Warning[] {
  const ws: Warning[] = [];
  if (slPct === null || currentCapital === null) return ws;

  const risk = riskAmount(currentCapital, slPct);

  // BLOCKING (red): không đủ vốn — ưu tiên cao nhất
  if (risk > currentCapital) {
    ws.push({
      severity: 'red',
      blocking: true,
      message: 'Không đủ vốn cho rủi ro này.',
    });
  } else if (risk > currentCapital * RISK_CAPITAL_LIMIT) {
    // BLOCKING (red): rủi ro > 10% capital
    ws.push({
      severity: 'red',
      blocking: true,
      message: 'Rủi ro > 10% capital là rất nguy hiểm.',
    });
  }

  // AMBER: SL > 5%
  if (slPct > HIGH_SL_THRESHOLD) {
    ws.push({
      severity: 'amber',
      blocking: false,
      message: 'Rủi ro cao (SL > 5%), bạn có chắc không?',
    });
  }

  if (tpPct !== null && tpPct > 0) {
    if (slPct === tpPct) {
      ws.push({
        severity: 'amber',
        blocking: false,
        message: 'SL và TP bằng nhau, R:R = 1.',
      });
    } else {
      const rr = rrRatio(slPct, tpPct);
      if (rr < 1) {
        ws.push({
          severity: 'amber',
          blocking: false,
          message: 'R:R < 1 — lệnh này thắng vẫn lỗ về kỳ vọng.',
        });
      }
    }
  }

  return ws;
}

/** True nếu có ít nhất 1 warning blocking. Step 5 dùng để disable nút Lưu lệnh. */
export function hasBlocking(warnings: Warning[]): boolean {
  return warnings.some((w) => w.blocking);
}
