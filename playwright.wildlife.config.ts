import { defineConfig } from '@playwright/test'
import proof from './playwright.proof.config'

export default defineConfig({
  ...proof,
  testMatch: [
    'wildlife.gallery.ts',
    'throng.gallery.ts',
    'stalking.gallery.ts',
    'market.gallery.ts',
  ],
  outputDir: 'coverage/wildlife',
})
