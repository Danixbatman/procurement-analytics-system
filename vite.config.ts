import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          charts: ['recharts'],
          utils: ['papaparse', 'lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
