import { defineConfig } from '@playwright/test'
import proof from './playwright.proof.config'

export default defineConfig({
  ...proof,
  testMatch: [
    'wildlife.gallery.ts',
    'churchyard.gallery.ts',
    'throng.gallery.ts',
    'stalking.gallery.ts',
    'market.gallery.ts',
    'corners.gallery.ts',
    'closing.gallery.ts',
    'parry.gallery.ts',
    'round.gallery.ts',
    'broken.gallery.ts',
    'willow.gallery.ts',
    'sentry.gallery.ts',
    'wrist.gallery.ts',
    'wristwalk.gallery.ts',
    'silences.gallery.ts',
    'aerie.gallery.ts',
  ],
  outputDir: 'coverage/wildlife',
})
