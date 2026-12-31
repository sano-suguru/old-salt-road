// 音を書き出して、数値と画像で確かめる。
// oxlint-disable no-await-in-loop -- 計算機を占有しないよう、書き出しは一つずつ進める。
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import type { Cue, CueName, Hearing } from '../src/sound/cue.ts'
import { sounds } from '../src/sound/captions.ts'
import type { Piece } from '../src/sound/pieces.ts'
import { creatures } from '../src/sound/creatures.ts'
import { png } from './png.ts'
import { usage } from './usage.ts'

usage(`node tools/listen.ts               全ての音×代表的な持ち主と、全ての場面
  node tools/listen.ts moan growl:wolf step:walker/wood   選んだ音だけ
  node tools/listen.ts --scenes      場面だけ
  --plain を付けると、録音を読めなかった時の合成音を鳴らす。
出力は coverage/listen/ の WAV、スペクトログラムの PNG、数値の表。`)

const rate = 32000
const slot = 4
const out = 'coverage/listen'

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
  gust: 0.3,
  wind: 0.4,
  chased: 0,
  vein: 0,
  health: 1,
  near: 0,
  stakes: 0,
  around: { water: 0, fire: 0, trees: 0, blood: 0, crowd: 0 },
  paused: false,
}
type Event = { t: number; cue: Cue; until?: number }
type Job = {
  seconds: number
  hear: { t: number; h: Hearing }[]
  events: Event[]
  settings: { master: number; effects: number; ambience: number; mono?: boolean }
  plain: boolean
}

// ブラウザの中で一続きに鳴らす。30 Hzの更新と同じ間隔で音声を進める。
async function render(job: Job) {
  const path = '/src/sound/index.ts'
  const file = '/src/sound/samples.ts'
  const sound = await import(/* @vite-ignore */ path)
  const samples = await import(/* @vite-ignore */ file)
  const hz = 32000
  const extra = ['/src/sound/ambience.ts', '/src/sound/music.ts']
  const [{ tones }, { loadMusic }] = await Promise.all(
    extra.map((f) => import(/* @vite-ignore */ f)),
  )
  const ctx = new OfflineAudioContext(2, Math.round(job.seconds * hz), hz)
  let bank
  if (!job.plain) bank = await samples.loadBank()
  else globalThis.fetch = () => Promise.reject(Error('読めない録音'))
  const names = job.hear.flatMap(({ h }) => tones(h, 0, 0).map((t: { name: Piece }) => t.name))
  const player = new sound.Sound(ctx, bank, job.plain ? new Map() : await loadMusic(names))
  player.settings(job.settings)
  player.start()
  const step = 1 / 30
  const queue = job.events.toSorted((a, b) => a.t - b.t)
  const lines = new Set<string>()
  let most = 0
  const tick = (t: number) => {
    const h = job.hear.findLast((s) => s.t <= t + 0.001)!.h
    const cues = queue
      .filter((e) => (e.until ? e.t <= t && t < e.until : e.t >= t && e.t < t + step))
      .map((e) => e.cue)
    player.frame(h, cues, step)
    most = Math.max(most, player.playing)
    for (const l of player.captions()) lines.add(l.text)
  }
  tick(0)
  for (let i = 1; i * step < job.seconds - 0.01; i++)
    void ctx.suspend(i * step).then(() => {
      tick(i * step)
      return ctx.resume()
    })
  const made = await ctx.startRendering()
  // ページへ送る関数なので、外の補助関数は使えない。
  // oxlint-disable-next-line consistent-function-scoping
  const pack = (x: Float32Array) => {
    const bytes = new Uint8Array(x.buffer)
    let text = ''
    for (let i = 0; i < bytes.length; i += 32768)
      text += String.fromCharCode(...bytes.subarray(i, i + 32768))
    return btoa(text)
  }
  return {
    sides: [pack(made.getChannelData(0)), pack(made.getChannelData(1))],
    most,
    lines: [...lines],
  }
}
type Sides = [Float32Array, Float32Array]
function unpack(text = '') {
  const b = Buffer.from(text, 'base64')
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
}
async function run(page: Page, job: Job) {
  const got = await page.evaluate(render, job)
  const sides: Sides = [unpack(got.sides[0]), unpack(got.sides[1])]
  return { ...got, sides }
}

function wav(name: string, sides: Sides) {
  const n = sides[0].length
  const b = Buffer.alloc(44 + n * 4)
  b.write('RIFF')
  b.writeUInt32LE(36 + n * 4, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(2, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 4, 28)
  b.writeUInt16LE(4, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++)
    for (const s of [0, 1])
      b.writeInt16LE(
        Math.round(Math.max(-1, Math.min(1, sides[s]![i]!)) * 32767),
        44 + i * 4 + s * 2,
      )
  writeFileSync(`${out}/${name}.wav`, b)
}

const size = 1024
const window = Float64Array.from(
  { length: size },
  (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * 2 * i) / size),
)
// 一区切りの周波数ごとの強さ。
function spectrum(x: Float32Array, at: number) {
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  for (let i = 0; i < size; i++) {
    let j = 0
    for (let b = 1, k = i; b < size; b <<= 1, k >>= 1) j = (j << 1) | (k & 1)
    re[j] = (x[at + i] ?? 0) * window[i]!
  }
  for (let len = 2; len <= size; len <<= 1) {
    const w = (-2 * Math.PI) / len
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k)
      const s = Math.sin(w * k)
      for (let i = k; i < size; i += len) {
        const j = i + len / 2
        const a = re[j]! * c - im[j]! * s
        const b = re[j]! * s + im[j]! * c
        re[j] = re[i]! - a
        im[j] = im[i]! - b
        re[i]! += a
        im[i]! += b
      }
    }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => (re[i]! ** 2 + im[i]! ** 2) / size)
}

const bands = 26
const band = (hz: number) => Math.max(0, Math.floor((Math.log2(Math.max(hz, 32) / 32) / 9) * bands))
type Shape = {
  peak: number
  rms: number
  long: number
  hz: number[]
  centre: number
  mark: Float64Array
}
function measure([a, b]: Sides): Shape {
  const x = a.map((v, i) => (v + b[i]!) / 2)
  let peak = 0
  for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]!), Math.abs(b[i]!))
  const width = rate / 5
  let sum = 0
  let top = 0
  for (let i = 0; i < x.length; i++) {
    sum += x[i]! ** 2 - (i >= width ? x[i - width]! ** 2 : 0)
    top = Math.max(top, sum / width)
  }
  const rms = Math.sqrt(top)
  let first = -1
  let last = 0
  const block = rate / 50
  for (let i = 0; i + block < x.length; i += block) {
    let s = 0
    for (let k = 0; k < block; k++) s += x[i + k]! ** 2
    if (Math.sqrt(s / block) > rms * 0.08) {
      if (first < 0) first = i
      last = i
    }
  }
  const total = new Float64Array(size / 2)
  // 時間を六つに分け、帯ごとの強さを並べて、音の似かたを比べる。
  const mark = new Float64Array(bands * 6)
  const span = Math.max(size, last - first + block)
  for (let i = first; i < last + block; i += size / 2) {
    const s = spectrum(x, i)
    const part = Math.min(5, Math.floor(((i - first) / span) * 6))
    for (let k = 1; k < s.length; k++) {
      total[k]! += s[k]!
      mark[part * bands + Math.min(bands - 1, band((k * rate) / size))]! += s[k]!
    }
  }
  const most = Math.max(...mark) || 1
  for (let i = 0; i < mark.length; i++)
    mark[i] = Math.max(0, 1 + Math.log10(mark[i]! / most + 1e-12) / 4)
  let weight = 0
  let all = 0
  for (let k = 1; k < total.length; k++) {
    weight += total[k]! * Math.log2(k * (rate / size))
    all += total[k]!
  }
  const hz: number[] = []
  const left = Float64Array.from(total)
  while (hz.length < 3) {
    const k = left.indexOf(Math.max(...left))
    hz.push(Math.round((k * rate) / size))
    left.fill(0, Math.max(0, Math.floor(k * 0.8) - 1), Math.ceil(k * 1.25) + 2)
  }
  return {
    peak,
    rms,
    long: (last - first + block) / rate,
    hz,
    centre: Math.round(2 ** (weight / all)),
    mark,
  }
}
// 聞き分けに効く250〜5000 Hzの大きさ（dB）
function loudness([a, b]: Sides, from: number, to: number) {
  let sum = 0
  let n = 0
  for (let i = from * rate; i < to * rate; i += size) {
    const p = spectrum(a, i)
    const q = spectrum(b, i)
    for (let k = 8; k < 160; k++) sum += p[k]! + q[k]!
    n++
  }
  return 10 * Math.log10(sum / n / size + 1e-12)
}
const middle = (x: Float64Array) => x.reduce((s, v) => s + v, 0) / x.length
const likeness = (p: Float64Array, q: Float64Array) => {
  const [pm, qm] = [middle(p), middle(q)]
  const [a, b] = [p.map((v) => v - pm), q.map((v) => v - qm)]
  let ab = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < a.length; i++) {
    ab += a[i]! * b[i]!
    aa += a[i]! ** 2
    bb += b[i]! ** 2
  }
  return ab / Math.sqrt(aa * bb || 1)
}

const wide = 200
const tall = 96
const font: Record<string, number[]> = {}
'abcdefghijklmnopqrstuvwxyz0123456789:/ '.split('').forEach((c, i) => {
  const rows = (
    '757557 656566 743347 655556 746447 746444 743557 557555 722227 311157 556655 444447 577555 657555 755557 ' +
    '757744 755573 757565 743717 722222 555557 555552 555775 552255 555222 713647 ' +
    '755557 262227 717447 713117 557111 747117 747557 711222 757557 757117 020020 112244 000000'
  ).split(' ')
  font[c] = rows[i]!.split('').map(Number)
})
class Sheet {
  readonly #wide: number
  readonly #tall: number
  readonly #rgb: Uint8Array
  constructor(w: number, h: number) {
    this.#wide = w
    this.#tall = h
    this.#rgb = new Uint8Array(w * h * 3).fill(14)
  }
  dot(x: number, y: number, r: number, g: number, b: number) {
    if (x >= 0 && y >= 0 && x < this.#wide && y < this.#tall)
      this.#rgb.set([r, g, b], (y * this.#wide + x) * 3)
  }
  write(text: string, x: number, y: number) {
    for (const [i, c] of text.toLowerCase().split('').entries())
      font[c]?.forEach((row, k) => {
        for (let b = 0; b < 3; b++)
          if (row & (4 >> b)) this.dot(x + i * 4 + b, y + k, 235, 235, 220)
      })
  }
  // 横が時間、縦が高さ（下が32 Hz、上が16 kHz）。明るさは70 dBの幅。
  draw(x: Float32Array, left: number, top: number, w: number, h: number) {
    const step = Math.max(1, Math.floor(x.length / w))
    for (let i = 0; i < w; i++) {
      const s = spectrum(x, Math.max(0, i * step - size / 2))
      for (let j = 0; j < h; j++) {
        const f = 32 * 2 ** ((9 * (h - 1 - j)) / h)
        const k = (f * size) / rate
        const a = Math.floor(k)
        const v = s[Math.min(511, a)]! * (1 - (k - a)) + s[Math.min(511, a + 1)]! * (k - a)
        const db = Math.max(0, Math.min(1, (10 * Math.log10(v + 1e-12) + 52) / 70))
        this.dot(
          left + i,
          top + j,
          255 * Math.min(1, db * 1.6),
          255 * db ** 1.7,
          90 * db + 90 * db ** 6,
        )
      }
    }
  }
  save(name: string) {
    writeFileSync(`${out}/${name}.png`, png(this.#wide, this.#tall, this.#rgb))
  }
}

// 材や持ち主で大きく変わる音は、代表的な組み合わせを並べる。
const variants: Partial<Record<CueName, string[]>> = {
  step: [
    '/earth',
    '/mud',
    '/grass',
    '/leaves',
    '/wood',
    '/stone',
    '/metal',
    '/water',
    '/bone',
    '/flesh',
    '/snow',
    'knight/stone',
  ],
  hit: ['/flesh', '/wood', '/stone', '/metal', '/bone', '/earth', '/water'],
  pound: ['/wood', '/glass', '/metal'],
  door: ['/wood', '/metal'],
  crack: ['/wood', '/stone'],
  hurt: ['', 'knight', 'headsman', 'robber', 'jost', 'walker', 'runner', 'wolf'],
  die: ['', 'hunter', 'mathis', 'walker', 'wolfram', 'sexton', 'congregation'],
  call: [
    'liese',
    'till',
    'jost',
    'berta',
    'mathis',
    'caller',
    'liese/caller',
    'jost/caller',
    'headless',
  ],
  sob: ['liese', 'jost', 'caller'],
  laugh: ['', 'harpy', 'caller', 'headless'],
  whinny: ['charger', 'kelpie'],
  howl: ['hound', 'wolf', 'ghoul'],
  wing: ['harpy', 'wyvern', 'gargoyle', 'flies'],
  shriek: ['walker', 'runner', 'harpy', 'wyvern', 'liese', 'jost'],
  swing: ['', 'wyvern'],
  winch: ['', 'oswald'],
  tendon: ['', 'oswald'],
  hush: ['runner'],
  toll: ['', 'knell'],
  sniff: ['hound', 'wolf', 'golm', 'charger'],
  slither: ['basilisk', 'bowel', 'leech'],
  chew: ['', 'ghoul', 'rat', 'troll'],
  grind: ['', 'gargoyle', 'eye', 'basilisk'],
}
const kinds = Object.keys(creatures)
const spread = (names: readonly CueName[]) =>
  names.flatMap((name) => {
    if (name === 'moan' || name === 'growl') return kinds.map((who) => `${name}:${who}`)
    const list = (variants[name] ?? ['']).map((v) => (v ? `${name}:${v}` : name))
    if (name === 'step')
      list.push(...kinds.map((who) => `step:${who}/${who === 'drowned' ? 'mud' : 'stone'}`))
    return list
  })
const known = (name: string): name is CueName => name in sounds
function cue(text: string): Cue {
  const [name = '', rest = ''] = text.split(':')
  const [who, stuff] = rest.split('/')
  if (!known(name)) throw Error('知らない音 ' + name)
  const loud = ['step', 'crawl', 'breath', 'drip', 'chew'].includes(name) ? 8 : 24
  return {
    name,
    x: 1.2,
    y: -1.4,
    z: 0,
    loud,
    vary: 0.5,
    ...(who ? { who } : {}),
    ...(stuff ? { stuff } : {}),
  }
}

const foe = (t: number, name: CueName, who: string, x: number, y: number): Event => ({
  t,
  cue: { name, who, x, y, z: 0, loud: 26, vary: 0.4 },
})
const beat = (t: number): Event => ({
  t,
  cue: { name: 'heartbeat', x: 200, y: 60, z: -20, loud: 999 },
})
// 場面。環境音と曲の違い、危険な音の聞こえ方を確かめる。
const at = (h: Partial<Hearing>): Hearing => ({
  ...here,
  ...h,
  around: { ...here.around, ...h.around },
})
const places: Record<string, Hearing> = {
  title: at({ region: 'title' }),
  ferry: at({ region: 'ferry', day: 0.4, around: { ...here.around, water: 1 } }),
  villageday: at({ region: 'village', day: 0.9 }),
  villagenight: at({ region: 'village', day: 0, around: { ...here.around, crowd: 0.5 } }),
  field: at({ region: 'field', day: 0.1, wind: 0.8 }),
  marsh: at({ region: 'marsh', weather: 'fog', around: { ...here.around, water: 0.7 } }),
  mine: at({ region: 'mine', under: true, around: { ...here.around, blood: 0.6 } }),
  city: at({ region: 'city', day: 0, weather: 'rain' }),
  forest: at({ region: 'forest', day: 0, around: { ...here.around, trees: 1 } }),
  fortress: at({ region: 'fortress', day: 0, wind: 1, weather: 'storm' }),
  flower: at({ region: 'flower', day: 1 }),
  heart: at({
    region: 'heart',
    under: true,
    near: 0.9,
    stakes: 4,
    around: { ...here.around, blood: 1 },
  }),
  house: at({
    region: 'village',
    day: 0,
    indoors: true,
    weather: 'rain',
    around: { ...here.around, fire: 0.6 },
  }),
  chase: at({ region: 'city', day: 0, chased: 1 }),
  dying: at({ region: 'road', day: 0, health: 0.08, vein: 4 }),
  endstop: at({ region: 'endStop' }),
  endwake: at({ region: 'endWake' }),
  endguard: at({ region: 'endGuard' }),
}

const args = process.argv.slice(2)
const plain = args.includes('--plain')
const only = args.filter((a) => !a.startsWith('--'))
const tag = plain ? '-plain' : ''
mkdirSync(out, { recursive: true })
const server = await createServer({
  configFile: false,
  logLevel: 'error',
  cacheDir: 'node_modules/.vite-listen',
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 5391, hmr: false, watch: null },
})
await server.listen()
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : {},
)
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.log('ブラウザの失敗', e.message))
  await page.route('**/listen-blank', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>listen</title>' }),
  )
  const base = server.resolvedUrls!.local[0]!
  const rows: string[] = ['名前\t最大\t実効\t長さ\t中心\t主な高さ']
  const problems: string[] = []
  const tell = (name: string, m: Shape) =>
    rows.push(
      [name, m.peak.toFixed(3), m.rms.toFixed(4), m.long.toFixed(2), m.centre, m.hz.join(' ')].join(
        '\t',
      ),
    )

  if (!args.includes('--scenes')) {
    await page.goto(base + 'listen-blank')
    const names = Object.keys(sounds).filter(known)
    const list = only.length ? only.flatMap((o) => (known(o) ? spread([o]) : [o])) : spread(names)
    const shapes: { name: string; shape: Shape }[] = []
    const per = 48
    for (let from = 0; from < list.length; from += per) {
      const group = list.slice(from, from + per)
      await page.goto(base + 'listen-blank')
      const { sides } = await run(page, {
        seconds: group.length * slot + 0.1,
        hear: [{ t: 0, h: here }],
        events: group.map((name, i) => ({ t: i * slot + 0.09, cue: cue(name) })),
        settings: { master: 1, effects: 1, ambience: 0 },
        plain,
      })
      const across = 6
      const sheet = new Sheet(across * (wide + 6), Math.ceil(group.length / across) * (tall + 12))
      group.forEach((name, i) => {
        const cut = (x: Float32Array) => x.slice(i * slot * rate, (i + 1) * slot * rate)
        const part: Sides = [cut(sides[0]), cut(sides[1])]
        const shape = measure(part)
        tell(name, shape)
        shapes.push({ name, shape })
        if (shape.rms < 0.006) problems.push(`小さすぎる ${name} ${shape.rms.toFixed(4)}`)
        if (shape.peak > 0.98) problems.push(`音割れ ${name} ${shape.peak.toFixed(3)}`)
        const x = (i % across) * (wide + 6)
        const y = Math.floor(i / across) * (tall + 12)
        sheet.write(name, x + 2, y + 2)
        sheet.draw(
          part[0].map((v, k) => (v + part[1][k]!) / 2),
          x,
          y + 10,
          wide,
          tall,
        )
        if (only.length) wav(name.replaceAll(/[:/]/g, '-') + tag, part)
      })
      sheet.save(`cues-${from / per + 1}${tag}`)
      if (!only.length) wav(`cues-${from / per + 1}${tag}`, sides)
      console.log(`${from + group.length}/${list.length}`)
    }
    const near = shapes.flatMap((a, i) =>
      shapes
        .slice(i + 1)
        .map((b) => ({ a: a.name, b: b.name, v: likeness(a.shape.mark, b.shape.mark) })),
    )
    for (const n of near
      .filter((v) => v.v > 0.95)
      .toSorted((a, b) => b.v - a.v)
      .slice(0, 40))
      problems.push(`似ている ${n.v.toFixed(3)} ${n.a} = ${n.b}`)
  }

  if (!only.length) {
    const seconds = 26
    const keys = Object.keys(places)
    const sheet = new Sheet(606, keys.length * (tall + 12))
    for (const [i, name] of keys.entries()) {
      await page.goto(base + 'listen-blank')
      const h = places[name]!
      const events: Event[] = ['title', 'endstop'].includes(name)
        ? []
        : name === 'flower'
          ? [beat(8)]
          : [beat(8), foe(15, 'growl', 'walker', 9, 3), foe(19, 'step', 'armored', -6, 2), beat(21)]
      const { sides, most, lines } = await run(page, {
        seconds,
        // 静かな区間を避けて、曲が入った所から聞く。
        hear: [{ t: 0, h }],
        events,
        settings: { master: 0.8, effects: 1, ambience: 0.8 },
        plain,
      })
      const shape = measure(sides)
      tell('場面:' + name, shape)
      if (shape.peak > 0.98) problems.push(`音割れ 場面:${name} ${shape.peak.toFixed(3)}`)
      sheet.write(name, 2, i * (tall + 12) + 2)
      sheet.draw(
        sides[0].map((v, k) => (v + sides[1][k]!) / 2),
        0,
        i * (tall + 12) + 10,
        600,
        tall,
      )
      wav('scene-' + name + tag, sides)
      const around = loudness(sides, 12.2, 14.8)
      const rise = loudness(sides, 15.1, 16.1) - around
      console.log(
        `${name} 同時発音 ${most} 周り ${around.toFixed(1)} dB`,
        `9 m先の唸り声 +${rise.toFixed(1)} dB ${lines.join('、')}`,
      )
    }
    sheet.save('scenes' + tag)

    // 大群。発音数の上限と音割れ、危険な音の優先を確かめる。
    await page.goto(base + 'listen-blank')
    const horde: Event[] = []
    for (let i = 0; i < 900; i++) {
      const t = 0.5 + (i / 900) * 11
      const a = i * 2.4
      const d = 2 + (i % 13)
      const who = kinds[(i * 7) % kinds.length]!
      const name = (['step', 'step', 'moan', 'growl', 'hit', 'pound', 'shriek'] as const)[i % 7]!
      horde.push({
        t,
        cue: {
          name,
          who,
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          z: 0,
          loud: 30,
          vary: (i % 10) / 10,
        },
      })
    }
    const { sides, most } = await run(page, {
      seconds: 14,
      hear: [{ t: 0, h: places.chase! }],
      events: horde,
      settings: { master: 1, effects: 1, ambience: 1 },
      plain,
    })
    const shape = measure(sides)
    tell('場面:大群', shape)
    if (shape.peak > 0.98) problems.push(`音割れ 大群 ${shape.peak.toFixed(3)}`)
    wav('scene-horde' + tag, sides)
    console.log('大群 同時発音', most, '最大', shape.peak.toFixed(3))
  }
  writeFileSync(`${out}/table${tag}.tsv`, rows.join('\n') + '\n')
  if (only.length) console.log(rows.join('\n'))
  console.log(problems.join('\n') || '問題なし')
} finally {
  await browser.close()
  await server.close()
}
