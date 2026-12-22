import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: 'sections.gallery.ts',
  outputDir: 'coverage/sections',
})
