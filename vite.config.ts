import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => ({
  // The same static build can be hosted under /Yishanhe-3D/ or at a custom domain.
  // Local dev keeps Vite's default server path for HMR.
  base: './',
  define: {
    'import.meta.env.VITE_STATIC_SITE': JSON.stringify(mode === 'pages' ? '1' : '0'),
  },
  plugins: [vue()],
  build: {
    outDir: mode === 'pages' ? 'dist-pages' : 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'vue', test: /node_modules[\\/](@vue|vue)[\\/]/ },
            { name: 'connect', test: /node_modules[\\/](peerjs|qrcode|webrtc-adapter)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { fs: { deny: ['**/.git/**', '**/.env*', '**/engine/**', '**/*.pem'] } },
}))
