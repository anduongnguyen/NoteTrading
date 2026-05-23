import Decimal from 'decimal.js';
import type { CapitalTransaction, Trade, TradingStyle } from '@/types/db';

/**
 * Stats calculation — pure functions, không phụ thuộc DB/UI.
 * Mọi phép tính dùng decimal.js để tránh sai số floating point.
 *
 * Tham chiếu: .claude/rules/trading-logic.md (Win rate, Expectancy, Profit factor)
 */

export interface OverallStats {
  totalTrades: number;
  open: number;
  wins: number;
  losses: number;
  breakeven: number;
  canceled: number;
  /** wins + losses (loại BREAKEVEN/CANCELED/OPEN). */
  decided: number;
  /** % thắng — null khi decided=0. */
  winRate: number | null;
  /** Trung bình tiền thắng (dương). null khi không có lệnh thắng. */
  avgWin: number | null;
  /** Trung bình tiền thua (giá trị tuyệt đối, dương). null khi không có lệnh thua. */
  avgLoss: number | null;
  /** Tổng P&L tất cả lệnh đã đóng (WIN+LOSS+BREAKEVEN). */
  totalPnl: number;
  /**
   * Expectancy = (winRate × avgWin) - ((1-winRate) × avgLoss).
   * null khi decided=0 (chưa có lệnh đóng).
   */
  expectancy: number | null;
  /**
   * Profit factor = totalWinAmount / |totalLossAmount|.
   * null khi không đủ data; Infinity khi có thắng nhưng KHÔNG có thua → UI render là "∞".
   */
  profitFactor: number | null;
  /** R:R trung bình của lệnh BUY/SELL có đủ SL/TP. null nếu không có lệnh nào. */
  avgRR: number | null;
}

export interface StyleStats {
  style: TradingStyle;
  total: number;
  wins: number;
  losses: number;
  decided: number;
  winRate: number | null;
  totalPnl: number;
}

export interface SymbolStats {
  symbol: string;
  total: number;
  wins: number;
  losses: number;
  decided: number;
  winRate: number | null;
  totalPnl: number;
}

export interface EquityPoint {
  /** Unix timestamp ms — thời điểm xảy ra event (deposit/withdraw/trade close). */
  date: number;
  /** Vốn tích lũy sau event này. */
  capital: number;
  /** Loại event để tooltip hiển thị. */
  kind: 'deposit' | 'withdraw' | 'trade';
  /** Lượng thay đổi tại event (deposit +X, withdraw -X, trade pnl ±). */
  delta: number;
}

/** Trade đã đóng có pnl_amount. Type guard. */
function isDecided(trade: Trade): boolean {
  return trade.status === 'WIN' || trade.status === 'LOSS' || trade.status === 'BREAKEVEN';
}

/**
 * Tính stats tổng hợp cho 1 nhóm trades.
 * Caller chịu trách nhiệm filter theo period trước khi gọi.
 */
export function overallStats(trades: Trade[]): OverallStats {
  let open = 0;
  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let canceled = 0;
  let totalWinAmount = new Decimal(0);
  let totalLossAmount = new Decimal(0); // tích lũy dương (|loss|)
  let totalPnl = new Decimal(0);
  let rrSum = new Decimal(0);
  let rrCount = 0;

  for (const t of trades) {
    switch (t.status) {
      case 'OPEN':
        open++;
        break;
      case 'WIN':
        wins++;
        break;
      case 'LOSS':
        losses++;
        break;
      case 'BREAKEVEN':
        breakeven++;
        break;
      case 'CANCELED':
        canceled++;
        break;
    }
    if (isDecided(t) && t.pnl_amount !== null) {
      totalPnl = totalPnl.plus(t.pnl_amount);
      if (t.pnl_amount > 0) {
        totalWinAmount = totalWinAmount.plus(t.pnl_amount);
      } else if (t.pnl_amount < 0) {
        totalLossAmount = totalLossAmount.plus(Math.abs(t.pnl_amount));
      }
    }
    if (t.decision !== 'SKIP' && t.sl_pct !== null && t.tp_pct !== null && t.sl_pct > 0) {
      rrSum = rrSum.plus(new Decimal(t.tp_pct).div(t.sl_pct));
      rrCount++;
    }
  }

  const decided = wins + losses;
  const winRate = decided > 0 ? new Decimal(wins).div(decided).mul(100).toNumber() : null;
  const avgWin = wins > 0 ? totalWinAmount.div(wins).toNumber() : null;
  const avgLoss = losses > 0 ? totalLossAmount.div(losses).toNumber() : null;
  const avgRR = rrCount > 0 ? rrSum.div(rrCount).toNumber() : null;

  let expectancy: number | null = null;
  if (decided > 0) {
    const wr = new Decimal(winRate ?? 0).div(100);
    const lr = new Decimal(1).minus(wr);
    const aw = new Decimal(avgWin ?? 0);
    const al = new Decimal(avgLoss ?? 0);
    expectancy = wr.mul(aw).minus(lr.mul(al)).toNumber();
  }

  let profitFactor: number | null = null;
  if (decided > 0) {
    if (totalLossAmount.isZero()) {
      profitFactor = totalWinAmount.isZero() ? null : Number.POSITIVE_INFINITY;
    } else {
      profitFactor = totalWinAmount.div(totalLossAmount).toNumber();
    }
  }

  return {
    totalTrades: trades.length,
    open,
    wins,
    losses,
    breakeven,
    canceled,
    decided,
    winRate,
    avgWin,
    avgLoss,
    totalPnl: totalPnl.toNumber(),
    expectancy,
    profitFactor,
    avgRR,
  };
}

/** Nhóm theo style → stats. Loại trừ style nào không có trade nào. */
export function groupByStyle(trades: Trade[]): StyleStats[] {
  const map = new Map<TradingStyle, Trade[]>();
  for (const t of trades) {
    const arr = map.get(t.style) ?? [];
    arr.push(t);
    map.set(t.style, arr);
  }
  const result: StyleStats[] = [];
  for (const [style, list] of map) {
    const s = overallStats(list);
    result.push({
      style,
      total: list.length,
      wins: s.wins,
      losses: s.losses,
      decided: s.decided,
      winRate: s.winRate,
      totalPnl: s.totalPnl,
    });
  }
  // Sort theo decided DESC (style có nhiều lệnh quyết định lên đầu).
  return result.sort((a, b) => b.decided - a.decided);
}

/** Nhóm theo symbol → stats. Top N theo decided (mặc định 10). */
export function groupBySymbol(trades: Trade[], topN = 10): SymbolStats[] {
  const map = new Map<string, Trade[]>();
  for (const t of trades) {
    const arr = map.get(t.symbol) ?? [];
    arr.push(t);
    map.set(t.symbol, arr);
  }
  const result: SymbolStats[] = [];
  for (const [symbol, list] of map) {
    const s = overallStats(list);
    result.push({
      symbol,
      total: list.length,
      wins: s.wins,
      losses: s.losses,
      decided: s.decided,
      winRate: s.winRate,
      totalPnl: s.totalPnl,
    });
  }
  return result.sort((a, b) => b.decided - a.decided).slice(0, topN);
}

/**
 * Tạo equity curve từ transactions + closed trades, sort theo timestamp.
 * Point đầu = 0 (trước mọi event); sau đó mỗi event làm capital tăng/giảm.
 *
 * Nếu `from`/`to` truyền vào → chỉ trả các point trong khoảng (vẫn dùng cumulative
 * từ trước period để giữ chính xác value).
 */
export function equityCurve(
  transactions: CapitalTransaction[],
  trades: Trade[],
  from?: number,
  to?: number,
): EquityPoint[] {
  interface Event {
    date: number;
    kind: 'deposit' | 'withdraw' | 'trade';
    delta: number;
  }
  const events: Event[] = [];
  for (const tx of transactions) {
    events.push({
      date: tx.occurred_at,
      kind: tx.type === 'deposit' ? 'deposit' : 'withdraw',
      delta: tx.type === 'deposit' ? tx.amount : -tx.amount,
    });
  }
  for (const t of trades) {
    if (isDecided(t) && t.closed_at !== null && t.pnl_amount !== null) {
      events.push({ date: t.closed_at, kind: 'trade', delta: t.pnl_amount });
    }
  }
  events.sort((a, b) => a.date - b.date);

  const points: EquityPoint[] = [];
  let capital = new Decimal(0);
  for (const e of events) {
    capital = capital.plus(e.delta);
    const cap = capital.toNumber();
    const inRange =
      (from === undefined || e.date >= from) && (to === undefined || e.date <= to);
    if (inRange) {
      points.push({ date: e.date, capital: cap, kind: e.kind, delta: e.delta });
    }
  }
  return points;
}

/** Lọc trade theo period (closed_at hoặc created_at fallback). */
export function filterByPeriod(trades: Trade[], from?: number, to?: number): Trade[] {
  if (from === undefined && to === undefined) return trades;
  return trades.filter((t) => {
    // Lệnh đóng → dùng closed_at; lệnh mở → dùng created_at
    const ts = t.closed_at ?? t.created_at;
    if (from !== undefined && ts < from) return false;
    if (to !== undefined && ts > to) return false;
    return true;
  });
}
