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
    ...(isSsrBuild
      ? {}
      : {
          rolldownOptions: {
            output: {
              manualChunks(id: string) {
                if (id.includes('node_modules/gsap') || id.includes('@gsap/react')) return 'vendor-gsap'
                if (id.includes('node_modules/motion') || id.includes('framer-motion')) return 'vendor-motion'
                if (id.includes('src/components/liquid-glass')) return 'vendor-glass'
                if (id.includes('node_modules/@ui-sdk')) return 'vendor-ui-sdk'
                return undefined
              },
            },
          },
        }),
  },
  ssr: {
    noExternal: ['gsap', '@gsap/react', 'motion'],
  },
}))
