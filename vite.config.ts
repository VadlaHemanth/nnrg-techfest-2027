import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const designs = JSON.parse(readFileSync(new URL('./designs.json', import.meta.url), 'utf8'))
const preview = process.env.NNRG_DESIGN_PREVIEW === '1'
for (const value of [designs.events, designs.team]) {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new Error('designs.json requires Events and Team numbers from 1 to 5')
  }
}

export default defineConfig(({ isSsrBuild }) => ({
  define: {
    __DESIGN_PREVIEW__: preview,
    __PREVIEW_REVISION__: JSON.stringify(preview
      ? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
      : ''),
    __EVENTS_DESIGN__: designs.events,
    __TEAM_DESIGN__: designs.team,
  },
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
                if (
                  id.includes('node_modules/react/') ||
                  id.includes('node_modules/react-dom/') ||
                  id.includes('node_modules/scheduler/')
                ) {
                  return 'vendor-react'
                }
                if (id.includes('node_modules/gsap') || id.includes('@gsap/react')) return 'vendor-gsap'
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
