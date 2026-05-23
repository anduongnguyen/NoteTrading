interface TradeReasonProps {
  reason: string;
}

/** Card đọc-only hiển thị lý do vào lệnh. Giữ xuống dòng bằng whitespace-pre-wrap. */
export function TradeReason({ reason }: TradeReasonProps) {
  const text = reason.trim();
  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="mb-1 text-label font-medium text-ink-secondary">Lý do vào lệnh</p>
      {text === '' ? (
        <p className="text-[13px] italic text-ink-tertiary">Không có ghi chú</p>
      ) : (
        <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{text}</p>
      )}
    </div>
  );
}
