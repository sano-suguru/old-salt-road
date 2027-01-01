// tools/bake.ts が public/packs へまとめた断面を読む。大きな部品をもう一度刻まずに済ませる。
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import type { bake } from '../src/art/bake.ts'
import { packs } from '../src/art/parts/index.ts'
import { isRecord, keysOf } from '../src/core/keys.ts'

const home = path.resolve(import.meta.dirname, '../public/packs')
export const packFiles = keysOf(packs).map((name) => `public/packs/${name}.bin`)
type Head = [origin: [number, number, number], at: number, size: number]
type Heads = Record<string, Head>
const numbers = (v: unknown, n: number) =>
  Array.isArray(v) && v.length === n && v.every(Number.isFinite)
const isHeads = (v: unknown): v is Heads =>
  isRecord(v) &&
  Object.values(v).every((h) => Array.isArray(h) && numbers(h[0], 3) && numbers(h.slice(1), 2))
const open = new Map<string, { all: Buffer; heads: Heads; from: number }>()
function pack(name: string) {
  const old = open.get(name)
  if (old) return old
  const file = path.join(home, `${name}.bin`)
  if (!fs.existsSync(file)) throw Error(`${file} がない。先に node tools/bake.ts を実行する`)
  const all = fs.readFileSync(file),
    size = all.readUInt32LE(0)
  const heads: unknown = JSON.parse(all.toString('utf8', 4, 4 + size))
  if (!isHeads(heads)) throw Error(`${file} の見出しを読めない`)
  const made = { all, heads, from: 4 + size }
  open.set(name, made)
  return made
}
export function packed(part: string): ReturnType<typeof bake> | undefined {
  const name = keysOf(packs).find((k) => part in packs[k])
  if (!name) return undefined
  const { all, heads, from } = pack(name),
    [origin, at, size] = heads[part]!
  const raw = zlib.inflateRawSync(all.subarray(from + at, from + at + size)),
    count = raw.readUInt32LE(0)
  const table = Array.from({ length: count * 6 }, (_, i) => raw.readUInt16LE(4 + i * 2))
  let ink = 4 + count * 12
  const total = table.reduce(
    (n, _, i) => (i % 6 ? n : n + table[i + 3]! * table[i + 4]! * table[i + 5]!),
    0,
  )
  const bricks = Array.from({ length: count }, (_, i) => {
    const row = i * 6,
      [x, y, z] = [table[row]!, table[row + 1]!, table[row + 2]!],
      [w, d, h] = [table[row + 3]!, table[row + 4]!, table[row + 5]!],
      data = new Uint8Array(w * d * h * 2)
    for (let q = 0; q < w * d * h; q++, ink++) {
      data[q * 2] = raw[ink]!
      data[q * 2 + 1] = raw[ink + total]!
    }
    return { x, y, z, w, d, h, data }
  })
  return { bricks, origin }
}
