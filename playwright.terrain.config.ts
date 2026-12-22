import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: [
    'terrain.gallery.ts',
    'soil.gallery.ts',
    'sylvan.gallery.ts',
    'elm.gallery.ts',
    'meadow.gallery.ts',
    'cistern.gallery.ts',
    'watering.gallery.ts',
    'tributary.gallery.ts',
    'buds.gallery.ts',
    'porch.gallery.ts',
    'landmark.gallery.ts',
    'steeple.gallery.ts',
    'footpath.gallery.ts',
    'hidden-map.gallery.ts',
    'belfry.gallery.ts',
    'lantern.gallery.ts',
  ],
  outputDir: 'coverage/terrain',
})
