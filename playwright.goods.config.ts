import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: [
    'goods.gallery.ts',
    'pantry.gallery.ts',
    'supplies.gallery.ts',
    'rations.gallery.ts',
    'caches.gallery.ts',
    'barter.gallery.ts',
    'mooring.gallery.ts',
    'supper.gallery.ts',
    'craftloop.gallery.ts',
    'spenttorch.gallery.ts',
    'frame.gallery.ts',
    'laying.gallery.ts',
    'bedside.gallery.ts',
    'swap.gallery.ts',
    'shears.gallery.ts',
    'refill.gallery.ts',
    'platter.gallery.ts',
    'stride.gallery.ts',
    'woodpile.gallery.ts',
    'flour.gallery.ts',
    'mortuary.gallery.ts',
  ],
  outputDir: 'coverage/goods',
})
