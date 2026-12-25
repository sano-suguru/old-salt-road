import { clamp } from '../core/math.ts'
import type { Rng } from '../core/rng.ts'
import type { Layer } from './layer.ts'
import { rooms, type Room, type Spot } from './space.ts'
import { isBed, type Store } from './store.ts'
import { keysOf, tableOf } from './table.ts'

// 予約が過去の時刻にならないだけの余裕（秒）。
export const lead = 0.004
// 片側だけのスピーカーや耳でも聞こえるよう、真横でも反対側に少し残す。
const lanes = (pan: number) => {
  const a = ((pan * 0.92 + 1) * Math.PI) / 4
  return [Math.cos(a), Math.sin(a)] as const
}
type Side = { gain: GainNode; delay: DelayNode; shade: BiquadFilterNode }

// 場所を持つ一つの音。何枚かの波形をまとめて、距離と向きと遮蔽を付ける。
export class Channel {
  readonly #ctx: BaseAudioContext
  readonly #store: Store
  readonly #rng: Rng
  readonly #in: GainNode
  readonly #low: BiquadFilterNode
  readonly #high: BiquadFilterNode
  readonly #shelf: BiquadFilterNode
  readonly #sides: Side[] = []
  readonly #send: GainNode
  readonly #tail: AudioNode[]
  readonly #live = new Set<AudioScheduledSourceNode>()
  readonly #last = new Map<string, number>()
  readonly #mono: boolean
  #placed = false
  ends = 0
  constructor(
    ctx: BaseAudioContext,
    store: Store,
    rng: Rng,
    out: AudioNode,
    wet: AudioNode,
    mono: boolean,
  ) {
    this.#ctx = ctx
    this.#store = store
    this.#rng = rng
    this.#mono = mono
    this.#in = ctx.createGain()
    this.#low = ctx.createBiquadFilter()
    this.#low.type = 'lowpass'
    this.#low.Q.value = 0.3
    this.#high = ctx.createBiquadFilter()
    this.#high.type = 'highpass'
    this.#high.Q.value = 0.3
    this.#shelf = ctx.createBiquadFilter()
    this.#shelf.type = 'highshelf'
    this.#shelf.frequency.value = 2600
    this.#in.connect(this.#low).connect(this.#high).connect(this.#shelf)
    const merge = ctx.createChannelMerger(2)
    for (const side of [0, 1]) {
      const gain = ctx.createGain()
      const delay = ctx.createDelay(0.01)
      const shade = ctx.createBiquadFilter()
      shade.type = 'highshelf'
      shade.frequency.value = 3200
      this.#shelf.connect(delay).connect(shade).connect(gain).connect(merge, 0, side)
      this.#sides.push({ gain, delay, shade })
    }
    this.#send = ctx.createGain()
    this.#shelf.connect(this.#send).connect(wet)
    merge.connect(out)
    this.#tail = [this.#in, merge, this.#send]
  }
  place(at: Spot, wet = 1) {
    const now = this.#ctx.currentTime
    const set = (p: AudioParam, v: number, pace = 0.03) => {
      if (this.#placed) p.setTargetAtTime(v, now, pace)
      else p.setValueAtTime(v, now)
    }
    set(this.#in.gain, at.gain, 0.05)
    set(this.#low.frequency, Math.min(at.low, this.#ctx.sampleRate * 0.45), 0.08)
    set(this.#high.frequency, at.high, 0.08)
    // 手前（背後）の音は明るさを失わせ、奥の音とは音色で区別する。
    set(this.#shelf.gain, -11 * at.behind)
    const gains = lanes(at.pan)
    this.#sides.forEach((s, side) => {
      const away = Math.max(0, side ? -at.pan : at.pan)
      set(s.gain.gain, gains[side]! * 1.2)
      set(s.shade.gain, -9 * away)
      // 一つにまとめて聞く時は、耳の間の時間差が音を濁らせる。
      set(s.delay.delayTime, this.#mono ? 0 : 0.0006 * away)
    })
    set(this.#send.gain, at.wet * wet)
    this.#placed = true
  }
  #take(name: string, takes: number, only?: number) {
    if (only !== undefined) return only
    let n = this.#rng.int(takes)
    if (takes > 1 && n === this.#last.get(name)) n = (n + 1) % takes
    this.#last.set(name, n)
    return n
  }
  // 終わる時刻を返す。endless なら止めるまで鳴らす。
  play(layers: readonly Layer[], at: number, tune = 1, endless = false) {
    let ends = at
    for (const l of layers) {
      const bed = isBed(l.clip)
      const buffer = isBed(l.clip)
        ? this.#store.bed(l.clip)
        : this.#store.clip(l.clip, this.#take(l.clip, this.#store.takes(l.clip), l.only), l.back)
      if (!buffer) continue
      const ctx = this.#ctx
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const speed = (l.rate ?? 1) * tune * (0.98 + 0.04 * this.#rng())
      const begin = at + (l.at ?? 0)
      const bend = l.bend ?? 1
      const natural = buffer.duration / (speed * (1 + bend) * 0.5)
      const loops = bed || endless
      const long = loops ? (l.length ?? 1.5) : Math.min(natural, l.length ?? natural)
      source.playbackRate.setValueAtTime(speed, begin)
      if (bend !== 1) source.playbackRate.exponentialRampToValueAtTime(speed * bend, begin + long)
      source.loop = loops
      let node: AudioNode = source
      const shape = (type: BiquadFilterType, hz: number, gain = 0, q = 0.7) => {
        const f = ctx.createBiquadFilter()
        f.type = type
        f.frequency.value = hz
        f.gain.value = gain
        f.Q.value = q
        node = node.connect(f)
      }
      if (l.low) shape('lowpass', l.low)
      if (l.high) shape('highpass', l.high)
      if (l.peak) shape('peaking', l.peak[0], l.peak[1], 1.6)
      const gain = ctx.createGain()
      const attack = l.attack ?? 0.002
      gain.gain.setValueAtTime(0, begin)
      gain.gain.linearRampToValueAtTime(l.gain, begin + attack)
      if (!endless) {
        const cut = loops || (l.length !== undefined && l.length < natural)
        const fade = begin + Math.max(attack, long * (cut ? 0.5 : 0.95))
        gain.gain.setValueAtTime(l.gain, fade)
        gain.gain.linearRampToValueAtTime(0, begin + long)
      }
      node = node.connect(gain)
      if (l.shake) {
        const sway = ctx.createGain()
        sway.gain.value = 1 - l.shake[1] / 2
        const wave = ctx.createOscillator()
        wave.frequency.value = l.shake[0]
        const depth = ctx.createGain()
        depth.gain.value = l.shake[1] / 2
        wave.connect(depth).connect(sway.gain)
        wave.start(begin)
        this.#track(wave, begin + long)
        node = node.connect(sway)
      }
      node.connect(this.#in)
      const offset = loops ? this.#rng() * buffer.duration : 0
      source.start(begin, offset)
      this.#track(source, endless ? undefined : begin + long + 0.01)
      if (!endless) ends = Math.max(ends, begin + long)
    }
    this.ends = Math.max(this.ends, ends)
    return ends
  }
  #track(source: AudioScheduledSourceNode, until?: number) {
    this.#live.add(source)
    source.addEventListener('ended', () => {
      this.#live.delete(source)
      source.disconnect()
    })
    if (until !== undefined) source.stop(until)
  }
  // 急に切ると雑音になるので、短く絞ってから止める。
  stop(fade = 0.05) {
    const now = this.#ctx.currentTime
    this.#in.gain.cancelScheduledValues(now)
    this.#in.gain.setTargetAtTime(0, now, fade / 3)
    this.#send.gain.setTargetAtTime(0, now, fade / 3)
    for (const s of this.#live) s.stop(now + fade * 1.5)
    this.ends = now + fade * 1.5
  }
  free() {
    for (const node of this.#tail) node.disconnect()
  }
}

type Fader = { node: GainNode; to: number }
export type BusName = 'danger' | 'things' | 'heart' | 'self' | 'swarm' | 'screen' | 'beds' | 'far'
// 標準の釣り合い。数メートル先の危険な音が、最も濃い環境音より先に耳に入る大きさにする。
const fixed: Record<BusName, number> = {
  danger: 1.6,
  things: 1.25,
  heart: 1.3,
  self: 1,
  swarm: 1.6,
  screen: 1.1,
  beds: 0.58,
  far: 0.75,
}

// 何も塞いでいない時の、低い音だけを通す境目（Hz）。
const clear = 15500
export const muffled = (amount: number) => clear * (420 / clear) ** clamp(amount)
// 音の行き先と残響、最後の頭打ち。
export class Mixer {
  readonly ctx: BaseAudioContext
  readonly buses: Record<BusName, GainNode>
  // 残響への入口。音量の設定は、効果音と環境音で別に掛ける。
  readonly wet: GainNode
  readonly wetFar: GainNode
  readonly #echo: GainNode
  readonly #ducks = new Map<BusName, Fader>()
  readonly #master: GainNode
  readonly #effects: GainNode
  // 耳元の虫と画面の音。こもらせずに通す。
  readonly #plain: GainNode
  readonly #veil: BiquadFilterNode
  #muffled = 0
  readonly #ambience: GainNode
  readonly #rooms = new Map<Room, Fader>()
  #room: Room | undefined
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx
    this.#master = ctx.createGain()
    this.#effects = ctx.createGain()
    this.#ambience = ctx.createGain()
    this.#plain = ctx.createGain()
    this.#veil = ctx.createBiquadFilter()
    this.#veil.type = 'lowpass'
    this.#veil.Q.value = 0.3
    this.#veil.frequency.value = clear
    this.#effects.connect(this.#veil)
    this.#ambience.connect(this.#veil)
    this.#veil.connect(this.#master)
    this.#plain.connect(this.#master)
    // 大きな音が重なった時だけ全体を押さえ、残った頂点を滑らかに丸める。
    const press = ctx.createDynamicsCompressor()
    press.threshold.value = -9
    press.knee.value = 6
    press.ratio.value = 8
    press.attack.value = 0.003
    press.release.value = 0.16
    const trim = ctx.createGain()
    // 圧縮器が自動で足す音量を戻す。
    trim.gain.value = 0.62
    const limit = ctx.createWaveShaper()
    limit.curve = curve()
    this.#master.connect(press).connect(trim).connect(limit).connect(ctx.destination)
    this.wet = ctx.createGain()
    this.wetFar = ctx.createGain()
    this.#echo = ctx.createGain()
    this.wet.connect(this.#echo)
    this.wetFar.connect(this.#echo)
    this.buses = tableOf(keysOf(fixed), (name) => {
      const bus = ctx.createGain()
      bus.gain.value = fixed[name]
      bus.connect(
        name === 'beds' || name === 'far'
          ? this.#ambience
          : name === 'swarm' || name === 'screen'
            ? this.#plain
            : this.#effects,
      )
      this.#ducks.set(name, { node: bus, to: fixed[name] })
      return bus
    })
  }
  volume(master: number, effects: number, ambience: number, mono: boolean) {
    const now = this.ctx.currentTime
    this.#master.gain.setTargetAtTime(master, now, 0.03)
    this.#effects.gain.setTargetAtTime(effects, now, 0.03)
    this.#plain.gain.setTargetAtTime(effects, now, 0.03)
    this.#ambience.gain.setTargetAtTime(ambience, now, 0.03)
    this.wet.gain.setTargetAtTime(effects * 1.3, now, 0.03)
    this.wetFar.gain.setTargetAtTime(ambience * 0.75, now, 0.03)
    this.#master.channelCount = mono ? 1 : 2
    this.#master.channelCountMode = mono ? 'explicit' : 'max'
  }
  // 耳を塞がれたように、虫と画面の音のほかをこもらせる。
  muffle(amount: number) {
    if (Math.abs(amount - this.#muffled) < 0.02 && (amount || !this.#muffled)) return
    this.#muffled = amount
    const now = this.ctx.currentTime
    this.#veil.frequency.setTargetAtTime(muffled(amount), now, 0.08)
  }
  // ほかの音を引かせる。引く時は速く、戻す時はゆっくり。
  duck(name: BusName, amount: number) {
    const fader = this.#ducks.get(name)!
    const to = fixed[name] * amount
    if (Math.abs(fader.to - to) < 0.012) return
    const pace = to < fader.to ? 0.05 : 0.5
    fader.to = to
    fader.node.gain.setTargetAtTime(to, this.ctx.currentTime, pace)
  }
  // 戸口を越えた時は、響きを短く交差させる。波形ができるまでは前の場所の響きを保つ。
  enter(room: Room, find: () => AudioBuffer | undefined) {
    if (room === this.#room) return
    if (!this.#rooms.has(room)) {
      const buffer = find()
      if (!buffer) return
      const convolver = this.ctx.createConvolver()
      convolver.normalize = false
      convolver.buffer = buffer
      const node = this.ctx.createGain()
      node.gain.value = 0
      this.#echo.connect(node).connect(convolver).connect(this.#veil)
      this.#rooms.set(room, { node, to: 0 })
    }
    const first = this.#room === undefined
    this.#room = room
    for (const [name, fader] of this.#rooms) {
      const to = name === room ? rooms[name].out : 0
      if (to === fader.to) continue
      fader.to = to
      if (first) fader.node.gain.value = to
      else fader.node.gain.setTargetAtTime(to, this.ctx.currentTime, 0.12)
    }
  }
}
function curve() {
  const out = new Float32Array(2049)
  for (let i = 0; i < out.length; i++) {
    const x = i / 1024 - 1
    const a = Math.abs(x)
    // 0.7までは素通しにし、そこから0.95へ滑らかに寄せる。
    out[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25))
  }
  return out
}
