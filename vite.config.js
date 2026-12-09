import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const siteUrl = (process.env.VITE_SITE_URL || process.env.CF_PAGES_URL || 'https://cataty.pages.dev').replace(/\/$/, '')

const ogUrlPlugin = () => ({
  name: 'cataty-og-url',
  transformIndexHtml(html) {
    return html.replaceAll('https://cataty.pages.dev', siteUrl)
  }
})

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  test: {
    environment: 'happy-dom',
    globals: true
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-vue',
              test: /node_modules[\\/](vue|@vue)[\\/]/,
              priority: 20
            },
            {
              name: 'vendor-dexie',
              test: /node_modules[\\/]dexie[\\/]/,
              priority: 20
            }
          ]
        }
      }
    }
  },
  plugins: [
    ogUrlPlugin(),
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        id: '/',
        start_url: '/',
        scope: '/',
        name: 'Cataty — Catatan Keuangan Pribadi',
        short_name: 'Cataty',
        description:
          'Aplikasi pencatatan keuangan pribadi offline-first, akurat secara ledger, dengan cadangan Google Drive.',
        lang: 'id',
        categories: ['finance', 'productivity'],
        theme_color: '#0369A1',
        background_color: '#F0F9FF',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml'
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 3500000,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        globIgnores: ['**/og-image.png', '**/og-image.svg', '**/oauth-logo-120x120.png'],
        navigateFallbackDenylist: [/^\/(privacy|terms)(\.html)?$/]
      }
    })
  ]
})
