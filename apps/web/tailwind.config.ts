import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: '#34d399',
        'accent-bright': '#6ee7b7',
        'accent-deep': '#059669',
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--c-surface-2) / <alpha-value>)',
        'surface-3': 'rgb(var(--c-surface-3) / <alpha-value>)',
        border: 'var(--c-border)',
        'border-2': 'var(--c-border-2)',
        'border-3': 'var(--c-border-3)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        'muted-2': 'rgb(var(--c-muted-2) / <alpha-value>)',
        dim: 'rgb(var(--c-dim) / <alpha-value>)',
        foreground: 'rgb(var(--c-foreground) / <alpha-value>)',
        overlay: 'rgb(var(--c-overlay) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      fontSize: {
        'hero': ['4.5rem', { lineHeight: '1', letterSpacing: '-0.035em', fontWeight: '700' }],
        'hero-lg': ['6rem', { lineHeight: '1', letterSpacing: '-0.035em', fontWeight: '700' }],
        'hero-xl': ['7.5rem', { lineHeight: '0.95', letterSpacing: '-0.04em', fontWeight: '700' }],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
      },
      boxShadow: {
        'glow': '0 0 60px -12px rgba(52, 211, 153, 0.15)',
        'glow-sm': '0 0 30px -8px rgba(52, 211, 153, 0.12)',
        'card': 'var(--shadow-card)',
        'float': 'var(--shadow-float)',
      },
    },
  },
  plugins: [],
}

export default config
