/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0D14',
        slate: {
          hud: '#111622',
          line: '#1E2636',
          soft: '#2A3447',
        },
        el: {
          fire: '#F97316',
          lightning: '#EAB308',
          acid: '#84CC16',
          ice: '#38BDF8',
          dark: '#A855F7',
        },
        tier: {
          s: '#F59E0B',
          a: '#22C55E',
          b: '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      screens: {
        hud: '1280px',
      },
    },
  },
  plugins: [],
};