import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/GiftExchangeApp/',
  plugins: [react()],
  // the second e2e dev server sets this, so it does not share the first one's pre-bundle folder
  cacheDir: process.env.GIFT_VITE_CACHE,
  // older guest iPhones must not get a blank page
  build: { target: ['es2020', 'safari14', 'chrome87', 'edge88', 'firefox78'] },
  test: {
    environment: 'node',
    // .superpowers/ holds review workspace files (git-ignored), not tests to run
    exclude: [...configDefaults.exclude, 'e2e/**', '.superpowers/**', '**/.claude/**'],
  },
})
