import type { Config } from 'tailwindcss';

// Design tokens — đồng bộ với .claude/rules/ui-design.md và src/lib/colors.ts
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    // 4 breakpoint duy nhất theo ui-design.md (mobile-first, 380px trước)
    screens: {
      sm: '380px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        // Semantic
        bullish: { DEFAULT: '#27500A', bg: '#EAF3DE' },
        bearish: { DEFAULT: '#791F1F', bg: '#FCEBEB' },
        neutral: '#888780',
        warning: { DEFAULT: '#633806', bg: '#FAEEDA' },
        info: { DEFAULT: '#0C447C', bg: '#E6F1FB' },
        // Surface
        surface: { DEFAULT: '#FFFFFF', secondary: '#F5F5F4' },
        border: { DEFAULT: 'rgba(0,0,0,0.1)', hover: 'rgba(0,0,0,0.2)' },
        // Text
        ink: { DEFAULT: '#1A1A1A', secondary: '#666666', tertiary: '#999999' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        md: '8px',
        lg: '12px',
        pill: '999px',
      },
      fontSize: {
        label: ['12px', { lineHeight: '1.4' }],
        body: ['14px', { lineHeight: '1.6' }],
        heading: ['18px', { lineHeight: '1.3' }],
      },
    },
  },
  plugins: [],
} satisfies Config;
