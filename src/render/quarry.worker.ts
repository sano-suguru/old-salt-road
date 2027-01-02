import { clearance } from '../art/bake.ts'
import { isRecord } from '../core/keys.ts'
import { floored } from '../world/build.ts'
import { meets, Site } from '../world/site.ts'
import { survey } from '../world/survey.ts'
import { turf } from '../world/turf.ts'

// 断面の展開と地面の計算を、画面と別のスレッドで行う。
export type Ask =
  | { kind: 'world'; seed: number; closed: readonly string[]; decks: Site['decks'] }
  // 水位と、立っている旗。
  | { kind: 'state'; levels: Record<string, number>; flags: readonly string[] }
  | { kind: 'pack'; pack: string; url: string }
  | { kind: 'part'; pack: string; name: string }
  | { kind: 'turf'; id: number; layer: number; x: number; y: number }
export type Answer =
  | { kind: 'pack'; pack: string; names: string[] }
  | { kind: 'failed'; pack: string }
  // 受け取った量と全体の量。サーバーが長さを知らせない時、全体は0になる。
  | { kind: 'got'; pack: string; got: number; all: number }
  | {
      kind: 'part'
      name: string
      origin: [number, number, number]
      table: Uint16Array
      data: Uint8Array
    }
  | {
      kind: 'turf'
      id: number
      data: Uint8Array
      tall: number
    }

type Pack = {
  heads: Record<string, [[number, number, number], number, number]>
  body: Uint8Array<ArrayBuffer>
}
const isHeads = (v: unknown): v is Pack['heads'] =>
  isRecord(v) &&
  Object.values(v).every(
    (h) =>
      Array.isArray(h) &&
      Array.isArray(h[0]) &&
      h[0].length === 3 &&
      [...h[0], h[1], h[2]].every((n) => typeof n === 'number'),
  )
const packs = new Map<string, Promise<Pack>>()
let world: Site | undefined
const post = (a: Answer, move: Transferable[] = []) => self.postMessage(a, { transfer: move })
async function inflate(body: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function open(url: string, tell: (got: number, all: number) => void): Promise<Pack> {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw Error(url)
  const long = Number(r.headers.get('content-length'))
  let got = 0
  tell(got, long)
  const watched = r.body.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(piece, to) {
        got += piece.length
        tell(got, long)
        to.enqueue(piece)
      },
    }),
  )
  const all = await new Response(watched).arrayBuffer(),
    size = new DataView(all).getUint32(0, true)
  const heads: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, size)))
  if (!isHeads(heads)) throw Error(url)
  return { heads, body: new Uint8Array(all, 4 + size) }
}
self.onmessage = async ({ data: ask }: MessageEvent<Ask>) => {
  if (ask.kind === 'world') {
    // 草を隠す床は配置済みの物を受け取り、建物の内部や住民を作り直さない。
    world = new Site(ask.seed, survey(ask.seed, ask.closed), ask.decks)
  } else if (ask.kind === 'state') {
    if (!world) return
    const flags = new Set(ask.flags)
    world.on = (w) => meets(w, (k) => flags.has(k))
    world.survey.land.levels = ask.levels
    world.survey.land.refill()
  } else if (ask.kind === 'pack') {
    const job = open(ask.url, (got, all) => post({ kind: 'got', pack: ask.pack, got, all }))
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
    post({ kind: 'turf', id: ask.id, data, tall }, [data.buffer])
  }
}
