import type { Currency } from '@/types/db';

/** Cấu hình hiển thị/format cho từng loại tiền tệ. */
export interface CurrencyConfig {
  symbol: string;
  locale: string;
  fractionDigits: number;
}

export const CURRENCY_CONFIG: Record<Currency, CurrencyConfig> = {
  USD: { symbol: '$', locale: 'en-US', fractionDigits: 2 },
  EUR: { symbol: '€', locale: 'en-US', fractionDigits: 2 },
  VND: { symbol: '₫', locale: 'vi-VN', fractionDigits: 0 },
};

/** Format đầy đủ — dùng khi blur hoặc chọn quick amount: "1,000.00" (USD) / "1.000" (VND). */
export function formatAmount(amount: number, config: CurrencyConfig): string {
  return amount.toLocaleString(config.locale, {
    minimumFractionDigits: config.fractionDigits,
    maximumFractionDigits: config.fractionDigits,
  });
}

/**
 * Format khi đang gõ: thêm dấu phân tách nghìn nhưng KHÔNG ép phần thập phân,
 * để user còn xóa/sửa thoải mái. Xử lý riêng locale không có thập phân (VND)
 * vì 'vi-VN' dùng '.' làm dấu phân tách nghìn — gây xung đột nếu coi '.' là decimal.
 */
export function formatWhileTyping(input: string, config: CurrencyConfig): string {
  if (config.fractionDigits === 0) {
    // VND: chỉ giữ digit, format thousand separator theo locale.
    const digits = input.replace(/\D/g, '');
    if (digits === '') return '';
    return Number.parseInt(digits, 10).toLocaleString(config.locale);
  }

  // USD/EUR: giữ digit + tối đa 1 dấu chấm.
  let cleaned = input.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  if (cleaned === '') return '';

  const [intPart, fracPart] = cleaned.split('.');
  const intFormatted =
    intPart === '' ? '' : Number.parseInt(intPart, 10).toLocaleString(config.locale);

  if (fracPart === undefined) return intFormatted;
  return `${intFormatted}.${fracPart.slice(0, config.fractionDigits)}`;
}

/** Tách số từ chuỗi hiển thị (đã có dấu phân tách nghìn theo locale). */
export function parseAmount(display: string, config: CurrencyConfig): number | null {
  if (config.fractionDigits === 0) {
    // VND: dấu '.' trong displayValue là phân tách nghìn → bỏ hết.
    const digits = display.replace(/\D/g, '');
    if (digits === '') return null;
    const num = Number.parseInt(digits, 10);
    return Number.isFinite(num) ? num : null;
  }
  // USD/EUR: bỏ dấu phẩy phân tách nghìn, giữ digit + dấu chấm.
  const cleaned = display.replace(/[^0-9.]/g, '');
  if (cleaned === '' || cleaned === '.') return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

/** Format ngày: DD/MM/YYYY (theo local timezone). */
export function formatDate(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/** Format ngày giờ ngắn: DD/MM HH:mm. */
export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const HH = String(d.getHours()).padStart(2, '0');
  const MM = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${HH}:${MM}`;
}

/** Format ngày giờ đầy đủ: DD/MM/YYYY HH:mm. */
export function formatDateTimeLong(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const HH = String(d.getHours()).padStart(2, '0');
  const MM = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${HH}:${MM}`;
}
