---
description: Quy tắc UI/UX cho NoteTrading - áp dụng cho mọi file trong src/screens và src/components
paths: src/screens/**/*.tsx, src/components/**/*.tsx
---

# UI Design Rules

## Nguyên tắc thiết kế

1. **Mobile-first** — design cho 380px width trước, scale lên desktop sau
2. **Tối giản** — không gradient, không shadow nặng, không animation lòe loẹt
3. **Touch-friendly** — mọi button/input ≥ 44px chiều cao
4. **Đọc nhanh** — trader cần ra quyết định trong 30 giây, không đọc paragraph dài

## Design tokens

### Màu sắc

```ts
// src/lib/colors.ts
export const colors = {
  // Semantic
  bullish: '#27500A',      // Mua, thắng, tăng
  bullishBg: '#EAF3DE',
  bearish: '#791F1F',      // Bán, thua, giảm
  bearishBg: '#FCEBEB',
  neutral: '#888780',      // Đi ngang, chờ
  warning: '#633806',
  warningBg: '#FAEEDA',
  info: '#0C447C',
  infoBg: '#E6F1FB',

  // Surface
  bg: '#FFFFFF',
  bgSecondary: '#F5F5F4',
  border: 'rgba(0,0,0,0.1)',
  borderHover: 'rgba(0,0,0,0.2)',

  // Text
  text: '#1A1A1A',
  textSecondary: '#666',
  textTertiary: '#999',
};
```

### Typography

- Font: Inter (sans), JetBrains Mono (mono cho số)
- Heading: 16-22px, weight 500
- Body: 14px, weight 400, line-height 1.6
- Label: 12-13px, color textSecondary
- Số (vốn, %, P&L): JetBrains Mono, tabular-nums

### Spacing

- Padding card: 12-16px
- Gap grid: 8px (compact), 12px (normal)
- Margin section: 16-24px

### Border radius

- Input/button: 8px (md)
- Card: 12px (lg)
- Pill/badge: 999px

## Component patterns

### Screen layout

Mọi screen tuân theo cấu trúc:

```tsx
<Screen>
  <ScreenHeader title="..." subtitle="..." onClose={...} />
  <ScreenBody>
    {/* content */}
  </ScreenBody>
  <ScreenFooter>
    {/* actions */}
  </ScreenFooter>
</Screen>
```

### Step indicator

Quy trình 5 bước dùng `<StepIndicator current={N} total={5} />`. KHÔNG dùng số La Mã hay percentage.

### Form input

- Label phía trên, không placeholder thay label
- Error state: border đỏ + text đỏ dưới input
- Validation REAL-TIME khi user blur, không đợi submit

### Buttons

- **Primary** (đen, full-width): hành động chính của screen
- **Success** (xanh lá): lưu lệnh, xác nhận nạp vốn
- **Danger** (đỏ): xóa, rút vốn lớn
- **Secondary** (outline): back, cancel
- **Ghost** (transparent): action phụ

## Anti-patterns (KHÔNG làm)

- ❌ Modal chồng modal — gây rối, khó back
- ❌ Toast tự ẩn cho thông báo quan trọng — dùng inline alert
- ❌ Icon-only button không có label — luôn có aria-label
- ❌ Màu đỏ/xanh là chỉ báo duy nhất — luôn kèm icon hoặc text (cho người mù màu)
- ❌ Auto-submit form khi user gõ — luôn yêu cầu confirm
- ❌ Xóa dữ liệu mà không có confirm dialog

## Dark mode

App SẼ support dark mode ở V2. Khi viết component:
- Dùng CSS variable hoặc Tailwind `dark:` prefix
- Test cả 2 mode trước khi merge
- Không hardcode màu trắng/đen — dùng token

## Responsive breakpoints

```ts
sm: 380px   // Mobile portrait
md: 768px   // Tablet
lg: 1024px  // Desktop
xl: 1280px  // Desktop lớn
```

Trên desktop, layout vẫn giữ max-width 480px ở giữa cho các screen flow (không dàn full-width) để UX nhất quán giữa mobile/desktop.

## Accessibility

- Mọi icon button có `aria-label`
- Form input có `<label htmlFor>` hoặc `aria-label`
- Color contrast ≥ 4.5:1 cho text thường
- Focus visible với ring 2px màu info
- Hỗ trợ keyboard nav: Tab, Enter, Esc
