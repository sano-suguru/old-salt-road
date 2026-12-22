import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: 'goods.gallery.ts',
  outputDir: 'coverage/goods',
})
