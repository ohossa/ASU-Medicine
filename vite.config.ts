import bankManifest from './src/app/generated/bankManifest.json';
import { localApi } from './server/local-api';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type UserConfig, type Plugin } from 'vite'
import type { InlineConfig } from 'vitest/node'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

/// <reference types="vitest" />

function figmaAssetResolver(): Plugin {
  return {
    name: 'figma-asset-resolver',
    resolveId(id) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

const config: UserConfig & { test: InlineConfig } = {
  base: process.env.VITE_BASE_PATH || '/',
  esbuild: {
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
  },
  plugins: [
    localApi(),
    figmaAssetResolver(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: null,
        globPatterns: ['**/*.{js,css,png,svg,ico,woff2,mp3}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globIgnores: [
          '**/*.html',
          ...Object.keys(bankManifest).map(code => `**/${code}-*.js`),
          '**/graph-*.js',
          '**/version.json',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'asu-navigation-v3',
              fetchOptions: { cache: 'no-store' },
            },
          },
          {
            urlPattern: new RegExp('/assets/(?:' + Object.keys(bankManifest).join('|') + '|graph)-[^/]+\\.js$'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'asu-visited-banks-v2',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 70, maxAgeSeconds: 90 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
    ...(process.env.ANALYZE ? [visualizer({ open: true, gzipSize: true, brotliSize: true, filename: 'stats.html' })] : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  assetsInclude: ['**/*.svg', '**/*.csv'],
  build: {
    reportCompressedSize: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@clerk/')) {
            return 'vendor-clerk';
          }
          if (id.includes('node_modules/motion/') || id.includes('node_modules/@emotion/')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-lucide';
          }
          if (id.includes('node_modules/lz-string/') || id.includes('node_modules/zod/') || id.includes('node_modules/zustand/')) {
            return 'vendor-state';
          }
          if (id.includes('canvas-confetti') || id.includes('src/app/lib/celebrate') || id.includes('src/app/lib/sound')) {
            return 'fx-libs';
          }
        },
      },
    },
  },
  test: {
    globals: true,
    // Bound concurrent full-bank fixtures to avoid CPU/JSON-import contention.
    maxWorkers: 4,
    environment: 'happy-dom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/app/**/*.ts'],
      exclude: ['src/app/**/*.d.ts', 'node_modules/'],
    },
  },
}

export default defineConfig(config)
