import type { Answer, Ask } from './quarry.worker.ts'

// 後ろのスレッドへの窓口。地面と部品の仕事を、手の空いた方へ渡す。
export type PartData = Extract<Answer, { kind: 'part' }>
type TurfData = Extract<Answer, { kind: 'turf' }>
export class Quarry {
  private hands: Worker[]
  private load: number[]
  private packs = new Map<string, 'wait' | 'ready' | 'failed'>()
  private packOf = new Map<string, string>()
  private pending = new Map<string, (d: PartData) => void>()
  private turfs = new Map<string, (d: TurfData) => void>()
  private base: string
  private seed: Ask | undefined
  constructor(
    base: string,
    count = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)),
  ) {
    this.base = base
    this.hands = Array.from({ length: count }, (_, i) => {
      const w = new Worker(new URL('./quarry.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Answer>) => this.take(i, e.data)
      return w
    })
    this.load = this.hands.map(() => 0)
  }
  private take(i: number, a: Answer) {
    if (a.kind === 'pack') {
      for (const n of a.names) this.packOf.set(n, a.pack)
      this.packs.set(a.pack, 'ready')
    } else if (a.kind === 'failed') this.packs.set(a.pack, 'failed')
    else {
      this.load[i]!--
      if (a.kind === 'part') {
        this.pending.get(a.name)?.(a)
        this.pending.delete(a.name)
      } else {
        this.turfs.get(a.key)?.(a)
        this.turfs.delete(a.key)
      }
    }
  }
  private idle(from: number) {
    let best = from
    for (let i = from; i < this.hands.length; i++) if (this.load[i]! < this.load[best]!) best = i
    return best
  }
  world(seed: number, closed: readonly string[]) {
    this.seed = { kind: 'world', seed, closed }
    this.turfs.clear()
    for (const h of this.hands) h.postMessage(this.seed)
  }
  state(levels: Record<string, number>, flags: readonly string[]) {
    for (const h of this.hands) h.postMessage({ kind: 'state', levels, flags } satisfies Ask)
  }
  // 部品の束は、先頭の一つのスレッドだけが持つ。失敗した時はもう一度頼める。
  pack(name: string) {
    const old = this.packs.get(name)
    if (old && old !== 'failed') return
    this.packs.set(name, 'wait')
    this.hands[0]!.postMessage({
      kind: 'pack',
      pack: name,
      url: `${this.base}packs/${name}.bin`,
    } satisfies Ask)
  }
  packed(name: string) {
    return this.packs.get(name)
  }
  has(part: string) {
    return this.packOf.has(part)
  }
  part(name: string, then: (d: PartData) => void) {
    const pack = this.packOf.get(name)
    if (!pack || this.pending.has(name)) return false
    this.pending.set(name, then)
    this.load[0]!++
    this.hands[0]!.postMessage({ kind: 'part', pack, name } satisfies Ask)
    return true
  }
  turf(key: string, layer: number, x: number, y: number, then: (d: TurfData) => void) {
    if (this.turfs.has(key)) return
    this.turfs.set(key, then)
    const i = this.idle(1)
    this.load[i]!++
    this.hands[i]!.postMessage({ kind: 'turf', key, layer, x, y } satisfies Ask)
  }
  // 一度に頼む地面の数。多く頼むと、走って向きを変えた時に、新しく要る所が後ろに並ぶ。
  get room() {
    return Math.max(0, (this.hands.length - 1) * 2 - this.turfs.size)
  }
  get busy() {
    return (
      this.pending.size +
      this.turfs.size +
      [...this.packs.values()].filter((v) => v === 'wait').length
    )
  }
  close() {
    for (const h of this.hands) h.terminate()
  }
}
