import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { artSource, prepareArt } from '../art.ts'
import { open } from './browser.ts'
import { files, fingerprint, keyFor } from './cache.ts'
import { frames, readPhotos, select, type Photo } from './photos.ts'

const str = { type: 'string' } as const
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    help: { type: 'boolean', short: 'h' },
    list: { type: 'boolean' },
    software: { type: 'boolean' },
    force: { type: 'boolean' },
    scene: { ...str, multiple: true },
    group: str,
    frame: str,
    count: str,
    step: str,
    'out-dir': str,
    hour: str,
    weather: str,
    dir: str,
    bright: str,
    zoom: str,
  },
})
if (values.help || positionals.length > 1) {
  console.log(
    `pnpm shot [photos.json] [--list] [--scene 名前 … | --group bosses|regions] [--hour 時刻] [--weather 天気] [--bright 明るさ] [--dir 向き] [--zoom 段階] [--frame コマ] [--count 枚数] [--step 間隔] [--out-dir DIR] [--software] [--force]
場面の一覧は --list で見られます。--software は GPU がない時に付けます。
保存先は coverage/shots/<id>-<コマ番号>.png です。同じ名前の画像は上書きします。

自分の場面を撮る時は tools/director/photos.json の1件を写して直します。
  x, y       主人公の位置（東、南。単位は m）。地域の中心は src/world/chart.ts の places にあります
  foes       [種類, 東, 南] で敵を足します。すでにいる敵を撮る時は subject だけを書きます
  pre        撮る前に進めるコマ数。標準は60、1秒は30コマです
  subject    画面に収める敵。主人公から離れすぎているとエラーになります
  camera     [東へのずれ, 南へのずれ, 高さ, 1 m の画素数（14〜57）]。省くとゲームのカメラを使います`,
  )
  process.exit(values.help ? 0 : 1)
}
const sourceFile = positionals[0] ?? 'tools/director/photos.json'
const chosen = select(
  readPhotos(readFileSync(sourceFile, 'utf8')),
  values.scene ?? [],
  values.group,
)
if (values.list) {
  for (const p of chosen) console.log(p.id, p.label ?? '')
  process.exit(0)
}
function override(p: Photo) {
  const o = { ...p }
  for (const k of ['hour', 'bright', 'frame', 'dir', 'zoom'] as const) {
    const v = values[k]
    if (v !== undefined) {
      if (!v.trim()) throw Error(`${k} の値が必要です`)
      o[k] = Number(v)
    }
  }
  if (values.zoom !== undefined) delete o.camera
  return { ...o, weather: values.weather ?? o.weather }
}

async function run() {
  const photos = readPhotos(JSON.stringify(chosen.map(override)))
  const out = resolve(values['out-dir'] ?? 'coverage/shots')
  const count = Number(values.count ?? 1),
    step = Number(values.step ?? 1)
  const plans = photos.map((p) => ({ p, indices: frames(p, count, step) }))
  const source = artSource()
  const version = source + fingerprint(files('tools/director').filter((f) => f.endsWith('.ts')))
  const software = !!values.software
  const cache = 'node_modules/.cache/shots'
  mkdirSync(cache, { recursive: true })
  mkdirSync(out, { recursive: true })
  let browser: Awaited<ReturnType<typeof open>> | undefined
  try {
    for (const { p, indices } of plans) {
      const shots = indices.map((frame) => {
        const file = join(out, p.id + '-' + String(frame).padStart(4, '0') + '.png')
        const photo = { ...p, frame }
        // 連写では途中の描画も残像などに影響する。
        const history = JSON.stringify([version, file, indices[0]])
        const stamp = join(cache, keyFor(photo, history, frame === indices[0] ? 1 : step, software))
        return { file, frame, stamp }
      })
      if (
        !values.force &&
        shots.every(
          ({ file, stamp }) =>
            existsSync(file) &&
            existsSync(stamp) &&
            readFileSync(stamp, 'utf8') === fingerprint([file]),
        )
      ) {
        for (const { file } of shots) console.log('再利用', file)
        continue
      }
      if (!browser) {
        // oxlint-disable-next-line no-await-in-loop -- 最初の撮影の直前に1回だけ準備する。
        await prepareArt(source)
        // oxlint-disable-next-line no-await-in-loop -- 未撮影の場面がある時だけ開く。
        browser = await open(software)
      }
      console.log(`${p.label ?? p.id} を撮影します。`)
      // oxlint-disable-next-line no-await-in-loop -- 一つのブラウザで場面ごとに状態を作り直す。
      const take = await browser.page.evaluateHandle(
        async ({ file, photo }) => {
          const mod: typeof import('./photo.ts') = await import(file)
          return mod.session(photo)
        },
        { file: '/tools/director/photo.ts', photo: p },
      )
      try {
        for (const { frame, file, stamp } of shots) {
          // oxlint-disable-next-line no-await-in-loop -- 同じ場面を時系列順に進める。
          const image = await take.evaluate((capture, i) => capture(i), frame)
          const tmp = file + '.' + process.pid + '.tmp'
          writeFileSync(tmp, Buffer.from(image.split(',')[1]!, 'base64'))
          renameSync(tmp, file)
          writeFileSync(stamp, fingerprint([file]))
          console.log(file)
        }
      } finally {
        // oxlint-disable-next-line no-await-in-loop -- 次の場面を開く前に解放する。
        await take.dispose()
      }
    }
  } finally {
    await browser?.close()
  }
}
await run()
