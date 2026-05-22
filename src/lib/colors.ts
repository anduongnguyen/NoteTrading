// Design tokens màu sắc — nguồn sự thật duy nhất, đồng bộ với tailwind.config.ts.
// Tham chiếu: .claude/rules/ui-design.md
// Dùng `colors.*` khi cần màu trong JS (Recharts, canvas...); UI thường dùng class Tailwind.
export const colors = {
  // Semantic
  bullish: '#27500A', // Mua, thắng, tăng
  bullishBg: '#EAF3DE',
  bearish: '#791F1F', // Bán, thua, giảm
  bearishBg: '#FCEBEB',
  neutral: '#888780', // Đi ngang, chờ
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
  textSecondary: '#666666',
  textTertiary: '#999999',
} as const;

export type ColorToken = keyof typeof colors;
