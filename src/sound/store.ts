import { forge, labelOf, type Made, type Order } from './forge.ts'
import type { HueName } from './hues.ts'
import type { Layer } from './layer.ts'
import { isOwn, patchNames, type Grain } from './patches.ts'
import { bedNames, type Bank, type BedName } from './samples.ts'
import { rooms, type Room } from './space.ts'
import { keysOf } from './table.ts'

export type Beat = { thump: AudioBuffer; iron: AudioBuffer; ground: AudioBuffer }
const bedSet = new Set<string>(bedNames)
export const isBed = (name: Layer['clip']): name is BedName => bedSet.has(name)

// 鳴らす波形の置き場。録音があれば録音を、なければ合成した代わりを返す。
export class Store {
  readonly #ctx: BaseAudioContext
  readonly #worker: Worker | undefined
  bank: Bank | undefined
  // 録音を待つのをやめ、環境音も合成で鳴らす。
  alone = false
  readonly #made = new Map<string, AudioBuffer[]>()
  readonly #asked = new Set<string>()
  readonly #turned = new WeakMap<AudioBuffer, AudioBuffer>()
  constructor(ctx: BaseAudioContext, bank?: Bank, worker?: Worker) {
    this.#ctx = ctx
    this.bank = bank
    this.#worker = worker
    worker?.addEventListener('message', ({ data }: MessageEvent<Made & { label: string }>) => {
      this.#put(data.label, data)
    })
    // 初めて鳴らす瞬間に計算が重ならないよう、録音のない音を先に作っておく。
    if (!worker) return
    for (const name of keysOf(rooms)) this.#ask({ kind: 'echo', name, rate: ctx.sampleRate })
    for (const take of [0, 1])
      for (const name of patchNames) this.#ask({ kind: 'patch', name, take })
    for (const stakes of [0, 1, 2, 3, 4]) this.#ask({ kind: 'beat', stakes })
  }
  #put(label: string, made: Made) {
    const buffers = (label.startsWith('beat') ? made.waves.map((x) => [x]) : [made.waves]).map(
      (sides) => {
        const buffer = this.#ctx.createBuffer(sides.length, sides[0]!.length, made.rate)
        sides.forEach((x, i) => buffer.copyToChannel(x, i))
        return buffer
      },
    )
    this.#made.set(label, buffers)
    return buffers
  }
  // 別スレッドがあれば頼み、なければその場で作る。
  #ask(order: Order) {
    const label = labelOf(order)
    const ready = this.#made.get(label)
    if (ready) return ready
    if (!this.#worker) return this.#put(label, forge(order))
    if (!this.#asked.has(label)) {
      this.#asked.add(label)
      this.#worker.postMessage(order, { transfer: [] })
    }
    return undefined
  }
  // 今すぐ鳴らす物は、別スレッドを待たずに作る。
  #now(order: Order) {
    const label = labelOf(order)
    return this.#made.get(label) ?? this.#put(label, forge(order))
  }
  takes(name: Grain) {
    return isOwn(name) ? 2 : (this.bank?.clips[name].length ?? 3)
  }
  clip(name: Grain, pick: number, back = false): AudioBuffer {
    const take = pick % this.takes(name)
    const buffer =
      (isOwn(name) ? undefined : this.bank?.clips[name][take]) ??
      this.#now({ kind: 'patch', name, take })[0]!
    if (!back) return buffer
    let turned = this.#turned.get(buffer)
    if (!turned) {
      turned = this.#ctx.createBuffer(1, buffer.length, buffer.sampleRate)
      turned.copyToChannel(buffer.getChannelData(0).toReversed(), 0)
      this.#turned.set(buffer, turned)
    }
    return turned
  }
  beat(stakes: number): Beat {
    const [thump, iron, ground] = this.#now({ kind: 'beat', stakes })
    return { thump: thump!, iron: iron!, ground: ground! }
  }
  // 次の三つは、できるまで undefined を返す。
  bed(name: BedName): AudioBuffer | undefined {
    if (this.bank) return this.bank.beds[name]
    return this.alone ? this.#ask({ kind: 'bed', name })?.[0] : undefined
  }
  hue(name: HueName): AudioBuffer | undefined {
    return this.#ask({ kind: 'hue', name })?.[0]
  }
  echo(name: Room): AudioBuffer | undefined {
    return this.#ask({ kind: 'echo', name, rate: this.#ctx.sampleRate })?.[0]
  }
  // 持続音は一つ2.5 MBある。離れた地域の分は手放す。
  drop(keep: ReadonlySet<string>) {
    const hues = [...this.#made.keys()].filter((label) => label.startsWith('hue:'))
    if (hues.length <= 6) return
    for (const label of hues)
      if (!keep.has(label.slice(4))) {
        this.#made.delete(label)
        this.#asked.delete(label)
      }
  }
  close() {
    this.#worker?.terminate()
  }
}
