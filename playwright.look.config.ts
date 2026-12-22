import { defineConfig } from '@playwright/test'
import base from './playwright.proof.config'

// 実際の操作と対応する構図を同じ開発サーバーで確かめる。配布版・性能は別に測る。
export default defineConfig({
  ...base,
  // 見つからない操作一つで、残りの撮影を試験全体の10分まで止めない。
  use: { ...base.use, actionTimeout: 20000, navigationTimeout: 90000 },
  testMatch: ['**/*.e2e.ts', '**/*.gallery.ts'],
  outputDir: 'coverage/look',
})
