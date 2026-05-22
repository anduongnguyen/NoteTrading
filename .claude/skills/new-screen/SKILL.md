---
name: new-screen
description: Tạo một screen mới đầy đủ - component, types, route, store nếu cần, test. Dùng khi user yêu cầu "tạo màn hình X" hoặc "thêm screen Y".
---

# Tạo screen mới

## Khi dùng

User yêu cầu tạo screen mới (ví dụ: "Tạo screen Backtest", "Thêm màn hình Settings").

## Quy trình

### 1. Hỏi rõ context (nếu chưa có)

- Screen này nằm trong flow nào? (Onboarding / Trade / History / Settings / Standalone)
- Có cần data từ DB không? Bảng nào?
- Có cần AI không?
- Mobile-first hay desktop-first?

### 2. Tạo file structure

```
src/screens/{ScreenName}/
├── index.tsx              # Component chính
├── components/            # Sub-components riêng cho screen này
│   └── SomeComponent.tsx
├── hooks/                 # Custom hooks
│   └── use{ScreenName}.ts
├── types.ts               # Types cho screen
└── index.test.tsx         # Smoke test
```

### 3. Implement theo thứ tự

1. **Types** (`types.ts`) — interface props, state shape
2. **Hook chính** (`hooks/use{ScreenName}.ts`) — business logic, gọi store/API
3. **Sub-components** — UI parts có thể test riêng
4. **Index** — compose lại, route
5. **Route** — thêm vào router config
6. **Store** — nếu cần state global, thêm Zustand slice
7. **Test** — render, interaction chính

### 4. Update navigation

Thêm screen vào:
- `src/router.tsx` (route)
- `src/components/Nav.tsx` (nếu có entry point)
- `CLAUDE.md` — section "Tính năng chính"

### 5. Verify

```bash
npm run typecheck
npm run lint
npm run test -- {ScreenName}
```

### 6. Báo cáo

Liệt kê:
- Files đã tạo
- Routes mới
- Store keys mới (nếu có)
- TODO còn lại
