import { defineConfig } from 'vite'

// ブラウザ試験ごとに専用サーバーが起動する。撮影中は変更監視も依存関係の再探索も行わない。
// 試験から追加で読み込むゲームのモジュールは、本体と同じURLから直接取得する。
export default defineConfig(({ mode }) =>
  mode === 'e2e'
    ? {
        cacheDir: 'node_modules/.vite-e2e',
        server: { hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
      }
    : {},
)
