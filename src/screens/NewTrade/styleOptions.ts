import type { TradingStyle } from '@/types/db';

/** Một lựa chọn phong cách giao dịch để render thành card. */
export interface StyleOption {
  value: TradingStyle;
  label: string;
  description: string;
}

/**
 * Danh sách phong cách hiển thị ở Step 1.
 * Dùng chung được cho các step/screen khác (lịch sử filter theo style,
 * thống kê win rate theo style...).
 */
export const TRADING_STYLES: StyleOption[] = [
  {
    value: 'SMC',
    label: 'SMC — Smart Money Concept',
    description: 'Order block, liquidity, BOS, CHoCH',
  },
  {
    value: 'ICT',
    label: 'ICT — Inner Circle Trader',
    description: 'FVG, killzone, optimal trade entry',
  },
  {
    value: 'PRICE_ACTION',
    label: 'Price Action',
    description: 'Nến, mô hình, hỗ trợ kháng cự',
  },
  {
    value: 'INDICATOR',
    label: 'Chỉ báo kỹ thuật',
    description: 'RSI, MACD, MA, Bollinger...',
  },
  {
    value: 'MIXED',
    label: 'Kết hợp / Khác',
    description: 'Ghi chú phương pháp của riêng bạn',
  },
];
