import { describe, expect, test } from 'vitest';
import { formatRR, profitAmount, riskAmount, rrRatio } from './calc';

describe('riskAmount', () => {
  test.each([
    [1000, 1, 10],
    [1000, 2, 20],
    [500, 0.5, 2.5],
    [10000, 0.1, 10], // decimal nhỏ
    [1000, 0.01, 0.1], // decimal rất nhỏ
  ])('riskAmount(%f, %f) = %f', (capital, slPct, expected) => {
    expect(riskAmount(capital, slPct)).toBeCloseTo(expected, 8);
  });
});

describe('profitAmount', () => {
  test.each([
    [1000, 2, 20],
    [1000, 5, 50],
    [2500, 1.5, 37.5],
  ])('profitAmount(%f, %f) = %f', (capital, tpPct, expected) => {
    expect(profitAmount(capital, tpPct)).toBeCloseTo(expected, 8);
  });
});

describe('rrRatio', () => {
  test.each([
    [1, 2, 2],
    [2, 5, 2.5],
    [1, 1, 1], // SL = TP → R:R = 1.0
    [2, 1, 0.5], // TP < SL → R:R < 1
  ])('rrRatio(sl=%f, tp=%f) = %f', (slPct, tpPct, expected) => {
    expect(rrRatio(slPct, tpPct)).toBeCloseTo(expected, 8);
  });

  test('ném lỗi khi slPct <= 0', () => {
    expect(() => rrRatio(0, 2)).toThrow();
  });
});

describe('formatRR', () => {
  test.each([
    [2, 5, '1 : 2.5'],
    [1, 1, '1 : 1'],
    [1, 3, '1 : 3'],
    [3, 1, '1 : 0.3'], // làm tròn 1 chữ số thập phân
  ])('formatRR(sl=%f, tp=%f) = "%s"', (slPct, tpPct, expected) => {
    expect(formatRR(slPct, tpPct)).toBe(expected);
  });
});

// TODO (khi bổ sung các hàm tương ứng theo .claude/rules/trading-logic.md):
// - Vốn sau N lệnh thắng liên tiếp (compound)
// - Drawdown khi có nạp/rút giữa chừng
// - Win rate khi có lệnh BREAKEVEN
// - Currency formatting cho USD, VND, EUR
