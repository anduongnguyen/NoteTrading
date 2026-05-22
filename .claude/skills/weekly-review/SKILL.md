---
name: weekly-review
description: Workflow chạy AI weekly review - phân tích lệnh trong tuần, tạo insight. Triggered manually hoặc tự động chủ nhật.
---

# Weekly AI Review

## Khi dùng

- User bấm nút "Chạy review tuần này"
- Tự động chạy chủ nhật 20:00 (nếu user bật setting)
- User hỏi: "Tuần này tôi giao dịch thế nào?"

## Quy trình

### 1. Thu thập data

```ts
const period = { start: startOfWeek(), end: endOfWeek() };
const trades = await db.getTradesInPeriod(period);

if (trades.length < 3) {
  return { skip: true, reason: 'Không đủ lệnh để phân tích (cần ≥ 3)' };
}
```

### 2. Aggregate metrics

```ts
const metrics = {
  total: trades.length,
  wins: trades.filter(t => t.status === 'WIN').length,
  losses: trades.filter(t => t.status === 'LOSS').length,
  winRate: ...,
  avgRR: ...,
  pnlTotal: ...,
  pnlPct: ...,
  byStyle: groupBy(trades, 'style'),
  bestTrade: maxBy(trades, 'pnl_pct'),
  worstTrade: minBy(trades, 'pnl_pct'),
};
```

### 3. Build prompt

```
<role>
Trợ lý phân tích trading cá nhân. Tạo review tuần ngắn gọn, súc tích, có ích.
</role>

<period>
${formatDate(period.start)} - ${formatDate(period.end)}
</period>

<metrics>
${JSON.stringify(metrics, null, 2)}
</metrics>

<recent_trades>
${trades.slice(0, 20).map(formatTradeForPrompt).join('\n')}
</recent_trades>

<task>
Tạo weekly review với cấu trúc:
1. Tóm tắt 1 câu (cảm xúc của tuần - tích cực/tiêu cực/trung tính)
2. 2-3 điểm sáng (best trades, pattern tốt)
3. 2-3 điểm cần cải thiện (mistakes, pattern xấu)
4. 1 hành động cụ thể đề xuất tuần sau

Ngôn ngữ: tiếng Việt, ngắn gọn, không sáo rỗng. Không "good job" chung chung.

Output JSON:
{
  "vibe": "POSITIVE" | "NEGATIVE" | "MIXED",
  "summary": "...",
  "highlights": ["...", "..."],
  "improvements": ["...", "..."],
  "next_week_action": "..."
}
</task>
```

### 4. Gọi Claude

Model: `claude-sonnet-4-6` (đủ thông minh, rẻ hơn Opus)

### 5. Validate & save

```ts
const review = parseAndValidate(response, weeklyReviewSchema);
await db.saveInsight({
  type: 'WEEKLY_REVIEW',
  title: `Tuần ${weekNumber}/${year}`,
  content: review,
  trades_analyzed: trades.length,
  period_start: period.start,
  period_end: period.end,
});
```

### 6. Notify user

- Nếu user đang mở app: show toast + card ở Home
- Nếu app đóng: notification (qua `tauri-plugin-notification`)

## Error handling

- API fail → lưu trades aggregate vào DB, retry sau
- Output không parse được → giảm temperature, retry 1 lần
- Sau 2 lần fail → báo user "Không tạo được review, thử lại sau"

## Cost estimate

- Sonnet 4.6: ~$0.003 per review (1000 input + 500 output tokens)
- Chạy 1 lần/tuần → ~$0.15/năm/user
- Nếu user nhiều lệnh (> 50/tuần) có thể lên $0.01/review
