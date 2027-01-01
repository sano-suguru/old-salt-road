import { clamp, mix, smooth } from '../core/math.ts'
import { rng } from '../core/rng.ts'
import { distant, scene, tones } from './ambience.ts'
import { Log, type Line } from './captions.ts'
import type { Cue, Hearing } from './cue.ts'
import { weigh } from './heart.ts'
import { use, type Recipe } from './layer.ts'
import { Channel, Mixer, lead, type BusName } from './mixer.ts'
import type { Music } from './music.ts'
import { headed, type Piece } from './pieces.ts'
import { recipe } from './recipes.ts'
import { bedNames, loadBank, type Bank, type BedName } from './samples.ts'
import { locate, rank, room, type Spot } from './space.ts'
import { Store } from './store.ts'

export type { Line } from './captions.ts'
export type Settings = { master: number; effects: number; ambience: number; mono?: boolean }

// 同時に鳴らす数。一つの音は最大で六枚ほどの波形を持つ。
export const most = 26
const alike = 4
// これより小さい音は鳴らさない。
const faint = 0.006
// 録音を待つ秒数。過ぎたら環境音も合成で始める。
const patience = 4

type Voice = {
  channel: Channel
  cue: Cue
  made: Recipe
  key: string
  gain: number
  ends: number
}
type Held = {
  cue: Cue
  made: Recipe
  voice?: Voice | undefined
  next: number
  missing: number
}
type Bed = { gain: GainNode; sources: AudioBufferSourceNode[]; to: number; quiet: number }

export class Sound {
  #ctx: BaseAudioContext | undefined
  #live: AudioContext | undefined
  #mixer: Mixer | undefined
  #store: Store | undefined
  #loading = false
  #waited = 0
  readonly #given: Bank | undefined
  readonly #music: Music | undefined
  #settings: Settings = { master: 0.8, effects: 1, ambience: 0.8 }
  readonly #rng = rng(1471, 'sound')
  readonly #log = new Log()
  #voices: Voice[] = []
  readonly #held = new Map<string, Held>()
  readonly #beds = new Map<BedName, Bed>()
  readonly #playing = new Map<Piece, Bed>()
  #time = 0
  #alarm = 0
  #clear = 0
  #still = 0
  #stake = 0
  // 昼を過ごした後の最初の鼓動だけを、夕方の一回目として鳴らす。
  #rested = false
  #nextFar = 9
  #nextOwn = 0
  #ringing: Bed | undefined

  // 試験と書き出しの道具は、自分の AudioContext と録音を渡す。
  constructor(ctx?: BaseAudioContext, bank?: Bank, music?: Music) {
    this.#ctx = ctx
    this.#given = bank
    this.#music = music
  }

  // 最初の操作の中で呼ぶ。何度呼んでもよい。
  start() {
    if (!this.#ctx) {
      try {
        this.#live = new AudioContext({ latencyHint: 'interactive' })
      } catch {
        // 音の出力がない環境でも、字幕だけで続けられるようにする。
        return
      }
      this.#ctx = this.#live
    }
    if (!this.#mixer) {
      this.#mixer = new Mixer(this.#ctx)
      this.#store = new Store(this.#ctx, this.#given, this.#music, this.#live && helper())
      this.settings(this.#settings)
    }
    this.resume()
    if (this.#given || this.#store!.bank || this.#loading) return
    this.#loading = true
    loadBank()
      .then((bank) => {
        this.#store!.bank = bank
        // 合成で始めていた環境音を、録音に差し替える。
        for (const bed of this.#beds.values()) this.#close(bed)
        this.#beds.clear()
      })
      .catch(() => {
        this.#store!.alone = true
      })
      .finally(() => {
        this.#loading = false
      })
  }
  settings(s: Settings) {
    this.#settings = s
    this.#mixer?.volume(ear(s.master), ear(s.effects), ear(s.ambience), s.mono ?? false)
  }
  pause() {
    void this.#live?.suspend().catch(() => undefined)
  }
  resume() {
    if (this.#live?.state === 'suspended') void this.#live.resume().catch(() => undefined)
  }
  // 起き上がった時と別の世界へ入る時は、前に聞いた音を残さない。
  forget() {
    this.#log.clear()
    this.#clear = 0
  }
  captions(): Line[] {
    return this.#log.read()
  }
  get playing() {
    return this.#voices.length
  }

  frame(h: Hearing, cues: readonly Cue[], dt: number) {
    if (!h.paused) this.#log.tick(dt, h.quelled)
    if (h.day > 0.55) this.#rested = true
    const { quelled } = h
    if (quelled) {
      const moving = (cue: Cue) => !cue.source || !quelled.has(cue.source)
      for (const [id, held] of this.#held) if (!moving(held.cue)) this.#held.delete(id)
      for (const voice of this.#voices) if (!moving(voice.cue)) this.#end(voice, 0.025)
      cues = cues.filter(moving)
    }
    const found = cues.map((cue) => {
      const made = recipe(cue)
      const at = locate(h, cue, made.reach)
      if (made.reach !== 'screen')
        this.#log.hear(cue, {
          turn: at.turn,
          near: clamp(1 - at.far / Math.max(8, cue.loud * 1.1)),
          floor: at.floor,
          gain: at.gain,
        })
      return { cue, made, at, score: rank(made.danger, at.gain) }
    })
    const ctx = this.#ctx
    const mixer = this.#mixer
    if (!ctx || !mixer) return
    this.#time += dt
    const now = ctx.currentTime
    this.#wait(dt)
    const place = room(h)
    mixer.enter(place, () => this.#store!.echo(place))

    // 一度に多くの音が起きた時も、残したい順に席を取る。
    for (const { cue, made, at } of found.toSorted((a, b) => b.score - a.score)) {
      if (cue.name === 'heartbeat') this.#beat(h, at, now)
      else if (cue.name === 'stake') this.#stake = 1
      if (cue.name === 'heartbeat') continue
      if (cue.id !== undefined) this.#hold(cue, made)
      else if (!h.paused || made.reach === 'screen') this.#once(cue, made, at, now)
    }
    this.#carry(h, now, dt)
    this.#sweep(h, now)
    this.#balance(dt)
    mixer.muffle(h.paused ? 0 : (h.swarm ?? 0))
    this.#surround(h, now, dt)
    this.#inside(h, now, dt)
    this.#afar(h, now, dt)
  }

  // 録音が届かない時は、環境音も合成で始める。
  #wait(dt: number) {
    const store = this.#store!
    if (store.bank || store.alone) return
    this.#waited += dt
    if (this.#waited > patience) store.alone = true
  }
  #open(bus: BusName) {
    const { ctx, buses, wet, wetFar } = this.#mixer!
    return new Channel(
      ctx,
      this.#store!,
      this.#rng,
      buses[bus],
      bus === 'far' ? wetFar : wet,
      this.#settings.mono ?? false,
    )
  }
  // 席が埋まっていれば、残す順番が最も低い音と入れ替える。
  #seat(key: string, score: number) {
    const kin = this.#voices.filter((v) => v.key === key)
    const out =
      kin.length >= alike
        ? lowest(kin)
        : this.#voices.length >= most
          ? lowest(this.#voices)
          : undefined
    if (!out) return kin.length < alike && this.#voices.length < most
    if (rank(out.made.danger, out.gain) >= score) return false
    this.#end(out, 0.03)
    return true
  }
  #end(voice: Voice, fade = 0.05) {
    voice.channel.stop(fade)
    this.#voices = this.#voices.filter((v) => v !== voice)
    this.#leaving.push(voice.channel)
  }
  #leaving: Channel[] = []
  #begin(cue: Cue, made: Recipe, at: Spot): Voice | undefined {
    const key = cue.name + (cue.who ?? '')
    if (at.gain < faint || !this.#seat(key, rank(made.danger, at.gain))) return undefined
    const bus = busOf(cue, made)
    const voice: Voice = { channel: this.#open(bus), cue, made, key, gain: at.gain, ends: Infinity }
    voice.channel.place(at, made.wet ?? 1)
    this.#voices.push(voice)
    return voice
  }
  #warn(made: Recipe, gain: number) {
    if (made.danger >= 0.4)
      this.#alarm = Math.max(this.#alarm, made.danger * Math.min(1, gain * 1.6))
    if (made.still && gain > 0.08) this.#still = Math.max(this.#still, made.still)
  }
  #once(cue: Cue, made: Recipe, at: Spot, now: number) {
    const voice = this.#begin(cue, made, at)
    if (!voice) return
    // 同じコマに重なった足音が、一つの大きな音に固まらないようにずらす。
    const late = made.reach === 'screen' ? 0 : this.#rng() * 0.012
    voice.ends = voice.channel.play(made.layers, now + lead + late, tune(cue))
    this.#warn(made, at.gain)
    // 聞こえる位置で実際に鳴った時だけ。敵の追跡状態や視界は使わない。
    this.#clear = Math.max(this.#clear, foreground(cue, at.gain * ear(this.#settings.effects)))
  }
  #hold(cue: Cue, made: Recipe) {
    const held = this.#held.get(cue.id!)
    if (held && held.cue.name === cue.name && held.cue.who === cue.who) {
      held.cue = cue
      held.made = made
      held.missing = 0
    } else {
      if (held?.voice) this.#end(held.voice)
      this.#held.set(cue.id!, { cue, made, next: 0, missing: 0 })
    }
  }
  #carry(h: Hearing, now: number, dt: number) {
    for (const [id, held] of this.#held) {
      // 30 Hzの更新の合間のコマで途切れないよう、少しの間は待つ。
      held.missing += dt
      if (h.paused || held.missing > 0.12 + dt) {
        if (held.voice) this.#end(held.voice, 0.2)
        this.#held.delete(id)
        continue
      }
      const at = locate(h, held.cue, held.made.reach)
      if (held.voice && !this.#voices.includes(held.voice)) held.voice = undefined
      if (!held.voice) {
        held.voice = this.#begin(held.cue, held.made, at)
        if (!held.voice) continue
        if (held.made.under)
          held.voice.channel.play(
            held.made.under.map((l) => ({ ...l, attack: l.attack ?? 0.15 })),
            now + lead,
            1,
            true,
          )
        held.next = now
      }
      held.voice.cue = held.cue
      if (at.gain < faint * 0.5) {
        this.#end(held.voice, 0.2)
        held.voice = undefined
        continue
      }
      if (now + 0.05 < held.next) continue
      const ends = held.voice.channel.play(
        held.made.layers,
        Math.max(now + lead, held.next),
        tune(held.cue),
      )
      const [a, b] = held.made.gap ?? [0.4, 1.6]
      held.next = Math.max(now + 0.12, ends + mix(a, b, this.#rng()))
      this.#warn(held.made, at.gain)
    }
  }
  #sweep(h: Hearing, now: number) {
    const kept: Voice[] = []
    for (const v of this.#voices) {
      if (v.ends < now) {
        v.channel.free()
        continue
      }
      const at = locate(h, v.cue, v.made.reach)
      v.gain = at.gain
      // 咆哮の尾が盾や板の音に重なる時も、位置と距離は変えない。
      if (
        this.#clear > 0 &&
        (v.cue.name === 'roar' || v.cue.name === 'growl' || v.cue.name === 'moan')
      )
        at.gain *= 0.66
      v.channel.place(at, v.made.wet ?? 1)
      if (h.paused && v.made.reach !== 'screen' && v.ends !== Infinity) {
        v.channel.stop(0.2)
        this.#leaving.push(v.channel)
      } else kept.push(v)
    }
    this.#voices = kept
    this.#leaving = this.#leaving.filter((c) => {
      if (c.ends > now) return true
      c.free()
      return false
    })
  }
  // 危険な音が鳴る間は、環境音と危険のない音を下げる。
  #balance(dt: number) {
    this.#alarm *= Math.exp(-dt * 0.75)
    this.#still = Math.max(0, this.#still - dt)
    const loud = ear(this.#settings.effects)
    const hush = this.#still > 0 && loud > 0
    const alarm = this.#alarm * loud
    const clear = smooth(0, 0.12, this.#clear) * loud
    this.#clear = Math.max(0, this.#clear - dt)
    const mixer = this.#mixer!
    mixer.duck('beds', hush ? 0.12 : Math.min(1 - 0.62 * alarm, 1 - 0.45 * clear))
    mixer.duck('far', hush ? 0.12 : Math.min(1 - 0.85 * alarm, 1 - 0.6 * clear))
    mixer.duck('things', hush ? 0.45 : Math.min(1 - 0.3 * alarm, 1 - 0.46 * clear))
    mixer.duck('self', 1 - 0.5 * alarm)
    this.#stake *= Math.exp(-dt / 7)
    if (this.#stake < 0.02) this.#stake = 0
  }

  #beat(h: Hearing, at: Spot, now: number) {
    if (h.paused) return
    const first = this.#rested && h.day < 0.55
    if (first) this.#rested = false
    const { ctx, buses, wet } = this.#mixer!
    const store = this.#store!
    const parts = store.beat(h.stakes)
    const m = weigh(h.near, h.vein, first, h.stakes)
    // 屋内では壁を抜けた低い音が残り、床板と建具が一緒に鳴る。
    const low = m.low * (h.indoors && !h.under ? 0.8 : 1)
    const pan = at.pan * 0.5
    const sound = (buffer: AudioBuffer, gain: number, cut: number, late = 0) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = m.rate
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = cut
      const level = ctx.createGain()
      level.gain.value = gain
      const side = ctx.createStereoPanner()
      side.pan.value = pan
      source.connect(filter).connect(level).connect(side).connect(buses.heart)
      const send = ctx.createGain()
      send.gain.value = 0.25
      level.connect(send).connect(wet)
      source.start(now + lead + late)
      source.addEventListener('ended', () => {
        side.disconnect()
        send.disconnect()
      })
    }
    sound(parts.thump, m.thump, low)
    sound(parts.thump, m.thump * m.deep * 0.5, 110)
    sound(parts.iron, m.iron, 700 + low * 1.4)
    sound(parts.ground, m.ground, 380, 0.12)
    // 一回目は、胸の側からの跳ね返りが遅れて届く。
    if (first) sound(parts.thump, m.thump * 0.4, 190, 1.35)
    const layers = h.under
      ? [use('rubble', 0.2, { at: 0.35, low: 1600 }), use('drop', 0.12, { at: 0.9 })]
      : h.indoors
        ? [
            use('boardCreak', 0.24, { at: 0.1, rate: 0.8 }),
            use('pane', 0.09, { at: 0.08, length: 0.5 }),
          ]
        : [use('rubble', 0.12, { at: 0.4, low: 900 })]
    if (h.near > 0.55) layers.push(use('churn', 0.5 * h.near, { at: 0.1 }))
    const channel = this.#open('heart')
    channel.place({ ...at, gain: first ? 1.3 : 0.7 + 0.3 * h.near, pan: 0, low: 15000, wet: 0.4 })
    channel.play(layers, now + lead)
    this.#leaving.push(channel)
    this.#still = Math.max(this.#still, first ? 3.2 : 1.1)
  }

  #close(bed: Bed) {
    bed.gain.disconnect()
    for (const s of bed.sources) s.stop()
  }
  #lay(buffer: AudioBuffer, from = this.#rng()): Bed {
    const { ctx, buses } = this.#mixer!
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(buses.beds)
    const sources: AudioBufferSourceNode[] = []
    const run = (to: AudioNode, side: number, offset: number) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(to, 0, side)
      source.start(0, offset)
      sources.push(source)
    }
    if (buffer.numberOfChannels > 1) run(gain, 0, from * buffer.duration)
    else {
      // 一本の録音を、半周ずらして左右から鳴らす。
      const sides = ctx.createChannelMerger(2)
      sides.connect(gain)
      const half = buffer.duration / 2
      run(sides, 0, from * half)
      run(sides, 1, (from + 1) * half)
    }
    return { gain, sources, to: 0, quiet: 0 }
  }
  // 敷いた音の大きさを変え、しばらく使わない物は片付ける。
  #fade<K>(
    from: Map<K, Bed>,
    key: K,
    to: number,
    pace: number,
    now: number,
    dt: number,
    find: () => AudioBuffer | undefined,
    start?: number,
  ) {
    let bed = from.get(key)
    if (!bed) {
      if (to < 0.004) return
      const buffer = find()
      if (!buffer) return
      from.set(key, (bed = this.#lay(buffer, start)))
    }
    bed.quiet = to < 0.004 ? bed.quiet + dt : 0
    if (bed.quiet > pace * 6 + 4) {
      this.#close(bed)
      from.delete(key)
      return
    }
    if (Math.abs(bed.to - to) < 0.006 && !(to === 0 && bed.to > 0)) return
    bed.to = to
    bed.gain.gain.setTargetAtTime(to, now, pace)
  }
  #surround(h: Hearing, now: number, dt: number) {
    const store = this.#store!
    const beds = scene(h, this.#time)
    for (const name of bedNames) {
      // 屋根や壁の内外ではすぐに替え、低い軋みは気づかないうちに替える。
      const held = this.#beds.get(name)
      const slow = name === 'dread' || name === 'strain'
      const pace = slow ? 2 : name === 'pulse' && beds.pulse < (held?.to ?? 0) ? 3 : 0.35
      this.#fade(this.#beds, name, beds[name], pace, now, dt, () => store.bed(name))
    }
    const want = new Map(tones(h, this.#time, this.#stake).map((t) => [t.name, t.gain]))
    for (const name of new Set([...this.#playing.keys(), ...want.keys()])) {
      // 追跡と楔の曲は、鳴り出す瞬間に間に合うよう、地域に入った時から読み込んでおく。
      const piece = store.music(name)
      const to = want.get(name) ?? 0
      const rising = to > (this.#playing.get(name)?.to ?? 0)
      const pace =
        name === 'stake' ? (rising ? 0.3 : 3) : name === 'chase' ? (rising ? 0.7 : 3.5) : 2.4
      const start = headed.has(name) ? 0 : undefined
      this.#fade(this.#playing, name, to, pace, now, dt, () => piece, start)
    }
    store.drop(new Set([...want.keys(), ...this.#playing.keys()]))
  }
  // 自分の体の音。傷と神の血の影響を、画面を見なくても分かるようにする。
  #inside(h: Hearing, now: number, dt: number) {
    const hurt = smooth(0.5, 0.12, h.health)
    const blood = clamp(h.vein / 4)
    const force = h.paused || h.health <= 0 ? 0 : Math.max(hurt, blood * 0.55, h.chased * 0.18)
    this.#nextOwn -= dt
    if (force > 0.06 && this.#nextOwn <= 0) {
      const channel = this.#open('self')
      channel.place({
        ...center,
        gain: 0.2 + 0.55 * force,
        low: 500 + 900 * force,
      })
      channel.play([use('ownHeart', 0.8)], now + lead)
      this.#leaving.push(channel)
      this.#nextOwn = mix(1.05, 0.52, Math.max(hurt, h.chased * 0.7))
    }
    const ring = h.paused
      ? 0
      : 0.055 * smooth(0.28, 0.05, h.health) + 0.04 * smooth(2.4, 4, h.vein) + 0.02 * this.#still
    if (!this.#ringing) {
      if (ring < 0.004) return
      this.#ringing = this.#lay(this.#store!.clip('tinnitus', 0))
    }
    if (Math.abs(ring - this.#ringing.to) > 0.003) {
      this.#ringing.to = ring
      this.#ringing.gain.gain.setTargetAtTime(ring, now, 0.8)
    }
  }
  // 遠くの物音。追われている間と、危険な音の直後には鳴らさない。
  #afar(h: Hearing, now: number, dt: number) {
    this.#nextFar -= dt
    if (this.#nextFar > 0) return
    this.#nextFar = 8 + this.#rng() * 19
    if (h.paused || h.lull || h.chased > 0.2 || this.#alarm > 0.35 || this.#still) return
    const list = distant(h)
    if (!list.length) return
    const channel = this.#open('far')
    const turn = this.#rng() * Math.PI * 2
    channel.place({
      ...center,
      turn,
      gain: 0.85,
      pan: Math.cos(turn) * 0.85,
      behind: Math.max(0, Math.sin(turn)),
      wet: 0.9,
    })
    channel.play(this.#rng.pick(list), now + lead)
    this.#leaving.push(channel)
  }
}
// 波形を作る別スレッド。使えない環境では、鳴らす時にその場で作る。
function helper() {
  try {
    return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return undefined
  }
}
// 近くの一撃の頭だけを空ける。届かない足音で周囲の音は変えない。
export function foreground(cue: Cue, gain: number) {
  if (gain < 0.16) return 0
  if (cue.name === 'block' || cue.name === 'splinter') return 0.32
  if (cue.name === 'pound' && cue.door) return 0.21
  if (cue.who === 'golm' && (cue.name === 'step' || cue.name === 'breath' || cue.name === 'drag'))
    return 0.18
  return 0
}
export const busOf = (cue: Cue, made: Pick<Recipe, 'reach' | 'danger'>): BusName =>
  made.reach === 'screen'
    ? 'screen'
    : cue.name === 'buzz'
      ? 'swarm'
      : made.danger >= 0.4 || (cue.name === 'drag' && cue.who === 'golm')
        ? 'danger'
        : 'things'
// つまみの中ほどが、聞こえる大きさの中ほどになるようにする。
const ear = (v: number) => clamp(v) ** 1.7
const lowest = (list: Voice[]) =>
  list.reduce<Voice | undefined>(
    (low, v) => (!low || rank(v.made.danger, v.gain) < rank(low.made.danger, low.gain) ? v : low),
    undefined,
  )
const center: Spot = {
  turn: 0,
  far: 0,
  gain: 1,
  pan: 0,
  behind: 0,
  low: 18000,
  high: 18,
  wet: 0,
  floor: 0,
}
// 個体ごとの声と足音の高さ。
const tune = (cue: Cue) => 0.9 + 0.2 * (cue.vary ?? 0.5)
