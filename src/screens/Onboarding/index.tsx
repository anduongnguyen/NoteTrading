import { AlertTriangle, Wallet } from 'lucide-react';
import { CapitalInput } from './components/CapitalInput';
import { CurrencySelector } from './components/CurrencySelector';
import { QuickAmounts } from './components/QuickAmounts';
import { RiskSelector } from './components/RiskSelector';
import { useOnboarding } from './hooks/useOnboarding';

/** Màn hình Onboarding — nhập vốn ban đầu khi mở app lần đầu tiên. */
export function Onboarding() {
  const ob = useOnboarding();

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Nội dung */}
      <div className="flex-1 px-5 pb-6 pt-10">
        {/* Icon ví */}
        <div className="flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-info-bg">
            <Wallet size={28} className="text-info" aria-hidden />
          </div>
        </div>

        {/* Tiêu đề */}
        <h1 className="mt-5 text-center text-heading font-medium text-ink">
          Thiết lập vốn ban đầu
        </h1>
        <p className="mx-auto mt-1.5 max-w-[320px] text-center text-[13px] leading-relaxed text-ink-secondary">
          Nhập số vốn bạn đang dùng để giao dịch. Mọi thống kê và phân tích sẽ tính từ con số này.
        </p>

        {/* Ô nhập vốn + quick amount */}
        <div className="mt-7">
          <CapitalInput
            value={ob.displayValue}
            currencySymbol={ob.currencySymbol}
            error={ob.error}
            warning={ob.warning}
            onChange={ob.onAmountChange}
            onBlur={ob.onAmountBlur}
          />
          <QuickAmounts
            currency={ob.currency}
            selected={ob.amount}
            onSelect={ob.selectQuickAmount}
          />
        </div>

        {/* Tiền tệ */}
        <div className="mt-6">
          <p className="text-[13px] font-medium text-ink-secondary">Đơn vị tiền tệ</p>
          <CurrencySelector selected={ob.currency} onSelect={ob.selectCurrency} />
        </div>

        {/* Rủi ro mặc định */}
        <div className="mt-6">
          <p className="text-[13px] font-medium text-ink-secondary">Rủi ro mặc định mỗi lệnh</p>
          <RiskSelector selected={ob.riskPct} onSelect={ob.selectRisk} />
        </div>

        {/* Cảnh báo nhập vốn thật */}
        <div className="mt-6 flex gap-2.5 rounded-lg bg-warning-bg p-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden />
          <p className="text-[13px] leading-relaxed text-warning">
            Nhập số vốn THẬT bạn đang giao dịch. Con số chính xác giúp thống kê và phân tích AI trở
            nên có ý nghĩa.
          </p>
        </div>
      </div>

      {/* Footer — nút bắt đầu */}
      <div className="border-t border-border bg-surface px-5 py-4">
        {ob.submitError && (
          <p className="mb-2.5 text-center text-label text-bearish">{ob.submitError}</p>
        )}
        <button
          type="button"
          disabled={!ob.isValid || ob.isSubmitting}
          onClick={ob.submit}
          className="h-12 w-full rounded-md bg-ink text-body font-medium text-surface transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-40"
        >
          {ob.isSubmitting ? 'Đang lưu…' : 'Bắt đầu sử dụng →'}
        </button>
      </div>
    </div>
  );
}
