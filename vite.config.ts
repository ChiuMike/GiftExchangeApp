import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/GiftExchangeApp/',
  plugins: [react()],
  // older guest iPhones must not get a blank page
  build: { target: ['es2020', 'safari14', 'chrome87', 'edge88', 'firefox78'] },
  test: {
    environment: 'node',
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
