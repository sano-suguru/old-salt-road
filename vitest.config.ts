import { defineConfig } from 'vitest/config'

// 世界全体を歩く試験と一晩を通す試験は、混んだ計算機では1分を超える。
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/setup.ts',
    testTimeout: 180000,
    hookTimeout: 180000,
  },
})
