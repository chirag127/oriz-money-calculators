// @ts-check
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://finance.oriz.in',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [react(), sitemap({ filter: (p) => !p.includes('/404') })],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: { '~': new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') },
    },
  },
})
