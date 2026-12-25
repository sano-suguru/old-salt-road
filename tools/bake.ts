// 部品の断面を焼き、地域ごとに public/packs へまとめる。変わっていない部品は前の結果を使う。
// 使い方: node tools/bake.ts [地域または部品の名前…] [--force]
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import zlib from 'node:zlib'
import { bake, hit } from '../src/art/bake.ts'
import type { Part, Parts } from '../src/art/part.ts'
import { isRecord } from '../src/core/keys.ts'
import { packs } from '../src/art/parts/index.ts'

type Head = { mark: string; origin: readonly number[]; raw: number }
const isHead = (v: unknown): v is Head =>
  isRecord(v) &&
  typeof v['mark'] === 'string' &&
  Array.isArray(v['origin']) &&
  typeof v['raw'] === 'number'
const root = path.resolve(import.meta.dirname, '..')
const out = path.join(root, 'public/packs'),
  cache = path.join(root, 'node_modules/.cache/parts')
const partOf = (pack: string, name: string) => (packs as Record<string, Parts>)[pack]![name]!

function headOf(file: string) {
  if (!fs.existsSync(file + '.json')) return undefined
  const v: unknown = JSON.parse(fs.readFileSync(file + '.json', 'utf8'))
  return isHead(v) ? v : undefined
}

// 書き出す形を変えたら進める。
const format = '2'
const source = ['bake', 'grain', 'tones', 'shapes'].map((f) =>
  fs.readFileSync(path.join(root, `src/art/${f}.ts`)),
)
// 形の式を多くの点で読み、結果が変わったかを見分ける。
function print(p: Part) {
  const h = crypto.createHash('sha1')
  h.update(format)
  for (const s of source) h.update(s)
  h.update(JSON.stringify([p.lo, p.hi, p.growth, p.slack]))
  const n = 26,
    seen = new Float32Array(n ** 3 * 3)
  let q = 0,
    seed = 1
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 0.98 + 0.01
  for (let i = 0; i < n ** 3; i++) {
    const at = [i % n, Math.floor(i / n) % n, Math.floor(i / n / n)].map(
      (c, k) => p.lo[k]! + ((c + rand()) / n) * (p.hi[k]! - p.lo[k]!),
    )
    p.form(at[0]!, at[1]!, at[2]!)
    seen[q++] = hit.d > 0.3 ? 9 : hit.d
    seen[q++] = hit.d < 0 ? hit.tone : 0
    seen[q++] = hit.d < 0 ? hit.shade : 0
  }
  h.update(seen)
  if (p.detail) {
    const marks: number[] = []
    p.detail((x, y, z, ink, way) => marks.push(x, y, z, ink, way))
    h.update(new Float32Array(marks))
  }
  return h.digest('hex')
}

if (isMainThread) {
  const args = process.argv.slice(2),
    force = args.includes('--force'),
    only = args.filter((a) => !a.startsWith('--'))
  fs.mkdirSync(cache, { recursive: true })
  fs.mkdirSync(out, { recursive: true })
  const jobs = Object.entries(packs).flatMap(([pack, parts]) =>
    Object.keys(parts).map((name) => ({ pack, name })),
  )
  const picked = (j: { pack: string; name: string }) =>
    !only.length || only.includes(j.pack) || only.some((o) => j.name.startsWith(o))
  const size = (j: { pack: string; name: string }) => {
    const { lo, hi } = partOf(j.pack, j.name)
    return (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2])
  }
  const queue = jobs.filter(picked).toSorted((a, b) => size(b) - size(a))
  let made = 0
  await Promise.all(
    Array.from(
      { length: Math.min(os.availableParallelism(), queue.length) },
      () =>
        new Promise<void>((ok, bad) => {
          const w = new Worker(new URL(import.meta.url))
          const next = () => {
            const job = queue.shift()
            if (job) w.postMessage({ ...job, force })
            else void w.terminate().then(() => ok())
          }
          w.on('message', (r: { name: string; ms: number; count: number; mega: number }) => {
            if (r.ms) {
              made++
              console.log(r.name, `${r.ms} ms`, `${r.count} 塊`, `${r.mega.toFixed(2)} MB`)
            }
            next()
          })
          w.on('error', bad)
          next()
        }),
    ),
  )
  let raw = 0,
    packed = 0
  for (const [pack, parts] of Object.entries(packs)) {
    const heads: Record<string, [origin: readonly number[], at: number, size: number]> = {},
      data: Buffer[] = []
    let at = 0,
      whole = true
    for (const name of Object.keys(parts)) {
      const file = path.join(cache, `${pack}-${name}`)
      const head = headOf(file)
      if (!head) {
        whole = false
        break
      }
      const body = fs.readFileSync(file + '.bin')
      heads[name] = [head.origin, at, body.length]
      data.push(body)
      at += body.length
      raw += head.raw
    }
    if (!whole) {
      console.log(pack, '焼いていない部品があるのでまとめない')
      continue
    }
    const json = Buffer.from(JSON.stringify(heads)),
      long = Buffer.alloc(4)
    long.writeUInt32LE(json.length)
    const all = Buffer.concat([long, json, ...data]),
      file = path.join(out, `${pack}.bin`)
    if (!fs.existsSync(file) || !fs.readFileSync(file).equals(all)) fs.writeFileSync(file, all)
    packed += all.length
  }
  console.log(
    `焼き直し ${made} 件、計 ${(raw / 1e6).toFixed(1)} MB → ${(packed / 1e6).toFixed(1)} MB`,
  )
} else
  parentPort!.on(
    'message',
    ({ pack, name, force }: { pack: string; name: string; force: boolean }) => {
      const p = partOf(pack, name),
        file = path.join(cache, `${pack}-${name}`),
        mark = print(p)
      if (!force && headOf(file)?.mark === mark) {
        parentPort!.postMessage({ name, ms: 0 })
        return
      }
      const t = performance.now(),
        { bricks, origin } = bake(p.lo, p.hi, p.form, p.growth, p.slack, p.detail)
      // 塊の数、位置と大きさ、色、向きの順に並べる。色と向きを分けると、縮めた時に小さくなる。
      const table = new Uint16Array(2 + bricks.length * 6)
      new Uint32Array(table.buffer, 0, 1)[0] = bricks.length
      bricks.forEach((b, i) => table.set([b.x, b.y, b.z, b.w, b.d, b.h], 2 + i * 6))
      const data = Buffer.concat([
        Buffer.from(table.buffer),
        ...bricks.map((b) => Buffer.from(b.data.filter((_, i) => !(i & 1)))),
        ...bricks.map((b) => Buffer.from(b.data.filter((_, i) => i & 1))),
      ])
      fs.writeFileSync(file + '.bin', zlib.deflateRawSync(data, { level: 9 }))
      fs.writeFileSync(file + '.json', JSON.stringify({ mark, origin, raw: data.length }))
      parentPort!.postMessage({
        name,
        ms: Math.max(1, Math.round(performance.now() - t)),
        count: bricks.length,
        mega: data.length / 1e6,
      })
    },
  )
