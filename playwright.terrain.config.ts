import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: 'terrain.gallery.ts',
  outputDir: 'coverage/terrain',
})
