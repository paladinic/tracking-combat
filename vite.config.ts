import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Combat Moves',
        short_name: 'Combat',
        description: 'Record your moves and battle with them',
        theme_color: '#0a0a0f',
        background_color: '#0a0a0f',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/storage\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tfjs-models',
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/tfhub\.dev\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tfhub-models',
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mediapipe-wasm',
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      // pose-detection imports @mediapipe/pose at the top level even when using MoveNet.
      // Stub it out so Vite doesn't fail trying to find named exports from the CJS package.
      '@mediapipe/pose': path.resolve(__dirname, 'src/stubs/mediapipe-pose-stub.ts'),
    },
  },
  optimizeDeps: {
    // tasks-vision loads WASM from CDN — pre-bundling breaks its async initialisation
    exclude: ['@mediapipe/tasks-vision'],
    // Keep TF.js pre-bundled; its CJS deps (long.js) crash if served raw
    include: [
      '@tensorflow/tfjs-core',
      '@tensorflow/tfjs-backend-webgl',
      '@tensorflow/tfjs-converter',
      '@tensorflow-models/pose-detection',
    ],
  },
});
