import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    exclude: ['@react-three/rapier'],
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/ws': {
        target: 'ws://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('vite/preload-helper') ||
            normalized.includes('commonjsHelpers')
          ) {
            return 'vendor';
          }
          if (!normalized.includes('node_modules')) return;
          if (normalized.includes('/node_modules/three/')) return 'three';
          if (
            normalized.includes('/node_modules/@react-three/rapier/') ||
            normalized.includes('/node_modules/@dimforge/')
          ) {
            return 'rapier';
          }
          if (
            normalized.includes('/node_modules/@react-three/fiber/') ||
            normalized.includes('/node_modules/@react-three/drei/') ||
            normalized.includes('/node_modules/three-stdlib/')
          ) {
            return 'r3f';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/') ||
            normalized.includes('/node_modules/lucide-react/') ||
            normalized.includes('/node_modules/zustand/') ||
            normalized.includes('/node_modules/gsap/')
          ) {
            return 'vendor';
          }
        },
      },
    },
  },
});
