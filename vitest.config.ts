import { defineConfig } from 'vitest/config'

// 音源の URL と一覧は Vite が解決する。
const audio = ['tests/sound.test.ts', 'tests/swarm.test.ts']

export default defineConfig({
  test: {
    globalSetup: './tests/setup.ts',
    // 世界全体を歩く試験と一晩を通す試験は、混んだ計算機では1分を超える。
    testTimeout: 180000,
    hookTimeout: 180000,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: audio,
          // Node 26 で直接 TypeScript を読む。vi.mock と import.meta.vitest は使っていない。
          experimental: { viteModuleRunner: false, nodeLoader: false },
        },
      },
      { extends: true, test: { name: 'vite', include: audio } },
    ],
  },
})
