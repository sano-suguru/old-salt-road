import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'
export default defineConfig({
  ...base,
  testMatch: ['audio.e2e.ts', 'echo.e2e.ts'],
  outputDir: 'coverage/echo',
})
