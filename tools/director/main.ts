import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { artSource, prepareArt } from '../art.ts'
import { open } from './browser.ts'
import { cached, files, fingerprint, keyFor, save } from './cache.ts'
import { assemble, shoot } from './movie.ts'
import { readStory, stride } from './story.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    preview: { type: 'boolean' },
    scene: { type: 'string' },
    software: { type: 'boolean' },
    force: { type: 'boolean' },
    verify: { type: 'boolean' },
    'out-dir': { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
})
if (values.help || positionals.length > 1) {
  console.log(
    `pnpm trailer [story.json] [--scene id] [--preview] [--software] [--force] [--verify] [--out-dir DIR]
--software は GPU がない時に付けます。
作例は tools/director/trailer.json、設定できる項目は tools/director/story.ts にあります。

1. --scene と --preview で1場面の構図と明るさを見ます。
2. 鼓動に合わせる場面は、--preview を外して音と動きを確かめます。pre を30増やすと、撮り始めが1秒遅くなります。
3. --verify で全体を書き出します。暗転、静止、無音として出た時刻を見直します。
変えた場面だけを撮り直します。ブラウザか FFmpeg を更新した後は --force を付けます。`,
  )
  process.exit(values.help ? 0 : 1)
}

async function run() {
  const cuts = readStory(
    readFileSync(positionals[0] ?? 'tools/director/trailer.json', 'utf8'),
    values.scene,
  )
  const skip = stride(!!values.preview),
    software = !!values.software
  const out = resolve(values['out-dir'] ?? '../herzgrab-renders')
  const cache = join(out, 'cache')
  const output = join(
    out,
    'HERZGRAB' +
      (values.scene ? '-' + values.scene : '') +
      (values.preview ? '.preview' : '') +
      '.mp4',
  )
  for (const tool of ['ffmpeg', 'ffprobe']) execFileSync(tool, ['-version'])
  const source = artSource()
  const version = source + fingerprint(files('tools/director').filter((f) => f.endsWith('.ts')))
  const parts = cuts.map((cut) => ({ cut, key: keyFor(cut, version, skip, software) }))
  mkdirSync(cache, { recursive: true })
  const temp = mkdtempSync(join(cache, 'work-'))
  let session: Awaited<ReturnType<typeof open>> | undefined
  try {
    for (const [i, { cut, key }] of parts.entries()) {
      const base = join(cache, key)
      const reuse = !values.force && cached(base)
      console.log(`[${i + 1}/${parts.length}] ${cut.id} を${reuse ? '再利用' : '撮影'}します。`)
      if (reuse) continue
      if (!session) {
        // oxlint-disable-next-line no-await-in-loop -- 最初の撮影の直前に1回だけ準備する。
        await prepareArt(source)
        // oxlint-disable-next-line no-await-in-loop -- 未撮影のカットがある時だけ開く。
        session = await open(software)
      }
      const dir = join(temp, cut.id)
      mkdirSync(dir)
      // oxlint-disable-next-line no-await-in-loop -- 全カットで同じ描画装置を使う。
      await shoot(session.page, cut, skip, dir)
      save(dir, base)
    }
    renameSync(assemble(parts, cache, temp, skip, !!values.verify), output)
    console.log(output)
  } finally {
    rmSync(temp, { recursive: true, force: true })
    await session?.close()
  }
}
await run()
