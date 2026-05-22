---
description: Quy tắc test cho NoteTrading
paths: src/**/*.test.ts, src/**/*.test.tsx, src-tauri/src/**/*tests*.rs
---

# Testing Rules

## Stack

- **Frontend:** Vitest + React Testing Library
- **Backend:** Cargo test cho Rust
- **E2E:** Playwright (chỉ critical paths)

## Coverage targets

| Layer | Target |
|-------|--------|
| `src/lib/trading/` (calc) | 100% |
| `src/lib/db/` | 80% |
| `src/lib/ai/` | 60% (mock heavy) |
| `src/components/` | 50% (snapshot + interaction) |
| `src/screens/` | 40% (smoke tests) |

## Quy tắc test

### Naming

```
src/lib/trading/calc.ts
src/lib/trading/calc.test.ts        ← Cùng folder, suffix .test
```

### Một test, một assertion (khi có thể)

```ts
// SAI
test('calc works', () => {
  expect(riskAmount(1000, 1)).toBe(10);
  expect(riskAmount(1000, 2)).toBe(20);
  expect(rrRatio(1, 2)).toBe(2);
});

// ĐÚNG
test.each([
  [1000, 1, 10],
  [1000, 2, 20],
  [500, 0.5, 2.5],
])('riskAmount(%i, %i) = %i', (cap, pct, expected) => {
  expect(riskAmount(cap, pct)).toBeCloseTo(expected, 2);
});
```

### Mock Tauri commands

```ts
// src/test/setup.ts
import { mockIPC } from '@tauri-apps/api/mocks';

beforeEach(() => {
  mockIPC((cmd, args) => {
    if (cmd === 'get_trades') return [];
    if (cmd === 'save_trade') return { id: 1, ...args };
  });
});
```

### KHÔNG test implementation

```tsx
// SAI - test internal state
expect(component.state.isLoading).toBe(true);

// ĐÚNG - test behavior user thấy
expect(screen.getByText('Đang tải...')).toBeInTheDocument();
```

## Critical paths cần E2E

Playwright test cho các flow sau (chạy trước mỗi release):

1. **Onboarding:** Mở app lần đầu → nhập vốn → vào Home
2. **Vào lệnh đầy đủ:** Home → 5 bước → Lưu lệnh → thấy trong History
3. **Đóng lệnh:** History → mở lệnh OPEN → nhập kết quả → vốn cập nhật đúng
4. **Nạp/Rút:** Capital → nạp $500 → kiểm tra số dư mới
5. **Export:** Settings → Export JSON → file tạo thành công

## Pre-commit hooks

```json
// .lintstagedrc.json
{
  "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
  "*.rs": ["cargo fmt", "cargo clippy --fix"]
}
```

Husky chạy:
- `npm run typecheck`
- `npm run lint`
- `npm run test:unit` (không chạy E2E)
