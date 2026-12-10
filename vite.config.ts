import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' lets the same build run on Vercel (root) and GitHub Pages (/repo-name/)
const BUILD = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' '); // Thai time

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: { clientsClaim: true, skipWaiting: true },
      includeAssets: ['apple-touch-icon.png', 'icon-192.png'],
      manifest: {
        name: 'Health Score',
        short_name: 'Health Score',
        description: 'Recovery, Strain, Sleep และอายุร่างกายจากข้อมูล Apple Health',
        lang: 'th',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#2a323b',
        theme_color: '#2a323b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
