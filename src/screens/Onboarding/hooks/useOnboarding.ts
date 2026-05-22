import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CURRENCY_CONFIG,
  formatAmount,
  formatWhileTyping,
  parseAmount,
} from '@/lib/calc/format';
import { addTransaction } from '@/lib/db/repositories/capitalRepo';
import { updateSettings } from '@/lib/db/repositories/settingsRepo';
import type { Currency } from '@/types/db';

const MAX_CAPITAL = 1_000_000_000; // 1 tỷ — chặn cứng
const UNUSUAL_THRESHOLD = 100_000; // trên mức này chỉ cảnh báo, không chặn

interface Validation {
  error: string | null;
  warning: string | null;
}

/** Kiểm tra số vốn nhập vào. */
function validateCapital(amount: number | null): Validation {
  if (amount === null || amount <= 0) {
    return { error: 'Vui lòng nhập số vốn lớn hơn 0', warning: null };
  }
  if (amount >= MAX_CAPITAL) {
    return { error: 'Số vốn quá lớn — tối đa 1 tỷ', warning: null };
  }
  if (amount > UNUSUAL_THRESHOLD) {
    return { error: null, warning: 'Số vốn khá lớn — hãy kiểm tra lại cho chắc chắn.' };
  }
  return { error: null, warning: null };
}

export interface UseOnboardingResult {
  displayValue: string;
  amount: number | null;
  currency: Currency;
  riskPct: number;
  currencySymbol: string;
  error: string | null;
  warning: string | null;
  isValid: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onAmountChange: (input: string) => void;
  onAmountBlur: () => void;
  selectQuickAmount: (value: number) => void;
  selectCurrency: (currency: Currency) => void;
  selectRisk: (riskPct: number) => void;
  submit: () => void;
}

/** State + validation + submit cho màn hình Onboarding. */
export function useOnboarding(): UseOnboardingResult {
  const navigate = useNavigate();

  const [displayValue, setDisplayValue] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [riskPct, setRiskPct] = useState(1);
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const config = CURRENCY_CONFIG[currency];
  const amount = useMemo(() => parseAmount(displayValue, config), [displayValue, config]);
  const validation = useMemo(() => validateCapital(amount), [amount]);
  const isValid = validation.error === null;

  const onAmountChange = (input: string) => {
    setDisplayValue(formatWhileTyping(input, config));
  };

  const onAmountBlur = () => {
    setTouched(true);
    if (amount !== null) {
      setDisplayValue(formatAmount(amount, config));
    }
  };

  const selectQuickAmount = (value: number) => {
    setTouched(true);
    setDisplayValue(formatAmount(value, config));
  };

  const selectCurrency = (next: Currency) => {
    setCurrency(next);
    // Format lại ô input theo locale của tiền tệ mới
    if (amount !== null) {
      setDisplayValue(formatAmount(amount, CURRENCY_CONFIG[next]));
    }
  };

  const selectRisk = (next: number) => {
    setRiskPct(next);
  };

  const submit = () => {
    if (!isValid || amount === null || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    void (async () => {
      try {
        // Cập nhật cấu hình TRƯỚC: thao tác idempotent, vô hại nếu onboarding chưa hoàn tất.
        await updateSettings({ currency, default_risk_pct: riskPct });
        // Ghi vốn ban đầu SAU — đây là "commit point". Nếu bước này lỗi, user
        // vẫn ở Onboarding và thử lại an toàn, không tạo deposit trùng.
        await addTransaction('deposit', amount, 'Vốn ban đầu');
        navigate('/home', { replace: true });
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Không lưu được dữ liệu, vui lòng thử lại.',
        );
        setIsSubmitting(false);
      }
    })();
  };

  return {
    displayValue,
    amount,
    currency,
    riskPct,
    currencySymbol: config.symbol,
    error: touched ? validation.error : null,
    warning: validation.warning,
    isValid,
    isSubmitting,
    submitError,
    onAmountChange,
    onAmountBlur,
    selectQuickAmount,
    selectCurrency,
    selectRisk,
    submit,
  };
}
