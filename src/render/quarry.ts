import type { Site } from '../world/site.ts'
import type { Answer, Ask } from './quarry.worker.ts'

// 後ろのスレッドへの窓口。地面と部品の仕事を、手の空いた方へ渡す。
export type PartData = Extract<Answer, { kind: 'part' }>
type TurfData = Extract<Answer, { kind: 'turf' }>
export class Quarry {
  private hands: Worker[]
  private load: number[]
  private packs = new Map<string, 'wait' | 'ready' | 'failed'>()
  private sizes = new Map<string, { got: number; all: number }>()
  private packOf = new Map<string, string>()
  private pending = new Map<string, (d: PartData) => void>()
  private next = 0
  private turfs = new Map<number, (d: TurfData) => void>()
  private base: string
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
    else if (a.kind === 'got') this.sizes.set(a.pack, a)
    else {
      this.load[i]!--
      if (a.kind === 'part') {
        this.pending.get(a.name)?.(a)
        this.pending.delete(a.name)
      } else {
        this.turfs.get(a.id)?.(a)
        this.turfs.delete(a.id)
      }
    }
  }
  private idle(from: number) {
    let best = from
    for (let i = from; i < this.hands.length; i++) if (this.load[i]! < this.load[best]!) best = i
    return best
  }
  // 先頭のスレッドは部品だけを展開する。
  private ground(ask: Extract<Ask, { kind: 'world' | 'state' }>) {
    for (let i = 1; i < this.hands.length; i++) this.hands[i]!.postMessage(ask)
  }
  world({ seed, survey, decks }: Site) {
    this.turfs.clear()
    this.ground({ kind: 'world', seed, closed: survey.land.closed, decks })
  }
  state(levels: Record<string, number>, flags: readonly string[]) {
    this.ground({ kind: 'state', levels, flags })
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
  // 束を受け取った割合。どれかの大きさが分かるまでは0のままにし、進み具合を後戻りさせない。
  received(names: readonly string[]) {
    let got = 0,
      all = 0
    for (const name of names) {
      const size = this.sizes.get(name),
        ready = this.packs.get(name) === 'ready'
      if (!size?.all && !ready) return 0
      if (!size) continue
      all += size.all
      // 圧縮して送られると、全体の量は圧縮後の長さになり、受け取った量の方が大きくなる。
      got += ready ? size.all : Math.min(size.got, size.all)
    }
    return all ? got / all : 1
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
  turf(layer: number, x: number, y: number, then: (d: TurfData) => void) {
    // 描画の復旧で同じ座標を頼み直しても、復旧前の返事と取り違えない。
    const id = this.next++
    this.turfs.set(id, then)
    const i = this.idle(1)
    this.load[i]!++
    this.hands[i]!.postMessage({ kind: 'turf', id, layer, x, y } satisfies Ask)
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
