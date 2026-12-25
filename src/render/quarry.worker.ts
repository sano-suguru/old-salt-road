import { clearance } from '../art/bake.ts'
import { build, floored } from '../world/build.ts'
import type { Site } from '../world/site.ts'
import { turf } from '../world/turf.ts'

// 断面の展開と地面の計算を、画面と別のスレッドで行う。
export type Ask =
  | { kind: 'world'; seed: number; closed: readonly string[] }
  | { kind: 'levels'; levels: Record<string, number> }
  | { kind: 'pack'; pack: string; url: string }
  | { kind: 'part'; pack: string; name: string }
  | { kind: 'turf'; key: string; layer: number; x: number; y: number }
export type Answer =
  | { kind: 'pack'; pack: string; names: string[] }
  | { kind: 'failed'; pack: string }
  | {
      kind: 'part'
      name: string
      origin: [number, number, number]
      table: Uint16Array
      data: Uint8Array
    }
  | {
      kind: 'turf'
      key: string
      layer: number
      x: number
      y: number
      data: Uint8Array
      tall: number
    }

type Pack = { heads: Record<string, [[number, number, number], number, number]>; body: Uint8Array }
const packs = new Map<string, Promise<Pack>>()
let world: Site | undefined
const post = (a: Answer, move: Transferable[] = []) =>
  (self as unknown as { postMessage: (a: Answer, t: Transferable[]) => void }).postMessage(a, move)
async function inflate(body: Uint8Array) {
  const stream = new Blob([body as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function open(url: string): Promise<Pack> {
  const r = await fetch(url)
  if (!r.ok) throw Error(url)
  const all = await r.arrayBuffer(),
    size = new DataView(all).getUint32(0, true)
  return {
    heads: JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, size))) as Pack['heads'],
    body: new Uint8Array(all, 4 + size),
  }
}
self.onmessage = async ({ data: ask }: MessageEvent<Ask>) => {
  if (ask.kind === 'world') world = build(ask.seed, ask.closed)
  else if (ask.kind === 'levels') {
    if (!world) return
    world.survey.land.levels = ask.levels
    world.survey.land.refill()
  } else if (ask.kind === 'pack') {
    const job = open(ask.url)
    packs.set(ask.pack, job)
    try {
      post({ kind: 'pack', pack: ask.pack, names: Object.keys((await job).heads) })
    } catch {
      packs.delete(ask.pack)
      post({ kind: 'failed', pack: ask.pack })
    }
  } else if (ask.kind === 'part') {
    const pack = await packs.get(ask.pack)
    const head = pack?.heads[ask.name]
    if (!pack || !head) return
    const [origin, at, size] = head
    const raw = await inflate(pack.body.subarray(at, at + size))
    const count = new DataView(raw.buffer).getUint32(0, true)
    const table = new Uint16Array(raw.buffer.slice(4, 4 + count * 12))
    const from = 4 + count * 12,
      n = (raw.length - from) / 2
    const data = new Uint8Array(n * 2)
    for (let i = 0; i < n; i++) {
      data[i * 2] = raw[from + i]!
      data[i * 2 + 1] = raw[from + n + i]!
    }
    for (let i = 0, o = 0; i < count; i++) {
      const w = table[i * 6 + 3]!,
        d = table[i * 6 + 4]!,
        h = table[i * 6 + 5]!,
        long = w * d * h * 2
      clearance(data.subarray(o, o + long), w, d, h)
      o += long
    }
    post({ kind: 'part', name: ask.name, origin, table, data }, [table.buffer, data.buffer])
  } else if (world) {
    const { land, caves, lookAt } = world.survey,
      cave = caves[ask.layer - 1]
    const { data, tall } = turf(
      cave ? undefined : land,
      ask.x,
      ask.y,
      cave ? () => cave.look : lookAt,
      cave,
      floored(world, ask.layer),
    )
    post({ kind: 'turf', key: ask.key, layer: ask.layer, x: ask.x, y: ask.y, data, tall }, [
      data.buffer,
    ])
  }
}
