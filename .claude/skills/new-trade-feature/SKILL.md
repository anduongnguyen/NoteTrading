---
name: new-trade-feature
description: Thêm tính năng mới liên quan đến lệnh giao dịch (field mới, validation mới, tính toán mới). Đảm bảo update đủ DB schema, types, UI, tests.
---

# Thêm tính năng cho trade

## Khi dùng

User yêu cầu thêm gì đó liên quan đến lệnh: "thêm tag cảm xúc", "tính thêm chỉ số expectancy", "thêm field broker"...

## Quy trình

### 1. Phân loại tính năng

- **Field mới** (data thêm vào trade) → migration + UI
- **Tính toán mới** (derived) → chỉ code, không cần migration
- **Validation mới** → chỉ code + test
- **AI insight mới** → AI integration

### 2. Nếu là field mới → migration trước

```bash
# Tạo migration mới
touch src-tauri/migrations/{next_number}_{description}.sql
```

Migration template:
```sql
-- Migration: thêm field {fieldName}
ALTER TABLE trades ADD COLUMN {field_name} TEXT;

-- Nếu cần backfill data cũ
UPDATE trades SET {field_name} = 'DEFAULT' WHERE {field_name} IS NULL;
```

Update:
- `.claude/rules/database.md` — section schema
- `src/types/trade.ts` — interface
- `src-tauri/src/db/schema.rs` — Rust struct

### 3. Update tính toán liên quan

Check files này có dùng trade không:
- `src/lib/trading/calc.ts`
- `src/lib/stats/aggregations.ts`
- `src/lib/ai/promptBuilders.ts`

Cập nhật nếu cần.

### 4. Update UI

- Form vào lệnh (`src/screens/NewTrade/Step{N}.tsx`)
- History card (`src/screens/History/TradeCard.tsx`)
- Detail view (`src/screens/TradeDetail/index.tsx`)
- Stats (nếu field này dùng để filter/group)

### 5. Tests

- Unit test cho tính toán mới
- Snapshot test cho UI mới
- Integration test cho flow vào lệnh nếu field bắt buộc

### 6. Migration test

Chạy migration trên DB có data thật (copy từ máy user nếu có):

```bash
npm run db:migrate
npm run test:integration -- migration
```

Verify:
- Data cũ không mất
- Field mới có giá trị default đúng
- Query hiện tại không break
