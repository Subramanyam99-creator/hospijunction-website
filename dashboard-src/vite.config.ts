import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Builds into the website's /hospital-dashboard/ folder (GitHub Pages).
// `npm run build`      → ../hospital-dashboard  (the real dashboard, real data only)
// `npm run build:demo` → ./demo-dist           (sample data, for previews only)
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: '/hospital-dashboard/',
  resolve: {
    alias: {
      'virtual:backend': fileURLToPath(new URL(
        mode === 'demo' ? './src/lib/backend.demo.ts' : './src/lib/backend.real.ts', import.meta.url)),
    },
  },
  build: {
    outDir: mode === 'demo' ? 'demo-dist' : '../hospital-dashboard',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
  },
}))
