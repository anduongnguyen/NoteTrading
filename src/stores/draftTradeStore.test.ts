import { beforeEach, describe, expect, test } from 'vitest';
import { useDraftTradeStore } from './draftTradeStore';

beforeEach(() => {
  useDraftTradeStore.getState().reset();
});

describe('isStepComplete', () => {
  test('chỉ set step 1 → isStepComplete(1) true, các step khác false', () => {
    useDraftTradeStore.getState().setStep1('SMC');
    const isComplete = useDraftTradeStore.getState().isStepComplete;
    expect(isComplete(1)).toBe(true);
    expect(isComplete(2)).toBe(false);
    expect(isComplete(3)).toBe(false);
    expect(isComplete(4)).toBe(false);
    expect(isComplete(5)).toBe(false);
  });

  test('step 4: thiếu reason → isStepComplete(4) false', () => {
    useDraftTradeStore.getState().setStep4('BUY', 'EURUSD', '');
    expect(useDraftTradeStore.getState().isStepComplete(4)).toBe(false);
  });

  test('step 5: sl hoặc tp <= 0 → isStepComplete(5) false', () => {
    useDraftTradeStore.getState().setStep5(0, 2);
    expect(useDraftTradeStore.getState().isStepComplete(5)).toBe(false);
  });
});

describe('canSubmit', () => {
  test('set đủ 5 step hợp lệ → canSubmit() true', () => {
    const s = useDraftTradeStore.getState();
    s.setStep1('SMC');
    s.setStep2('UP', 'context note');
    s.setStep3('UP', 'UP', 'UP');
    s.setStep4('BUY', 'EURUSD', 'price action đẹp tại key level');
    s.setStep5(1, 2.5);
    expect(useDraftTradeStore.getState().canSubmit()).toBe(true);
  });

  test('thiếu reason ở step 4 → canSubmit() false', () => {
    const s = useDraftTradeStore.getState();
    s.setStep1('SMC');
    s.setStep2('UP', '');
    s.setStep3('UP', 'UP', 'UP');
    s.setStep4('BUY', 'EURUSD', ''); // empty reason
    s.setStep5(1, 2);
    expect(useDraftTradeStore.getState().canSubmit()).toBe(false);
  });
});

describe('getMultiTimeframeAdvice', () => {
  test('3 UP → BUY STRONG', () => {
    useDraftTradeStore.getState().setStep3('UP', 'UP', 'UP');
    const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();
    expect(advice.suggest).toBe('BUY');
    expect(advice.strength).toBe('STRONG');
  });

  test('3 DOWN → SELL STRONG', () => {
    useDraftTradeStore.getState().setStep3('DOWN', 'DOWN', 'DOWN');
    const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();
    expect(advice.suggest).toBe('SELL');
    expect(advice.strength).toBe('STRONG');
  });

  test('2 UP 1 SIDEWAYS → BUY MEDIUM', () => {
    useDraftTradeStore.getState().setStep3('UP', 'UP', 'SIDEWAYS');
    const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();
    expect(advice.suggest).toBe('BUY');
    expect(advice.strength).toBe('MEDIUM');
  });

  test('1 UP 1 DOWN 1 SIDEWAYS → WAIT WEAK', () => {
    useDraftTradeStore.getState().setStep3('UP', 'DOWN', 'SIDEWAYS');
    const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();
    expect(advice.suggest).toBe('WAIT');
    expect(advice.strength).toBe('WEAK');
  });

  test('chưa chọn đủ → WAIT WEAK với note nhắc nhở', () => {
    const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();
    expect(advice.suggest).toBe('WAIT');
    expect(advice.note).toMatch(/3 khung/);
  });
});

describe('helpers tính tiền (decimal.js)', () => {
  test('getRRRatio với sl=1, tp=2.5 → 2.5', () => {
    useDraftTradeStore.getState().setStep5(1, 2.5);
    expect(useDraftTradeStore.getState().getRRRatio()).toBeCloseTo(2.5, 8);
  });

  test('getRiskAmount(1000) với sl=2% → 20', () => {
    useDraftTradeStore.getState().setStep5(2, 4);
    expect(useDraftTradeStore.getState().getRiskAmount(1000)).toBeCloseTo(20, 8);
  });

  test('getProfitAmount(1000) với tp=5% → 50', () => {
    useDraftTradeStore.getState().setStep5(1, 5);
    expect(useDraftTradeStore.getState().getProfitAmount(1000)).toBeCloseTo(50, 8);
  });

  test('getCapitalAfterWin(1000) với tp=10% → 1100', () => {
    useDraftTradeStore.getState().setStep5(1, 10);
    expect(useDraftTradeStore.getState().getCapitalAfterWin(1000)).toBeCloseTo(1100, 8);
  });

  test('getCapitalAfterLoss(1000) với sl=10% → 900', () => {
    useDraftTradeStore.getState().setStep5(10, 20);
    expect(useDraftTradeStore.getState().getCapitalAfterLoss(1000)).toBeCloseTo(900, 8);
  });

  test('decimal precision: capital=1000, sl=0.01% → 0.1 (không sai số)', () => {
    useDraftTradeStore.getState().setStep5(0.01, 0.02);
    expect(useDraftTradeStore.getState().getRiskAmount(1000)).toBeCloseTo(0.1, 10);
  });

  test('các getter trả về null khi chưa set SL/TP', () => {
    const s = useDraftTradeStore.getState();
    expect(s.getRiskAmount(1000)).toBeNull();
    expect(s.getProfitAmount(1000)).toBeNull();
    expect(s.getRRRatio()).toBeNull();
    expect(s.getCapitalAfterWin(1000)).toBeNull();
    expect(s.getCapitalAfterLoss(1000)).toBeNull();
  });
});

describe('reset', () => {
  test('reset() → store về initial state', () => {
    const s = useDraftTradeStore.getState();
    s.setStep1('SMC');
    s.setStep2('UP', 'some context');
    s.setStep3('UP', 'DOWN', 'SIDEWAYS');
    s.setStep4('BUY', 'EURUSD', 'lý do');
    s.setStep5(1, 2);
    s.reset();

    const after = useDraftTradeStore.getState();
    expect(after.style).toBeNull();
    expect(after.dailyTrend).toBeNull();
    expect(after.contextNote).toBe('');
    expect(after.h4Trend).toBeNull();
    expect(after.h1Trend).toBeNull();
    expect(after.m15Trend).toBeNull();
    expect(after.decision).toBeNull();
    expect(after.symbol).toBe('');
    expect(after.reason).toBe('');
    expect(after.slPct).toBeNull();
    expect(after.tpPct).toBeNull();
    expect(after.canSubmit()).toBe(false);
  });

  test('reset() cũng xoá key trong localStorage', () => {
    useDraftTradeStore.getState().setStep1('ICT');
    // Đợi persist middleware ghi sang storage (đồng bộ trong jsdom)
    expect(localStorage.getItem('notetrading:draft-trade')).not.toBeNull();
    useDraftTradeStore.getState().reset();
    expect(localStorage.getItem('notetrading:draft-trade')).toBeNull();
  });
});
