import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: isSsrBuild ? 'node22' : 'es2022',
    cssCodeSplit: true,
    sourcemap: false,
  },
  ssr: {
    noExternal: ['gsap', '@gsap/react', 'motion'],
  },
}))
