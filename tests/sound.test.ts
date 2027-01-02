// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ代役を、ブラウザの型として渡す。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { beds as bedCuts, clips as clipCuts } from '../scripts/cuts.ts'
import sources from '../scripts/sources.json' with { type: 'json' }
import { distant, objects, scene, screenAir, tones } from '../src/sound/ambience.ts'
import { describe as caption, Log, sounds } from '../src/sound/captions.ts'
import { creatures } from '../src/sound/creatures.ts'
import type { Cue, CueName, Hearing } from '../src/sound/cue.ts'
import { pulse } from '../src/sound/heart.ts'
import { busOf, foreground, most, Sound } from '../src/sound/index.ts'
import type { Layer } from '../src/sound/layer.ts'
import { isOwn, patch, patchNames } from '../src/sound/patches.ts'
import { cueNames, danger, recipe } from '../src/sound/recipes.ts'
import { bedNames, clipNames, type Bank } from '../src/sound/samples.ts'
import table from '../src/sound/samples/table.json' with { type: 'json' }
import { fall, locate, room } from '../src/sound/space.ts'
import { spill } from '../src/sound/music.ts'
import { pieces } from '../src/sound/pieces.ts'
import { keysOf, tableOf } from '../src/sound/table.ts'
import { finales } from '../src/ui/panels/plain.ts'
import { regions as lands } from '../src/world/regions/index.ts'
import { notes, scores, voices } from '../scripts/notes.ts'

const here: Hearing = {
  x: 0,
  y: 0,
  z: 0,
  right: 0,
  region: 'road',
  indoors: false,
  under: false,
  day: 0.3,
  weather: 'clear',
  wind: 0.4,
  gust: 0.3,
  chased: 0,
  vein: 0,
  health: 1,
  near: 0,
  stakes: 0,
  around: { water: 0, fire: 0, trees: 0, blood: 0, crowd: 0 },
  paused: false,
}
const cue = (name: CueName, more: Partial<Cue> = {}): Cue => ({
  name,
  x: 3,
  y: 0,
  z: 0,
  loud: 20,
  ...more,
})
const ring = (stuff: string) => cue('bell', { stuff })
const clips = (c: Cue) => recipe(c).layers.map((l) => l.clip)
const sum = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0)
const people = ['liese', 'till', 'jost', 'berta', 'mathis']
const heroes = ['knight', 'headsman', 'hunter', 'robber']
const stuffs = 'wood stone metal flesh soft water mud grass leaves bone snow glass earth'.split(' ')
const regions =
  'ferry village field marsh mine city forest fortress flower heart road title endStop endWake endGuard'.split(
    ' ',
  )

describe('音の組み立て', () => {
  it('塔の鐘が鳴り出す前の金具と綱は、音と字幕で区別がつく', () => {
    expect(caption(ring('tug'))).toContain('金具')
    expect(caption(ring('taut'))).toContain('綱')
    expect(caption(ring('tower'))).toContain('鳴り響く')
    expect(clips(ring('tug'))).toContain('chain')
    expect(clips(ring('taut'))).toContain('bow')
    expect(clips(ring('tower'))).toEqual(['toll', 'toll'])
    expect(clips(ring('metal'))).toEqual(['handbell'])
  })
  it('支えが切れる音を敵の腱と分け、崩れる音を両端で重ねない', () => {
    const snap = cue('tendon', { stuff: 'rope' })
    expect(busOf(snap, recipe(snap))).toBe('danger')
    expect(clips(snap)).toContain('bigCreak')
    expect(clips(cue('tendon'))).not.toContain('bigCreak')
    const side = clips(cue('collapse', { stuff: 'rubble' }))
    expect(side).toContain('rubble')
    expect(side).not.toContain('collapse')
    for (const stuff of ['wood', 'stone'])
      expect(clips(cue('collapse', { stuff }))).toContain('collapse')
  })
  it('聞こえた盾、戸の板、坑夫長の一歩だけに短い間を空ける', () => {
    const signals = [
      cue('block'),
      cue('pound', { door: 'a' }),
      cue('splinter', { boards: 0 }),
      ...(['step', 'breath', 'drag'] as const).map((name) => cue(name, { who: 'golm' })),
    ]
    for (const c of signals) {
      expect(foreground(c, 0.6)).toBeGreaterThan(0)
      expect(foreground(c, 0.6)).toBeLessThan(0.4)
      expect(foreground(c, 0.02)).toBe(0)
      expect(foreground(c, 0)).toBe(0)
      expect(busOf(c, recipe(c))).toBe('danger')
    }
    expect(foreground(cue('step', { who: 'knight' }), 1)).toBe(0)
    expect(foreground(cue('pound', { stuff: 'stone' }), 1)).toBe(0)
    expect(clips(cue('pound', { stuff: 'plank' }))).not.toEqual(
      clips(cue('pound', { stuff: 'wood' })),
    )
    expect(clips(cue('splinter', { boards: 0 }))).not.toEqual(clips(cue('splinter', { boards: 1 })))
    expect(clips(cue('drag', { who: 'golm' }))).toContain('chain')
  })
  it('全ての音が、どの持ち主でも、どの材でも鳴る', () => {
    const silent = [undefined, 'unknown', ...Object.keys(creatures), ...people, ...heroes].flatMap(
      (who) =>
        cueNames
          .filter((name) => !recipe(cue(name, who ? { who } : {})).layers.length)
          .map((name) => name + ':' + who),
    )
    expect(silent).toEqual([])
    for (const name of cueNames)
      for (const stuff of [...stuffs, 'unknown'])
        expect(recipe(cue(name, { stuff })).layers.length, name + stuff).toBeGreaterThan(0)
    expect(cueNames.toSorted()).toEqual(Object.keys(sounds).toSorted())
  })
  it('敵の種類ごとに、うめきと唸りの組み立てが違う', () => {
    for (const name of ['moan', 'growl'] as const) {
      const made = Object.keys(creatures).map((who) =>
        JSON.stringify(recipe(cue(name, { who })).layers),
      )
      expect(new Set(made).size).toBe(made.length)
    }
  })
  it('敵の唸り声は住民の声や足音より危険とみなす', () => {
    const growl = danger(cue('growl', { who: 'wolf' }))
    expect(growl).toBeGreaterThan(danger(cue('step', { who: 'wolf' })))
    expect(danger(cue('step', { who: 'wolf' }))).toBeGreaterThan(danger(cue('step')))
    expect(growl).toBeGreaterThan(danger(cue('call', { who: 'liese' })))
  })
  it('合成した波形は、音があり、割れず、数でない値を含まない', () => {
    for (const name of patchNames) {
      const x = patch(name, 0)
      const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
      expect(top, name).toBeGreaterThan(0.05)
      expect(top, name).toBeLessThanOrEqual(1)
    }
    for (const name of clipNames) {
      const x = patch(name, 0)
      const power = x.reduce((s, v) => s + v * v, 0)
      expect(power, name).toBeGreaterThan(0)
      expect(Number.isFinite(power), name).toBe(true)
    }
  })
  it('楔の本数ごとに鼓動の波形が違う', () => {
    const all = [0, 1, 2, 3, 4].map((n) => pulse(n))
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]!.iron
      const b = all[i]!.iron
      expect(a.length === b.length && a.every((v, k) => v === b[k])).toBe(false)
    }
  })
})

describe('距離と向き', () => {
  it('遠いほど小さくこもり、届く距離の外では消える', () => {
    const at = [1, 4, 9, 16].map((x) => locate(here, cue('growl', { x })))
    for (let i = 1; i < at.length; i++) {
      expect(at[i]!.gain).toBeLessThan(at[i - 1]!.gain)
      expect(at[i]!.low).toBeLessThan(at[i - 1]!.low)
    }
    expect(fall(28, 20)).toBe(0)
    expect(fall(5, 40)).toBeGreaterThan(fall(5, 10))
  })
  it('左右と手前は、画面の向きに合わせる', () => {
    expect(locate(here, cue('moan')).pan).toBeGreaterThan(0.5)
    expect(locate(here, cue('moan', { x: -3 })).pan).toBeLessThan(-0.5)
    expect(locate(here, cue('moan', { x: 0, y: 3 })).behind).toBeGreaterThan(0.5)
    expect(locate(here, cue('moan', { x: 0, y: -3 })).behind).toBe(0)
    // 画面が右へ90度回れば、東の音は画面の奥から聞こえる。
    const turned = locate({ ...here, right: Math.PI / 2 }, cue('moan'))
    expect(Math.abs(turned.pan)).toBeLessThan(0.01)
    expect(turned.turn).toBeCloseTo(-Math.PI / 2)
  })
  it('壁と床を隔てた音は、小さくこもる', () => {
    const open = locate(here, cue('moan'))
    const wall = locate(here, cue('moan', { muffle: 0.8 }))
    expect(wall.gain).toBeLessThan(open.gain)
    expect(wall.low).toBeLessThan(1500)
    const inside = { ...here, indoors: true }
    expect(locate(inside, cue('moan', { z: 3 })).floor).toBe(1)
    expect(locate(inside, cue('moan', { z: -3 })).floor).toBe(-1)
    expect(locate(here, cue('caw', { z: 6 })).floor).toBe(0)
  })
  it('場所ごとに響きを変える', () => {
    const kinds = [
      room(here),
      room({ region: 'village', indoors: true, under: false }),
      room({ region: 'fortress', indoors: true, under: false }),
      room({ region: 'mine', indoors: false, under: true }),
      room({ region: 'heart', indoors: false, under: true }),
    ]
    expect(new Set(kinds).size).toBe(kinds.length)
  })
})

describe('環境音', () => {
  it('地域と結末ごとに違う曲を持ち、追われると追跡の曲を加える', () => {
    const first = regions.map((region) => {
      const all = Array.from({ length: 60 }, (_, i) => tones({ ...here, region }, i * 5, 0))
      return all.find((l) => l.length)?.[0]?.name
    })
    expect(new Set(first).size).toBe(regions.length)
    const chase = tones({ ...here, chased: 1 }, 0, 0).find((t) => t.name === 'chase')
    expect(chase?.gain).toBeGreaterThan(0)
  })
  it('村の節は、夜の三度に一度だけ鳴らし、昼には鳴らさない', () => {
    const turns = [0, 1, 2, 3, 4, 5]
    for (const day of [0, 1]) {
      const village = { ...here, region: 'village', day }
      const heard = turns.filter((turn) =>
        tones(village, turn * 97 + 40, 0).some((t) => t.name === 'tune' && t.gain > 0),
      )
      expect(heard).toEqual(day ? [] : [0, 3])
    }
  })
  it('用意した曲は、島の地域か画面のどこかで必ず選ばれる', () => {
    const places = lands.map(({ id }) => id),
      screens = ['title' as const, ...Object.values(finales)].map(screenAir),
      used = new Set<string>()
    for (const region of places)
      for (const { name } of tones({ ...here, region }, 0, 0)) used.add(name)
    for (const air of screens) for (const { name } of tones(air, 0, 0)) used.add(name)
    expect([...used].toSorted()).toEqual(Object.keys(pieces).toSorted())
  })
  it('追跡と楔の曲は、鳴らす前と止めている間も用意しておく', () => {
    for (const paused of [false, true])
      for (const region of regions.filter((r) => r !== 'title' && !r.startsWith('end'))) {
        const names = tones({ ...here, region, paused }, 0, 0).map((t) => t.name)
        expect(names, region).toEqual(expect.arrayContaining(['chase', 'stake']))
      }
  })
  it('雨と火と水は、場所と天気に従う', () => {
    const rain = scene({ ...here, weather: 'rain' }, 0)
    const dry = scene(here, 0)
    expect(Object.keys(dry).toSorted()).toEqual(bedNames.toSorted())
    expect(sum(rain)).toBeGreaterThan(sum(dry))
    const fire = scene({ ...here, around: { ...here.around, fire: 1 } }, 0)
    expect(sum(fire)).toBeGreaterThan(sum(dry))
  })
  it('遠くの物音は、地域と屋内と地下で変わる', () => {
    const outside = distant({ ...here, region: 'village' })
    expect(outside).not.toBe(distant({ ...here, region: 'marsh' }))
    expect(outside).not.toBe(distant({ ...here, region: 'village', indoors: true }))
    expect(outside).not.toBe(distant({ ...here, region: 'village', under: true }))
  })
  it('遠くの物音に、人の唸りと聞き違える、高さの続く録音を使わない', () => {
    // 再生する速さと高域の削り方を掛けて、70〜420 Hz の高さが0.2秒より長く続いた録音。鐘は除く。
    const like = ['foghorn', 'groaning', 'creakLong', 'creak', 'moan', 'wheeze', 'horde']
    for (const [region, list] of Object.entries(objects))
      for (const l of list.flat()) expect(like, region).not.toContain(l.clip)
  })
})

describe('字幕', () => {
  it('聞こえた音の種類、階、壁を示し、自分の音は出さない', () => {
    expect(caption(cue('pound'))).toBe('戸を叩く音')
    expect(caption(cue('growl'))).toBe('低い唸り声')
    expect(caption(cue('step', { who: 'walker' }), 1)).toBe('上の階の引きずる足音')
    expect(caption(cue('pound', { muffle: 0.8 }))).toBe('壁の向こうの戸を叩く音')
    expect(caption(cue('step', { who: 'knight' }))).toBeUndefined()
    expect(caption(cue('choose'))).toBeUndefined()
    // 真似た声は、本人の声と文字でも違う。
    const real = caption(cue('call', { who: 'liese' }))
    expect(caption(cue('call', { who: 'liese', stuff: 'caller' }))).not.toBe(real)
  })
  it('危険な音を先に示し、しばらくすると消す', () => {
    const log = new Log()
    const at = { turn: 0, near: 0.9, floor: 0, gain: 0.8 }
    log.hear(cue('fire'), at)
    log.hear(cue('door'), at)
    log.hear(cue('growl', { who: 'wolf' }), { ...at, near: 0.2, turn: Math.PI })
    log.hear(cue('growl', { who: 'wolf' }), { ...at, near: 0.3, turn: Math.PI })
    expect(log.read().map((l) => l.text)).toEqual(['獣の低い唸り声', '戸の開く音', '火の燃える音'])
    log.tick(4)
    expect(log.read()).toEqual([])
  })
})

// 波形を計算せず、つなぎ方と鳴らした数だけを数える代役。
class Knob {
  value = 0
  setTargetAtTime() {}
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  cancelScheduledValues() {}
}
class Node {
  gain = new Knob()
  frequency = new Knob()
  Q = new Knob()
  pan = new Knob()
  delayTime = new Knob()
  playbackRate = new Knob()
  threshold = new Knob()
  knee = new Knob()
  ratio = new Knob()
  attack = new Knob()
  release = new Knob()
  started = false
  loop = false
  until = Infinity
  #ended: (() => void)[] = []
  connect(to: unknown) {
    return to
  }
  disconnect() {}
  start() {
    this.started = true
  }
  stop(at = 0) {
    this.until = at
  }
  addEventListener(_: string, act: () => void) {
    this.#ended.push(act)
  }
  end() {
    for (const act of this.#ended) act()
  }
}
class Buffer {
  duration: number
  length: number
  sampleRate: number
  numberOfChannels: number
  constructor(channels: number, length: number, rate: number) {
    this.numberOfChannels = channels
    this.length = length
    this.sampleRate = rate
    this.duration = length / rate
  }
  copyToChannel() {}
  getChannelData() {
    return new Float32Array(this.length)
  }
}
class Deck {
  currentTime = 0
  sampleRate = 32000
  destination = new Node()
  sources: Node[] = []
  // 繰り返さずに鳴らした音の数。
  get once() {
    return this.#all.filter((s) => s.started && !s.loop).length
  }
  #all: Node[] = []
  #source() {
    const node = new Node()
    this.#all.push(node)
    this.sources.push(node)
    return node
  }
  createGain = () => new Node()
  createBiquadFilter = () => new Node()
  createDelay = () => new Node()
  createChannelMerger = () => new Node()
  createConvolver = () => new Node()
  createDynamicsCompressor = () => new Node()
  createWaveShaper = () => new Node()
  createStereoPanner = () => new Node()
  createOscillator = () => this.#source()
  createBufferSource = () => this.#source()
  createBuffer = (channels: number, length: number, rate: number) =>
    new Buffer(channels, length, rate)
  // 鳴り終わった波形に終わりを知らせ、残りの数を返す。
  pass(dt: number) {
    this.currentTime += dt
    this.sources = this.sources.filter((s) => {
      if (s.until > this.currentTime) return true
      s.end()
      return false
    })
    return this.sources.filter((s) => s.started).length
  }
}
function desk() {
  const deck = new Deck()
  const short = new Buffer(1, 16000, 32000) as unknown as AudioBuffer
  const long = new Buffer(1, 320000, 32000) as unknown as AudioBuffer
  const bank: Bank = {
    clips: tableOf(clipNames, () => [short, short]),
    beds: tableOf(bedNames, () => long),
  }
  const sound = new Sound(deck as unknown as BaseAudioContext, bank, new Map())
  sound.start()
  const run = (seconds: number, cues: (i: number) => Cue[], h = here) => {
    let count = 0
    for (let i = 0; i < seconds * 30; i++) {
      count = deck.pass(1 / 30)
      sound.frame(h, cues(i), 1 / 30)
    }
    return count
  }
  const once = () => deck.once
  return { sound, run, once }
}

describe('鳴らす仕組み', () => {
  it('鼓動で止まった個体の声と足音を途中で切り、同じ種類の隣の声と火の音は残す', () => {
    const { sound, run } = desk(),
      stopped = { ...here, quelled: new Set(['one']) },
      one = { who: 'walker', source: 'one' },
      two = { who: 'walker', source: 'two' }
    run(1 / 30, () => [
      cue('step', one),
      cue('moan', { ...one, id: 'voice' }),
      cue('moan', two),
      cue('fire', { id: 'hearth' }),
    ])
    expect(sound.playing).toBe(4)
    const lines = () => sound.captions().map((l) => l.text)
    expect(lines()).toContain('引きずる足音')
    expect(lines().filter((l) => l === 'うめき声')).toHaveLength(1)
    run(1 / 30, () => [cue('growl', one)], stopped)
    expect(sound.playing).toBe(2)
    expect(lines()).not.toContain('引きずる足音')
    expect(lines()).not.toContain('喉の奥の唸り声')
    expect(lines()).toContain('うめき声')
    expect(lines()).toContain('火の燃える音')
    run(1 / 30, () => [cue('step', one)])
    expect(sound.playing).toBe(3)
    expect(lines()).toContain('引きずる足音')
  })
  it('同時に鳴る数を抑え、混み合っても危険な音を残す', () => {
    const { sound, run } = desk()
    const kinds = Object.keys(creatures)
    run(3, (i) => [
      cue('step', { who: kinds[i % kinds.length]! }),
      cue('hit', { stuff: stuffs[i % stuffs.length]! }),
      cue('drip', { x: i % 5 }),
      ...(i > 60 ? [cue('growl', { who: 'wolf', x: 9 })] : []),
    ])
    expect(sound.playing).toBeLessThanOrEqual(most)
    expect(sound.captions()[0]?.text).toBe('獣の低い唸り声')
    run(12, () => [])
    expect(sound.playing).toBe(0)
  })
  it('鳴り続ける音は、出すのをやめると止まる', () => {
    const { sound, run } = desk()
    run(6, () => [cue('fire', { id: 'hearth' })])
    expect(sound.playing).toBe(1)
    run(1, () => [])
    expect(sound.playing).toBe(0)
  })
  it('長く続けても、鳴り終わった音を溜めない', () => {
    const { run } = desk()
    const early = run(20, (i) => (i % 15 ? [] : [cue('step', { who: 'walker' })]))
    const late = run(60, (i) => (i % 15 ? [] : [cue('step', { who: 'walker' })]))
    expect(late).toBeLessThan(early + 20)
  })
  it('舟が去るまでは、遠くの物音を鳴らさない', () => {
    const quiet = { ...here, region: 'ferry' }
    const usual = desk(),
      cast = desk()
    usual.run(44, () => [], quiet)
    cast.run(44, () => [], { ...quiet, lull: true })
    expect(usual.once()).toBeGreaterThan(0)
    expect(cast.once()).toBe(0)
  })
  it('止めている間は、画面の音だけを鳴らす', () => {
    const { sound, run } = desk()
    const still = { ...here, paused: true }
    run(0.1, () => [cue('growl', { who: 'wolf' })], still)
    expect(sound.playing).toBe(0)
    run(0.1, () => [cue('open')], still)
    expect(sound.playing).toBeGreaterThan(0)
  })
  it('音声を開く前でも、字幕は読める', () => {
    const sound = new Sound()
    sound.frame(here, [cue('pound')], 1 / 30)
    expect(sound.captions()[0]?.text).toBe('戸を叩く音')
  })
})

describe('素材の記録', () => {
  const cited = new Set([
    ...[...Object.values(clipCuts), ...Object.values(bedCuts)].flatMap((c) =>
      c.cuts.map(([source]) => source),
    ),
    ...Object.values(voices).flatMap((v) => Object.values(v.notes).flat()),
  ])
  it('切り出した録音の出典が、過不足なく CC0 として記録されている', () => {
    expect([...cited].toSorted()).toEqual(Object.keys(sources).toSorted())
    for (const [key, s] of Object.entries(sources)) {
      expect(s.license, key).toBe('CC0 1.0')
      expect(s.author, key).not.toBe('')
      expect(s.checked, key).toMatch(/^\d{4}-\d\d-\d\d$/)
    }
  })
  it('曲は譜面と同じ長さで配布され、録音から離れすぎた高さでは鳴らさない', () => {
    const files = readdirSync('src/sound/music').map((f) => f.replace('.mp3', ''))
    expect(files.toSorted()).toEqual(Object.keys(pieces).toSorted())
    for (const name of keysOf(pieces)) {
      // 56 kbps の固定ビットレートと、前後に足した続き。
      const seconds = statSync(`src/sound/music/${name}.mp3`).size / 7000
      expect(Math.abs(seconds - pieces[name] - spill * 2), name).toBeLessThan(0.3)
      const list = notes(scores[name], pieces[name])
      expect(list.length, name).toBeGreaterThan(0)
      for (const { by, to, at } of list) {
        expect(at, name).toBeLessThan(pieces[name])
        if (!voices[by.name].free) expect(Math.abs(to - by.key[1]), name).toBeLessThanOrEqual(4)
      }
    }
  })
  it('言葉を話す録音を、どの音にも使わない', () => {
    for (const [key, s] of Object.entries(sources))
      expect(decodeURIComponent(s.url), key).not.toMatch(
        /whispers|recit|talk|speech|speak|convers/i,
      )
  })
  it('収録時の会話や咳払いに重なる区間を、どの効果音にも使わない', () => {
    const avoid: Record<string, [number, number]> = {
      'R22-45': [40.36, 49.74],
      'R21-33': [2.25, 6.1],
      'R26-10': [25.71, 26.11],
      'R27-33': [5.84, 6.13],
      whine: [11.48, 11.78],
      'R21-34': [14.9, 15.46],
      'R21-15': [4.9, 5.3],
      'R28-41': [38.93, 39.13],
    }
    for (const [name, c] of Object.entries(clipCuts))
      for (const [source, at, span] of c.cuts) {
        const skip = avoid[source]
        if (skip) expect(at >= skip[1] || at + span <= skip[0], name + ' ' + source).toBe(true)
      }
  })
  it('配布する全ての効果音の個数と長さが、切り出しの設定に収まる', () => {
    for (const name of clipNames) {
      const c = clipCuts[name]!
      const takes = table.clips[name]
      expect(takes, name).toHaveLength(c.cuts.length)
      for (const [i, [, , span]] of c.cuts.entries()) {
        const length = takes[i]![1]!
        expect(length, name).toBeGreaterThan(0)
        expect(length, name).toBeLessThanOrEqual(
          Math.ceil((span * table.rate) / (c.speed ?? 1)) + 2,
        )
      }
    }
  })
  it('切り出した断片は、配布ファイルに入っていて、どこかで鳴る', () => {
    expect(clipNames.toSorted()).toEqual(Object.keys(clipCuts).toSorted())
    expect(bedNames.toSorted()).toEqual(Object.keys(bedCuts).toSorted())
    const used = new Set<string>()
    const add = (layers: readonly Layer[] = []) => layers.forEach((l) => used.add(l.clip))
    for (const name of cueNames)
      for (const who of ['', ...Object.keys(creatures), ...people, ...heroes])
        for (const stuff of ['', 'caller', ...stuffs])
          for (const id of ['', 'x']) {
            const made = recipe(
              cue(name, { ...(who && { who }), ...(stuff && { stuff }), ...(id && { id }) }),
            )
            add(made.layers)
            add(made.under)
          }
    for (const list of Object.values(objects)) list.forEach((l) => add(l))
    const spare = clipNames.filter((name) => !used.has(name) && !isOwn(name))
    // 鼓動に添える音と水辺の音は、組み立て表の外で鳴らす。
    const code = ['index', 'ambience']
      .map((f) => readFileSync(`src/sound/${f}.ts`, 'utf8'))
      .join('')
    expect(spare.filter((name) => !code.includes(`'${name}'`))).toEqual([])
  })
})
it('舟着き場では水辺で波が寄せては引く。離れた所や屋内で大きくしない', () => {
  const shore = { ...here, region: 'ferry', around: { ...here.around, water: 0.8 } }
  expect(scene(shore, 1).marsh).toBeGreaterThan(scene(shore, 3).marsh)
  expect(scene({ ...shore, around: { ...shore.around, water: 0 } }, 1).marsh).toBe(0)
  const house = { ...shore, indoors: true }
  expect(scene(house, 1).marsh).toBe(scene(house, 3).marsh)
})
