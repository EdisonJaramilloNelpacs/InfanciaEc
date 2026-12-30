import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { localApi } from './server/local.ts'

export default defineConfig({
  plugins: [
    react(),
    localApi(),
    VitePWA({
      // A new version takes over at once. web/lib/update.ts reopens the app, never during a survey.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['apple-touch-icon.png'],
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        importScripts: ['/sw-update.js'],
        globIgnores: ['sw-update.js'],
        globPatterns: ['**/*.{js,css,html,woff2,png}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        id: '/',
        start_url: '/',
        scope: '/',
        name: 'Encuestas InfanciaEc',
        short_name: 'Encuestas',
        description: 'Encuestas para el estudio de InfanciaEc',
        lang: 'es',
        display: 'standalone',
        background_color: '#f6f9fa',
        theme_color: '#1f5f8b',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
})
