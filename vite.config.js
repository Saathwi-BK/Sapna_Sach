import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const isAnalyze = process.env.ANALYZE === '1';

export default defineConfig({
  plugins: [
    react(),
    ...(isAnalyze
      ? [
          visualizer({
            filename: 'bundle-stats.json',
            template: 'raw-data',
            gzipSize: true,
          }),
        ]
      : []),
  ],
  esbuild: {
    drop: ['debugger'],
    pure: ['console.log', 'console.info', 'console.debug'],
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/') ||
              id.includes('/react-router')
            ) {
              return 'vendor';
            }
            if (id.includes('/lucide-react/')) return 'icons';
            if (id.includes('/leaflet/')) return 'maps';
          }
          return undefined;
        },
      },
    },
  },
});
