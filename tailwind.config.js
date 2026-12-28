/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        elevated: 'var(--surface-elevated)',
        hover: 'var(--surface-hover)',
        ink: 'var(--ink)',
        muted: 'var(--ink-muted)',
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-ink': 'var(--accent-ink)',
        good: 'var(--good)',
        inaccuracy: 'var(--inaccuracy)',
        mistake: 'var(--mistake)',
        blunder: 'var(--blunder)',
        info: 'var(--info)',
      },
    },
  },
  plugins: [],
};
