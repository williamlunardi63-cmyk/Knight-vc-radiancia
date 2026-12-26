import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const isElectronBuild = process.env.ELECTRON_BUILD === 'true';

  return {
    base: isElectronBuild ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      ...(isElectronBuild
        ? [
            {
              name: 'strip-crossorigin-for-electron',
              transformIndexHtml(html: string) {
                return html.replace(/\s+crossorigin(?:="[^"]*")?/g, '');
              },
            },
          ]
        : []),
      ...(!isElectronBuild
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['pwa-192x192.svg', 'pwa-512x512.svg'],
              manifest: {
                id: '/',
                name: 'Vazio e Luz - Hollow Knight Boss Battle',
                short_name: 'Vazio e Luz',
                description: 'A boss rush survival game.',
                theme_color: '#020617',
                background_color: '#020617',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                  {
                    src: '/pwa-192x192.svg',
                    sizes: '192x192',
                    type: 'image/svg+xml',
                    purpose: 'any maskable'
                  },
                  {
                    src: '/pwa-512x512.svg',
                    sizes: '512x512',
                    type: 'image/svg+xml',
                    purpose: 'any maskable'
                  }
                ]
              },
              workbox: {
                maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
              },
              devOptions: {
                enabled: false,
              }
            })
          ]
        : [])
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
