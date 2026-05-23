import { describe, expect, test } from 'vitest';
import type { CapitalTransaction, Trade } from '@/types/db';
import {
  equityCurve,
  filterByPeriod,
  groupByStyle,
  groupBySymbol,
  overallStats,
} from './calc';

function makeTrade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 1,
    style: 'SMC',
    daily_trend: 'UP',
    context_note: null,
    h4_trend: 'UP',
    h1_trend: 'UP',
    m15_trend: 'UP',
    decision: 'BUY',
    symbol: 'EURUSD',
    reason: 't',
    chart_images: [],
    capital_at_entry: 1000,
    sl_pct: 1,
    tp_pct: 2,
    status: 'OPEN',
    pnl_pct: null,
    pnl_amount: null,
    closed_at: null,
    close_note: null,
    ai_quality_score: null,
    ai_feedback: null,
    emotion: null,
    created_at: 1_000_000,
    updated_at: 1_000_000,
    ...overrides,
  };
}

function makeTx(overrides: Partial<CapitalTransaction> = {}): CapitalTransaction {
  return {
    id: 1,
    type: 'deposit',
    amount: 1000,
    note: null,
    occurred_at: 1_000_000,
    created_at: 1_000_000,
    ...overrides,
  };
}

describe('overallStats', () => {
  test('empty trades → tất cả null/0', () => {
    const s = overallStats([]);
    expect(s.totalTrades).toBe(0);
    expect(s.decided).toBe(0);
    expect(s.winRate).toBeNull();
    expect(s.avgWin).toBeNull();
    expect(s.avgLoss).toBeNull();
    expect(s.expectancy).toBeNull();
    expect(s.profitFactor).toBeNull();
    expect(s.totalPnl).toBe(0);
  });

  test('chỉ có OPEN → decided=0, winRate=null', () => {
    const s = overallStats([makeTrade({ status: 'OPEN' }), makeTrade({ status: 'OPEN' })]);
    expect(s.open).toBe(2);
    expect(s.decided).toBe(0);
    expect(s.winRate).toBeNull();
  });

  test('2 wins + 1 loss → winRate 66.67%, avgWin, avgLoss đúng', () => {
    const trades = [
      makeTrade({ status: 'WIN', pnl_amount: 20 }),
      makeTrade({ status: 'WIN', pnl_amount: 30 }),
      makeTrade({ status: 'LOSS', pnl_amount: -10 }),
    ];
    const s = overallStats(trades);
    expect(s.decided).toBe(3);
    expect(s.winRate).toBeCloseTo(66.666, 2);
    expect(s.avgWin).toBe(25);
    expect(s.avgLoss).toBe(10); // |−10|
    expect(s.totalPnl).toBe(40); // 20+30-10
  });

  test('expectancy: 2W +20/+30, 1L −10 → 16.6...', () => {
    // winRate=2/3, avgWin=25, avgLoss=10
    // expectancy = 2/3 × 25 - 1/3 × 10 = 16.667 - 3.333 = 13.333
    const s = overallStats([
      makeTrade({ status: 'WIN', pnl_amount: 20 }),
      makeTrade({ status: 'WIN', pnl_amount: 30 }),
      makeTrade({ status: 'LOSS', pnl_amount: -10 }),
    ]);
    expect(s.expectancy).toBeCloseTo(13.333, 2);
  });

  test('profitFactor: totalWin/|totalLoss|', () => {
    // win 50, loss -20 → PF = 50/20 = 2.5
    const s = overallStats([
      makeTrade({ status: 'WIN', pnl_amount: 50 }),
      makeTrade({ status: 'LOSS', pnl_amount: -20 }),
    ]);
    expect(s.profitFactor).toBe(2.5);
  });

  test('profitFactor: chỉ có wins, không có losses → Infinity', () => {
    const s = overallStats([
      makeTrade({ status: 'WIN', pnl_amount: 10 }),
      makeTrade({ status: 'WIN', pnl_amount: 20 }),
    ]);
    expect(s.profitFactor).toBe(Number.POSITIVE_INFINITY);
  });

  test('BREAKEVEN không tính vào win/loss nhưng vào totalPnl', () => {
    const s = overallStats([
      makeTrade({ status: 'WIN', pnl_amount: 10 }),
      makeTrade({ status: 'BREAKEVEN', pnl_amount: 0 }),
      makeTrade({ status: 'LOSS', pnl_amount: -5 }),
    ]);
    expect(s.wins).toBe(1);
    expect(s.losses).toBe(1);
    expect(s.breakeven).toBe(1);
    expect(s.decided).toBe(2); // breakeven KHÔNG vào
    expect(s.winRate).toBe(50);
    expect(s.totalPnl).toBe(5); // 10 + 0 - 5
  });

  test('CANCELED hoàn toàn bị bỏ qua', () => {
    const s = overallStats([
      makeTrade({ status: 'WIN', pnl_amount: 10 }),
      makeTrade({ status: 'CANCELED', decision: 'SKIP', sl_pct: null, tp_pct: null }),
    ]);
    expect(s.wins).toBe(1);
    expect(s.canceled).toBe(1);
    expect(s.decided).toBe(1);
    expect(s.winRate).toBe(100);
  });

  test('avgRR: lệnh SKIP và lệnh thiếu SL/TP bị bỏ qua', () => {
    const s = overallStats([
      makeTrade({ status: 'WIN', sl_pct: 1, tp_pct: 3 }), // R:R = 3
      makeTrade({ status: 'LOSS', sl_pct: 2, tp_pct: 2 }), // R:R = 1
      makeTrade({
        status: 'CANCELED',
        decision: 'SKIP',
        sl_pct: null,
        tp_pct: null,
      }),
    ]);
    expect(s.avgRR).toBe(2); // (3 + 1) / 2
  });

  test('avgRR: tất cả SKIP → null', () => {
    const s = overallStats([
      makeTrade({ decision: 'SKIP', status: 'CANCELED', sl_pct: null, tp_pct: null }),
    ]);
    expect(s.avgRR).toBeNull();
  });
});

describe('groupByStyle', () => {
  test('nhóm 2 style, sort theo decided DESC', () => {
    const result = groupByStyle([
      makeTrade({ style: 'SMC', status: 'WIN', pnl_amount: 10 }),
      makeTrade({ style: 'SMC', status: 'LOSS', pnl_amount: -5 }),
      makeTrade({ style: 'ICT', status: 'WIN', pnl_amount: 20 }),
    ]);
    expect(result.length).toBe(2);
    expect(result[0].style).toBe('SMC'); // 2 decided
    expect(result[0].winRate).toBe(50);
    expect(result[1].style).toBe('ICT');
    expect(result[1].winRate).toBe(100);
  });

  test('style không có lệnh nào → không xuất hiện trong kết quả', () => {
    const result = groupByStyle([makeTrade({ style: 'SMC', status: 'WIN', pnl_amount: 10 })]);
    expect(result.length).toBe(1);
    expect(result.map((r) => r.style)).not.toContain('ICT');
  });
});

describe('groupBySymbol', () => {
  test('top N giới hạn kết quả', () => {
    const trades = ['EURUSD', 'GBPUSD', 'XAUUSD', 'BTCUSD'].map((symbol) =>
      makeTrade({ symbol, status: 'WIN', pnl_amount: 10 }),
    );
    const result = groupBySymbol(trades, 2);
    expect(result.length).toBe(2);
  });

  test('sort theo decided DESC', () => {
    const result = groupBySymbol([
      makeTrade({ symbol: 'EURUSD', status: 'WIN', pnl_amount: 10 }),
      makeTrade({ symbol: 'EURUSD', status: 'LOSS', pnl_amount: -5 }),
      makeTrade({ symbol: 'XAUUSD', status: 'WIN', pnl_amount: 20 }),
    ]);
    expect(result[0].symbol).toBe('EURUSD');
    expect(result[0].decided).toBe(2);
  });
});

describe('equityCurve', () => {
  test('deposit → trade win → point cuối = +deposit + pnl', () => {
    const txs = [makeTx({ occurred_at: 100, amount: 1000, type: 'deposit' })];
    const trades = [
      makeTrade({ status: 'WIN', closed_at: 200, pnl_amount: 50 }),
    ];
    const curve = equityCurve(txs, trades);
    expect(curve.length).toBe(2);
    expect(curve[0]).toEqual({ date: 100, capital: 1000, kind: 'deposit', delta: 1000 });
    expect(curve[1]).toEqual({ date: 200, capital: 1050, kind: 'trade', delta: 50 });
  });

  test('events sort theo date — trade close TRƯỚC deposit thì capital nhảy âm rồi dương', () => {
    const txs = [makeTx({ occurred_at: 100, amount: 1000 })];
    const trades = [
      // closed_at=50 < first deposit 100 — edge case (chỉ test sort logic)
      makeTrade({ status: 'LOSS', closed_at: 50, pnl_amount: -10 }),
    ];
    const curve = equityCurve(txs, trades);
    expect(curve[0].capital).toBe(-10); // -10 trước, vô lý nhưng đúng cumulative
    expect(curve[1].capital).toBe(990);
  });

  test('OPEN trade không xuất hiện trong curve', () => {
    const txs = [makeTx({ occurred_at: 100 })];
    const trades = [makeTrade({ status: 'OPEN' })];
    const curve = equityCurve(txs, trades);
    expect(curve.length).toBe(1);
  });

  test('filter by from/to giữ cumulative chính xác', () => {
    const txs = [
      makeTx({ id: 1, occurred_at: 100, amount: 500 }),
      makeTx({ id: 2, occurred_at: 200, amount: 500 }),
    ];
    const curve = equityCurve(txs, [], 150, 250);
    expect(curve.length).toBe(1);
    expect(curve[0].date).toBe(200);
    expect(curve[0].capital).toBe(1000); // cumulative TỪ ĐẦU vẫn đúng
  });
});

describe('filterByPeriod', () => {
  test('không có from/to → trả về nguyên', () => {
    const trades = [makeTrade({ id: 1 }), makeTrade({ id: 2 })];
    expect(filterByPeriod(trades)).toEqual(trades);
  });

  test('lệnh đóng filter theo closed_at, lệnh mở theo created_at', () => {
    const t1 = makeTrade({
      id: 1,
      status: 'WIN',
      closed_at: 1000,
      created_at: 500,
      pnl_amount: 10,
    });
    const t2 = makeTrade({ id: 2, status: 'OPEN', created_at: 1500 });
    const t3 = makeTrade({ id: 3, status: 'OPEN', created_at: 2500 });
    const result = filterByPeriod([t1, t2, t3], 800, 2000);
    expect(result.map((t) => t.id)).toEqual([1, 2]); // t3 created_at=2500 ngoài range
  });
});
