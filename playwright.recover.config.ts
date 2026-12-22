import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: ['resume.e2e.ts', 'aim.e2e.ts', 'rewind.gallery.ts'],
  outputDir: 'coverage/recover',
})
