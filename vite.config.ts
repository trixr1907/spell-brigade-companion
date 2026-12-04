import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative Pfade: läuft auf der Domain-Wurzel und in Unterordnern (z. B. GitHub Pages).
  base: './',
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});