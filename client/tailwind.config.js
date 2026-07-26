/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          purple: '#a78bfa',
          deep: '#7c3aed',
        },
        background: {
          dark: '#0a0a0e',
          darker: '#0e0d13',
          panel: '#0f0f0f',
        },
        status: {
          success: '#4ade80',
          error: '#f87171',
          indexing: '#f5c451',
        },
        text: {
          primary: '#eef1f5',
          secondary: 'rgba(238,241,245,0.5)',
          tertiary: 'rgba(238,241,245,0.32)',
        },
        border: {
          light: 'rgba(255,255,255,0.08)',
        }
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      spacing: {
        sidebar: '284px',
      },
      keyframes: {
        'kd-pulse': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
        'kd-fade': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'kd-slide': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'kd-pulse': 'kd-pulse 1.4s ease-in-out infinite',
        'kd-fade': 'kd-fade 0.18s ease',
        'kd-slide': 'kd-slide 0.22s ease',
      },
    },
  },
  plugins: [],
}
