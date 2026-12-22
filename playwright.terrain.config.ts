import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: [
    'terrain.gallery.ts',
    'cistern.gallery.ts',
    'watering.gallery.ts',
    'buds.gallery.ts',
    'porch.gallery.ts',
    'landmark.gallery.ts',
  ],
  outputDir: 'coverage/terrain',
})
