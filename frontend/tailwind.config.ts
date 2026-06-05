import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'vault-bg': '#0C0E14',
        'vault-surface': '#13161F',
        'vault-surface-2': '#1A1E2A',
        'vault-surface-3': '#222737',
        'vault-border': '#252A38',
        'vault-border-2': '#2F3547',
        'vault-accent': '#F0A500',
        'vault-accent-hover': '#D4920A',
        'vault-accent-muted': 'rgba(240,165,0,0.12)',
        'vault-text': '#EDEAE4',
        'vault-text-2': '#A8A49D',
        'vault-text-3': '#6B6862',
        'vault-success': '#22C55E',
        'vault-error': '#EF4444',
        'vault-warning': '#F59E0B',
        'vault-info': '#3B82F6',
        'cat-links': '#60A5FA',
        'cat-images': '#34D399',
        'cat-videos': '#A78BFA',
        'cat-pdfs': '#F87171',
        'cat-notes': '#FBBF24',
        'cat-audio': '#F472B6',
      },
      fontFamily: {
        display: ['var(--font-syne)', 'sans-serif'],
        sans: ['var(--font-geist)', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'monospace'],
      },
      maxWidth: {
        content: '1280px',
      },
      zIndex: {
        header: '10',
        sidebar: '20',
        'modal-backdrop': '40',
        modal: '50',
        toast: '60',
        tooltip: '70',
      },
    },
  },
  plugins: [],
};

export default config;
