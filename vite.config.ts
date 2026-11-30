import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static SPA. `base: './'` makes the build work on Vercel, Netlify, and
// GitHub Pages (project pages served from a subpath) without extra config.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
