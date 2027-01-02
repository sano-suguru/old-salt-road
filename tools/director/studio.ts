import { createServer } from 'vite'
import { prepareArt } from '../art.ts'

await prepareArt()
const server = await createServer({ mode: 'e2e', server: { host: '127.0.0.1', port: 5176 } })
await server.listen()
console.log(
  '撮影画面を開いてください。',
  server.resolvedUrls!.local[0] + 'tools/director/studio.html',
)
