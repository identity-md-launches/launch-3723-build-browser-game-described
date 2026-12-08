import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PROTECTED FILE. Builders must not change it; the platform rebuilds every game
// with this exact config and ignores a delivered dist/.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 4000,
  },
});
