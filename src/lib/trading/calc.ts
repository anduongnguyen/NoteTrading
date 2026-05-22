/**
 * Logic tính toán cốt lõi cho lệnh giao dịch.
 *
 * Mọi phép tính liên quan đến tiền dùng `decimal.js` để tránh sai số dấu phẩy động
 * (vd: 0.1 + 0.2 !== 0.3). Sai số làm trader ra quyết định sai → mất tiền thật.
 *
 * Tham chiếu: .claude/rules/trading-logic.md
 */
import Decimal from 'decimal.js';

/**
 * Số tiền rủi ro nếu lệnh chạm SL.
 * @param capital Vốn lúc vào lệnh
 * @param slPct   % cắt lỗ (vd: 2 nghĩa là 2%)
 * @returns capital * slPct / 100
 */
export function riskAmount(capital: number, slPct: number): number {
  return new Decimal(capital).mul(slPct).div(100).toNumber();
}

/**
 * Số tiền lợi nhuận kỳ vọng nếu lệnh chạm TP.
 * @param capital Vốn lúc vào lệnh
 * @param tpPct   % chốt lời (vd: 5 nghĩa là 5%)
 * @returns capital * tpPct / 100
 */
export function profitAmount(capital: number, tpPct: number): number {
  return new Decimal(capital).mul(tpPct).div(100).toNumber();
}

/**
 * Tỷ lệ Risk:Reward = tpPct / slPct.
 * Ví dụ SL 2%, TP 5% → 2.5 (đọc là "1 : 2.5").
 * @throws nếu slPct <= 0 (không thể chia cho 0).
 */
export function rrRatio(slPct: number, tpPct: number): number {
  if (slPct <= 0) {
    throw new Error('slPct phải lớn hơn 0 để tính R:R');
  }
  return new Decimal(tpPct).div(slPct).toNumber();
}

/**
 * Định dạng R:R để hiển thị, làm tròn 1 chữ số thập phân.
 * Ví dụ: formatRR(2, 5) → "1 : 2.5"
 */
export function formatRR(slPct: number, tpPct: number): string {
  const ratio = new Decimal(rrRatio(slPct, tpPct)).toDecimalPlaces(1);
  return `1 : ${ratio.toString()}`;
}
