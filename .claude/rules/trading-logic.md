---
description: Logic tính toán SL, TP, R:R, vốn, P&L
paths: src/lib/trading/**/*.ts, src/lib/calc/**/*.ts
---

# Trading Logic Rules

## Quan trọng: chính xác là ưu tiên #1

Mọi tính toán liên quan đến tiền PHẢI có unit test. Sai số làm trader đưa quyết định sai → mất tiền thật.

## Money handling

- **KHÔNG dùng `number` cho tiền** trong tính toán nội bộ — dùng `decimal.js` hoặc `big.js`
- Hiển thị thì format với `Intl.NumberFormat` theo currency
- Lưu DB: REAL nhưng chỉ làm tròn ở **biên** (lúc đọc/ghi), tính toán dùng decimal lib

```ts
import Decimal from 'decimal.js';

// SAI
const pnl = capital * slPct / 100;  // 0.1 + 0.2 issue

// ĐÚNG
const pnl = new Decimal(capital).mul(slPct).div(100).toNumber();
```

## Công thức core

### Số tiền rủi ro

```ts
riskAmount = capital * (slPct / 100)
```

### Số tiền lợi nhuận kỳ vọng

```ts
profitAmount = capital * (tpPct / 100)
```

### Risk:Reward ratio

```ts
rr = tpPct / slPct
// Hiển thị: "1 : 2.5" (làm tròn 1 chữ số thập phân)
```

### Vốn sau lệnh

```ts
// Nếu THẮNG
capitalAfterWin = capital * (1 + tpPct / 100)

// Nếu THUA
capitalAfterLoss = capital * (1 - slPct / 100)

// Thực tế (status = WIN/LOSS):
capitalAfterTrade = capital + pnlAmount
```

### Vốn hiện tại (dòng tiền)

```ts
currentCapital =
  SUM(capital_transactions WHERE type='deposit')
  - SUM(capital_transactions WHERE type='withdraw')
  + SUM(trades.pnl_amount WHERE status IN ('WIN','LOSS','BREAKEVEN'))
```

### Win rate

```ts
winRate = (wins / (wins + losses)) * 100
// Loại trừ: OPEN, CANCELED, BREAKEVEN
```

### Drawdown

```ts
// Peak-to-trough trong khoảng thời gian
drawdown = (peak - current) / peak * 100
```

## Validation rules

### Khi user nhập SL/TP

- SL phải > 0 và < 100
- TP phải > 0 và < 100
- **Cảnh báo** (không block) nếu:
  - SL > 5% → "Rủi ro cao, bạn có chắc không?"
  - R:R < 1 → "Tỷ lệ R:R nhỏ hơn 1, lệnh này thắng vẫn lỗ về kỳ vọng"
  - SL = TP → "SL và TP bằng nhau, R:R = 1, có chắc không?"
- **Block** nếu:
  - riskAmount > currentCapital → không đủ vốn
  - riskAmount > 10% capital → "Rủi ro > 10% là quá nguy hiểm" (force confirm 2 lần)

### Khi nhập vốn

- Deposit/withdraw amount > 0
- Withdraw không vượt quá current capital
- Cảnh báo nếu withdraw > 50% vốn

## Quy tắc đồng thuận đa khung

Logic này hiển thị gợi ý ở Step 3:

```ts
function getMultiTimeframeAdvice(h4: Trend, h1: Trend, m15: Trend): Advice {
  const trends = [h4, h1, m15];
  const ups = trends.filter(t => t === 'UP').length;
  const downs = trends.filter(t => t === 'DOWN').length;

  if (ups === 3) return { suggest: 'BUY', strength: 'STRONG', note: 'Tất cả khung đều tăng' };
  if (downs === 3) return { suggest: 'SELL', strength: 'STRONG', note: 'Tất cả khung đều giảm' };
  if (ups === 2) return { suggest: 'BUY', strength: 'MEDIUM', note: '2/3 khung tăng' };
  if (downs === 2) return { suggest: 'SELL', strength: 'MEDIUM', note: '2/3 khung giảm' };
  return { suggest: 'WAIT', strength: 'WEAK', note: 'Tín hiệu không rõ ràng' };
}
```

LƯU Ý: Đây là gợi ý, KHÔNG ép buộc. User có thể vào ngược trend nếu có lý do (mean reversion, news...).

## Đóng lệnh

Khi user đóng lệnh (status từ OPEN → WIN/LOSS):

1. User nhập `pnl_pct` thực tế (có thể khác `tp_pct`/`sl_pct` nếu đóng sớm)
2. Tự động tính `pnl_amount = capital_at_entry * pnl_pct / 100`
3. Hỏi `close_note` (tùy chọn nhưng khuyến khích)
4. Cập nhật `closed_at = now()`

## Thống kê

### Expectancy

```ts
expectancy = (winRate * avgWin) - ((1 - winRate) * avgLoss)
// Dương = chiến lược có lợi nhuận kỳ vọng dương
```

### Profit factor

```ts
profitFactor = totalWinAmount / totalLossAmount
// >1 = có lãi, <1 = lỗ, >2 = rất tốt
```

### Sharpe-like ratio (đơn giản)

```ts
sharpe = avgDailyPnl / stdDevDailyPnl
```

## Unit test bắt buộc

File `src/lib/trading/calc.test.ts` phải cover:

- Tính riskAmount với decimal nhỏ (0.1%, 0.01%)
- R:R với SL = TP (= 1.0)
- Vốn sau N lệnh thắng liên tiếp (compound)
- Drawdown khi có nạp/rút giữa chừng
- Win rate khi có lệnh BREAKEVEN
- Currency formatting cho USD, VND, EUR
