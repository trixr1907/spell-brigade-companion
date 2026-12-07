/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0D14',
        // Tiefenebenen: Surface 0 (Grund), 1 (Panels), 2 (Karten in Panels)
        surface: {
          0: '#0A0D14',
          1: '#0F1420',
          2: '#161D2C',
        },
        slate: {
          hud: '#111622',
          // Gedämpfter Text: auf Surface 1/2 mindestens 4,5:1 (WCAG AA).
          500: '#8E9AB0',
          600: '#7D889C',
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
        // Bahnschrift ist unter Windows vorinstalliert und wirkt technisch-kantig.
        display: ['Bahnschrift', 'Segoe UI Variable Display', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      screens: {
        hud: '1280px',
      },
    },
  },
  plugins: [],
};