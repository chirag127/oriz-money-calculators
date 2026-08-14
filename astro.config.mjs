// @ts-check
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://networth.oriz.in',
  base: process.env.PUBLIC_BASE_PATH ?? '/',
})
