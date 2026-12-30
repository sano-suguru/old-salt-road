import { build, defineConfig, send, type Plugin } from 'vite'

// js という略称で送ると、Vite がリクエストのたびにソースマップを作る。
const types: Record<string, string> = {
  js: 'text/javascript',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
}

// 操作試験の本編だけを起動時にまとめる。撮影室と試験から追加で読むモジュールは従来のURLで配る。
const game: Plugin = {
  name: 'playwright-game',
  async configureServer(server) {
    const result = await build({
      root: server.config.root,
      configFile: false,
      logLevel: 'error',
      // 試験だけで使う window.app を残し、配布用の出力先には書かない。
      define: { 'import.meta.env.DEV': 'true' },
      build: {
        copyPublicDir: false,
        write: false,
        minify: false,
        cssMinify: false,
        reportCompressedSize: false,
      },
    })
    if (!('output' in result)) throw Error('試験用の本編をまとめられない')
    const files = new Map(result.output.map((f) => ['/' + f.fileName, f]))
    server.middlewares.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      const path = req.url?.split('?')[0]
      const file = path && files.get(path === '/' ? '/index.html' : path)
      if (!file) return next()
      const data = file.type === 'chunk' ? file.code : file.source
      const ext = file.fileName.slice(file.fileName.lastIndexOf('.') + 1)
      const type = types[ext] ?? ext
      return send(req, res, typeof data === 'string' ? data : Buffer.from(data), type, {})
    })
  },
}

// 撮影中と試験中は変更監視も依存関係の再探索も行わない。
export default defineConfig(({ mode, command }) =>
  mode === 'e2e' || mode === 'playwright'
    ? {
        cacheDir: 'node_modules/.vite-e2e',
        server: { hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
        plugins: [mode === 'playwright' && command === 'serve' && game],
      }
    : {},
)
