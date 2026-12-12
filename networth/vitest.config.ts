import { defineConfig } from 'vitest/config'

// Package-local config with root:__dirname — fleet gotcha: a stray parent
// vitest config would otherwise be picked up.
export default defineConfig({
  root: __dirname,
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.{test,spec}.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**/*.ts'],
      exclude: ['src/**/*.{test,spec}.ts'],
    },
  },
})
