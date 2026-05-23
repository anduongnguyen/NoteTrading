import Decimal from 'decimal.js';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { profitAmount, riskAmount, rrRatio } from '@/lib/trading/calc';
import type { Decision, Emotion, TradingStyle, Trend } from '@/types/db';

/**
 * Store cho draft lệnh đang vào (5 bước). State chia sẻ giữa các step screen.
 * Persist vào localStorage để user thoát app giữa chừng vẫn mở lại tiếp được.
 *
 * KHÔNG lưu dữ liệu ảnh chart vào localStorage — chỉ lưu path tới file đã ghi
 * vào AppData/charts/. Path là string ngắn nên an toàn.
 */

// ---- State shape (giữ camelCase ở store, mapping snake_case xảy ra khi insert DB) ----

export interface DraftTrade {
  // Step 1: Phong cách
  style: TradingStyle | null;
  // Step 2: Xu hướng ngày
  dailyTrend: Trend | null;
  contextNote: string;
  // Step 3: Đa khung thời gian
  h4Trend: Trend | null;
  h1Trend: Trend | null;
  m15Trend: Trend | null;
  // Step 4: Quyết định
  decision: Decision | null;
  symbol: string;
  reason: string;
  /** Mảng path tuyệt đối các ảnh chart (tối đa 4 slot; xem CHART_SLOT_LABELS). */
  chartImages: string[];
  emotion: Emotion | null;
  // Step 5: SL/TP
  slPct: number | null;
  tpPct: number | null;
}

export interface MultiTimeframeAdvice {
  suggest: 'BUY' | 'SELL' | 'WAIT';
  strength: 'STRONG' | 'MEDIUM' | 'WEAK';
  note: string;
}

export interface DraftTradeStore extends DraftTrade {
  // ---- Actions ----
  setStep1: (style: TradingStyle) => void;
  setStep2: (dailyTrend: Trend, contextNote: string) => void;
  setStep3: (h4: Trend, h1: Trend, m15: Trend) => void;
  setStep4: (
    decision: Decision,
    symbol: string,
    reason: string,
    chartImages?: string[],
    emotion?: Emotion | null,
  ) => void;
  setStep5: (slPct: number, tpPct: number) => void;
  setField: <K extends keyof DraftTrade>(key: K, value: DraftTrade[K]) => void;
  reset: () => void;

  // ---- Selectors / helpers (compute từ state hiện tại) ----
  isStepComplete: (stepNumber: number) => boolean;
  canSubmit: () => boolean;
  getMultiTimeframeAdvice: () => MultiTimeframeAdvice;
  getRiskAmount: (capital: number) => number | null;
  getProfitAmount: (capital: number) => number | null;
  getRRRatio: () => number | null;
  getCapitalAfterWin: (capital: number) => number | null;
  getCapitalAfterLoss: (capital: number) => number | null;
}

const initialDraft: DraftTrade = {
  style: null,
  dailyTrend: null,
  contextNote: '',
  h4Trend: null,
  h1Trend: null,
  m15Trend: null,
  decision: null,
  symbol: '',
  reason: '',
  chartImages: [],
  emotion: null,
  slPct: null,
  tpPct: null,
};

export const useDraftTradeStore = create<DraftTradeStore>()(
  persist(
    (set, get) => ({
      ...initialDraft,

      // ---- Actions ----
      setStep1: (style) => set({ style }),
      setStep2: (dailyTrend, contextNote) => set({ dailyTrend, contextNote }),
      setStep3: (h4Trend, h1Trend, m15Trend) => set({ h4Trend, h1Trend, m15Trend }),
      setStep4: (decision, symbol, reason, chartImages, emotion) =>
        set({
          decision,
          symbol,
          reason,
          chartImages: chartImages ?? [],
          emotion: emotion ?? null,
        }),
      setStep5: (slPct, tpPct) => set({ slPct, tpPct }),
      setField: (key, value) => set({ [key]: value } as Partial<DraftTradeStore>),
      reset: () => {
        set({ ...initialDraft });
        // Xoá key khỏi localStorage (không chỉ ghi đè bằng initial values).
        useDraftTradeStore.persist.clearStorage();
      },

      // ---- Selectors ----
      isStepComplete: (stepNumber) => {
        const s = get();
        switch (stepNumber) {
          case 1:
            return s.style !== null;
          case 2:
            return s.dailyTrend !== null;
          case 3:
            return s.h4Trend !== null && s.h1Trend !== null && s.m15Trend !== null;
          case 4:
            return s.decision !== null && s.symbol.trim() !== '' && s.reason.trim() !== '';
          case 5:
            return (
              s.slPct !== null && s.tpPct !== null && s.slPct > 0 && s.tpPct > 0
            );
          default:
            return false;
        }
      },

      canSubmit: () => {
        const s = get();
        return (
          s.isStepComplete(1) &&
          s.isStepComplete(2) &&
          s.isStepComplete(3) &&
          s.isStepComplete(4) &&
          s.isStepComplete(5)
        );
      },

      // Quy tắc đồng thuận đa khung — copy từ .claude/rules/trading-logic.md.
      getMultiTimeframeAdvice: () => {
        const { h4Trend, h1Trend, m15Trend } = get();
        if (h4Trend === null || h1Trend === null || m15Trend === null) {
          return {
            suggest: 'WAIT',
            strength: 'WEAK',
            note: 'Cần chọn xu hướng cho cả 3 khung',
          };
        }
        const trends = [h4Trend, h1Trend, m15Trend];
        const ups = trends.filter((t) => t === 'UP').length;
        const downs = trends.filter((t) => t === 'DOWN').length;
        if (ups === 3) {
          return { suggest: 'BUY', strength: 'STRONG', note: 'Tất cả khung đều tăng' };
        }
        if (downs === 3) {
          return { suggest: 'SELL', strength: 'STRONG', note: 'Tất cả khung đều giảm' };
        }
        if (ups === 2) {
          return { suggest: 'BUY', strength: 'MEDIUM', note: '2/3 khung tăng' };
        }
        if (downs === 2) {
          return { suggest: 'SELL', strength: 'MEDIUM', note: '2/3 khung giảm' };
        }
        return { suggest: 'WAIT', strength: 'WEAK', note: 'Tín hiệu không rõ ràng' };
      },

      getRiskAmount: (capital) => {
        const { slPct } = get();
        return slPct === null ? null : riskAmount(capital, slPct);
      },
      getProfitAmount: (capital) => {
        const { tpPct } = get();
        return tpPct === null ? null : profitAmount(capital, tpPct);
      },
      getRRRatio: () => {
        const { slPct, tpPct } = get();
        if (slPct === null || tpPct === null || slPct <= 0) return null;
        return rrRatio(slPct, tpPct);
      },
      getCapitalAfterWin: (capital) => {
        const { tpPct } = get();
        if (tpPct === null) return null;
        // capital * (1 + tpPct/100) — dùng decimal.js để tránh sai số dấu phẩy động
        return new Decimal(capital)
          .mul(new Decimal(100).plus(tpPct).div(100))
          .toNumber();
      },
      getCapitalAfterLoss: (capital) => {
        const { slPct } = get();
        if (slPct === null) return null;
        return new Decimal(capital)
          .mul(new Decimal(100).minus(slPct).div(100))
          .toNumber();
      },
    }),
    {
      name: 'notetrading:draft-trade',
      // Chỉ persist trường dữ liệu, không persist các action (function không serialize được).
      // chartImages là string ngắn (đường dẫn file) — vẫn persist; bản thân ảnh không bao giờ vào localStorage.
      partialize: (state) => ({
        style: state.style,
        dailyTrend: state.dailyTrend,
        contextNote: state.contextNote,
        h4Trend: state.h4Trend,
        h1Trend: state.h1Trend,
        m15Trend: state.m15Trend,
        decision: state.decision,
        symbol: state.symbol,
        reason: state.reason,
        chartImages: state.chartImages,
        emotion: state.emotion,
        slPct: state.slPct,
        tpPct: state.tpPct,
      }),
    },
  ),
);
