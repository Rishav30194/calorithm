/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults } from 'vitest/config'

// The light theme's page color (--bg in src/index.css): a manifest can't vary by theme, and
// index.html gives each theme its own (decision 0063).
const pageColor = '#ffffff'

// The app compares this with app_config.min_app_version before every sync.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
if (typeof version !== 'string') throw new Error('package.json has no version')

export default defineConfig({
  // GitHub Pages serves the app from /calorithm/. Dev and preview use the same path, so a
  // path bug shows up locally instead of only after a deploy.
  base: '/calorithm/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt' never reloads on its own, so an entry in progress is never lost: a new build
      // waits until the user selects Update on the Update available banner.
      registerType: 'prompt',
      injectRegister: 'auto',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Calorithm',
        short_name: 'Calorithm',
        description: 'Calorie and protein tracking with a weekly maintenance estimate.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: pageColor,
        theme_color: pageColor,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // wasm: the barcode scanner's decoder, so a saved pack scans offline (phase 11).
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,wasm}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    // scripts/check-bundle.mjs reads the manifest to measure the first load.
    manifest: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Integration tests need local Supabase; they run through vitest.integration.config.ts.
    exclude: [...configDefaults.exclude, 'src/**/*.integration.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/data/**'],
      exclude: ['**/*.test.{ts,tsx}', 'src/data/database.types.ts'],
      reporter: ['text-summary', 'html'],
      thresholds: {
        'src/domain/**': { lines: 90, branches: 90 },
      },
    },
  },
})
