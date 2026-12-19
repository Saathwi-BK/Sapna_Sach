import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const isAnalyze = process.env.ANALYZE === '1';

// `npm run dev` forwards the three backend paths to the backends on this computer.
// Ports can be changed with BUILD_API_PORT / FIND_API_PORT / DEAL_API_PORT.
const local = (port) => ({ target: `http://localhost:${port}`, changeOrigin: true });

export default defineConfig({
  server: {
    proxy: {
      '/api/build': local(process.env.BUILD_API_PORT || 4000),
      '/api/trade/find': local(process.env.FIND_API_PORT || 4100),
      '/api/trade/deal': local(process.env.DEAL_API_PORT || 3000),
    },
  },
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
