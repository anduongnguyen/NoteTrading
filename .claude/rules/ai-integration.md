---
description: Tích hợp Claude API, prompt engineering, học theo phong cách user
paths: src/lib/ai/**/*.ts, src/screens/**/AI*.tsx
---

# AI Integration Rules

## Mục tiêu

AI trong NoteTrading KHÔNG đưa ra tín hiệu giao dịch. Vai trò của AI là:

1. **Phân tích lịch sử** — tìm pattern thắng/thua của user
2. **Học phong cách** — nhận diện setup user hay vào
3. **Phản hồi chất lượng** — đánh giá lệnh dựa trên lý do + ảnh chart
4. **Cảnh báo lệch chuẩn** — báo khi user vi phạm quy tắc cá nhân
5. **Review định kỳ** — tổng kết tuần/tháng

## Models sử dụng

| Task | Model | Lý do |
|------|-------|-------|
| Phân tích lệnh đơn (có ảnh) | `claude-opus-4-7` | Cần vision + reasoning chất lượng cao |
| Tổng kết tuần | `claude-sonnet-4-6` | Tốc độ + chất lượng cân bằng |
| Quick tag, classify | `claude-haiku-4-5-20251001` | Rẻ, nhanh, đủ tốt |
| Phân tích pattern dài hạn | `claude-opus-4-7` | Cần deep reasoning trên nhiều data point |

API endpoint: `https://api.anthropic.com/v1/messages`
SDK: `@anthropic-ai/sdk` (npm)

## API key handling

```ts
// SAI - KHÔNG hardcode
const key = "sk-ant-...";

// SAI - KHÔNG lưu localStorage
localStorage.setItem('apiKey', key);

// ĐÚNG - Lưu Tauri secure store
import { Store } from '@tauri-apps/plugin-store';
const store = await Store.load('settings.dat');
await store.set('claude_api_key', encrypt(key));
```

User nhập API key trong Settings screen, có nút "Test connection" trước khi lưu.

## Prompt structure

Mọi prompt gửi Claude phải có cấu trúc rõ ràng với XML tags:

```ts
const prompt = `
<role>
Bạn là trợ lý phân tích trading cho ${userName}. Bạn KHÔNG đưa tín hiệu, chỉ phân tích lịch sử và phong cách cá nhân.
</role>

<user_profile>
Phong cách chính: ${dominantStyle}
Số lệnh đã ghi: ${totalTrades}
Win rate hiện tại: ${winRate}%
R:R trung bình: ${avgRR}
</user_profile>

<recent_trades>
${tradesJson}
</recent_trades>

<task>
${specificTask}
</task>

<output_format>
Trả lời bằng tiếng Việt, theo cấu trúc JSON:
{
  "summary": "Tóm tắt 1 câu",
  "insights": ["...", "..."],
  "warnings": ["..."],
  "suggestions": ["..."]
}
</output_format>
`;
```

## Use cases cụ thể

### 1. Đánh giá lệnh sau khi nhập (Step 4 + chart upload)

**Input:** ảnh chart + lý do user + xu hướng đa khung
**Output:** điểm chất lượng 1-10 + 2-3 nhận xét ngắn

```ts
async function analyzeTradeSetup(trade: Trade, chartBase64: string) {
  return await claude.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: chartBase64 }},
        { type: 'text', text: buildAnalysisPrompt(trade) }
      ]
    }]
  });
}
```

### 2. Học phong cách user

Chạy mỗi 30 lệnh hoặc theo yêu cầu:

```
<task>
Phân tích ${N} lệnh gần nhất. Tìm:
1. Setup nào user vào nhiều nhất và win rate
2. Điểm chung của các lệnh THẮNG (style, thời gian, đa khung, lý do)
3. Điểm chung của các lệnh THUA
4. Phong cách "true" của user (có thể khác với phong cách user CHỌN)
5. 3 quy tắc cá nhân đề xuất

Output JSON với keys: dominant_setup, winning_patterns, losing_patterns, true_style, personal_rules
</task>
```

Kết quả lưu vào `ai_insights` với type='STYLE_PROFILE'.

### 3. Cảnh báo thời gian thực (khi user đang vào lệnh)

Khi user complete Step 4, AI check setup hiện tại với pattern thua trong quá khứ:

```
<task>
User đang sắp vào lệnh ${decision} ${symbol} với:
- Style: ${style}
- Đa khung: H4=${h4} H1=${h1} M15=${m15}
- Lý do: ${reason}

So với lịch sử, setup này có giống các lệnh THUA gần đây không?
Nếu CÓ, đưa warning ngắn (< 30 từ).
Nếu KHÔNG hoặc không đủ data, trả về null.
</task>
```

### 4. Tổng kết tuần

Chạy tự động chủ nhật, hoặc user trigger:

- Tổng số lệnh, win rate
- Best/worst trades + bài học
- Pattern thấy được tuần này
- 1 hành động đề xuất tuần sau

## Rate limiting & cost

- **Cache aggressive** — phân tích pattern chỉ chạy mỗi 30 lệnh, không phải mỗi lệnh
- **Batch khi có thể** — gửi 10 lệnh trong 1 request thay vì 10 request
- Hiển thị **estimated cost** cho user trước khi chạy task nặng
- Mặc định OFF — user phải bật trong Settings

## Privacy

- API key user tự lưu, KHÔNG gửi về server Anthropic của NoteTrading (không có server)
- Ảnh chart gửi Claude API qua HTTPS, theo TOS của Anthropic
- User có option "Strip personal data" — xóa note cá nhân trước khi gửi

## Error handling

```ts
try {
  const response = await claude.messages.create({...});
} catch (err) {
  if (err.status === 401) {
    // API key sai → prompt user check Settings
  } else if (err.status === 429) {
    // Rate limit → retry với exponential backoff
  } else if (err.status === 529) {
    // Overloaded → message "Claude đang quá tải, thử lại sau vài phút"
  } else {
    // Generic → log + show friendly error
  }
}
```

## Testing

- Mock Claude API trong test với fixture responses
- Test prompt builders với snapshot test
- Integration test gọi API thật chỉ trong `test:integration` (không chạy CI thường)

## Tham khảo

- Anthropic API docs: https://docs.claude.com/en/api/overview
- Best practices prompting: https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview
