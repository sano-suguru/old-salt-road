import { defineConfig } from 'vite'

// ブラウザ試験の途中で別の作業が保存されても、実行中のページを再読込しない。
export default defineConfig(({ mode }) =>
  mode === 'e2e' ? { cacheDir: 'node_modules/.vite-e2e', server: { hmr: false } } : {},
)
