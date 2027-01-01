import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: false, // Don't clear dist folder (TypeScript output is there)
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});
