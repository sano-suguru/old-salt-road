// 楽器の一音ずつの録音を譜面に並べ、src/sound/music/ の曲を作り直す。
// 使い方: node scripts/score.ts <原音の保存先> [曲名…]。ffmpeg、curl、unzip が必要。
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { rng } from '../src/core/rng.ts'
import { keysOf } from '../src/sound/table.ts'
import { pieces, type Piece } from '../src/sound/pieces.ts'
import { notes, scores, voices, type Kit, type Score } from './notes.ts'
import { original } from './source.ts'

const rate = 24000
const fine = 48000
const spill = 0.2
const output = 'src/sound/music'
type Wave = Float64Array

// 前後から一度ずつ掛けて、時間のずれを残さない二次のフィルター。
function pass(x: Wave, kind: 'low' | 'high', hz: number, at: number): Wave {
  const w = (2 * Math.PI * hz) / at
  const c = Math.cos(w)
  const alpha = Math.sin(w) / Math.SQRT2
  const b1 = kind === 'low' ? 1 - c : -1 - c
  const b0 = Math.abs(b1) / 2
  const y = Float64Array.from(x)
  for (let turn = 0; turn < 2; turn++) {
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < y.length; i++) {
      const v = y[i]!
      const out = (b0 * v + b1 * x1 + b0 * x2 + 2 * c * y1 - (1 - alpha) * y2) / (1 + alpha)
      x2 = x1
      x1 = v
      y2 = y1
      y1 = out
      y[i] = out
    }
    y.reverse()
  }
  return y
}
function spin(re: Wave, im: Wave, back = false) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j]!, re[i]!]
      ;[im[i], im[j]] = [im[j]!, im[i]!]
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    const step = ((back ? 2 : -2) * Math.PI) / size
    const cos = Float64Array.from({ length: half }, (_, k) => Math.cos(step * k))
    const sin = Float64Array.from({ length: half }, (_, k) => Math.sin(step * k))
    for (let i = 0; i < n; i += size)
      for (let k = 0; k < half; k++) {
        const a = i + k
        const b = a + half
        const x = re[b]! * cos[k]! - im[b]! * sin[k]!
        const y = re[b]! * sin[k]! + im[b]! * cos[k]!
        re[b] = re[a]! - x
        im[b] = im[a]! - y
        re[a]! += x
        im[a]! += y
      }
  }
}
// 書いてある高さの前後だけを探し、録音の実際のずれを半音単位で返す。
function drift(x: Wave, note: number) {
  const n = 1 << 18
  const from = Math.round(0.6 * fine)
  const length = Math.min(1 << 17, x.length - from)
  const re = new Float64Array(n)
  for (let i = 0; i < length; i++)
    re[i] = x[from + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / length))
  const im = new Float64Array(n)
  spin(re, im)
  const size = re.map((v, i) => Math.hypot(v, im[i]!))
  const top = size.reduce((a, b) => Math.max(a, b), 0)
  let best = 0
  let most = -Infinity
  for (let cents = -60; cents <= 60; cents++) {
    const hz = 440 * 2 ** ((note - 69 + cents / 100) / 12)
    let sum = 0
    for (let k = 1; k <= 8; k++)
      sum += Math.log(1e-4 * top + size[Math.round((hz * k * n) / fine)]!)
    if (sum > most) [most, best] = [sum, cents / 100]
  }
  if (Math.abs(best) > 0.5) throw Error('書いてある高さと違う録音 ' + note)
  return best
}

function sample(cache: string, name: Kit, key: string, from: number, to: number): Wave {
  const { low, high, free } = voices[name]
  // 左右で違う位置のマイクを混ぜると高さによって音が消えるので、片方だけを使う。
  const bytes = execFileSync(
    'ffmpeg',
    // prettier-ignore
    ['-v', 'error', '-i', original(cache, key), '-af', 'pan=mono|c0=c0', '-ar', String(fine), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  )
  const raw = Float64Array.from(
    new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)),
  )
  const step = 2 ** ((to - from - (free ? 0 : drift(raw, from))) / 12) * (fine / rate)
  const clean = pass(pass(raw, 'low', high, fine), 'high', low, fine)
  const out = new Float64Array(Math.floor((clean.length - 4) / step))
  for (let i = 0; i < out.length; i++) {
    const t = i * step + 1
    const k = Math.floor(t)
    const f = t - k
    const [a, b, c, d] = [clean[k - 1]!, clean[k]!, clean[k + 1]!, clean[k + 2]!]
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  }
  const top = out.reduce((a, b) => Math.max(a, Math.abs(b)), 0)
  const on = Math.max(0, out.findIndex((v) => Math.abs(v) > top * 0.12) - Math.round(0.02 * rate))
  const note = out.slice(on)
  // 楽器と強さの違う録音を、鳴り始めた後の大きさで揃える。
  const body = note.subarray(Math.round(0.3 * rate), Math.round(2.3 * rate))
  const size = Math.sqrt(body.reduce((a, b) => a + b * b, 0) / body.length)
  return note.map((v) => v / size)
}

// 広い石の広間の響き。遅れて広がり、高い音から先に消える。
function hall(seconds: number, cut: number, r: () => number): Wave {
  const n = Math.round(seconds * 1.3 * rate)
  const noise = Float64Array.from({ length: n }, () => r() + r() + r() + r() - 2)
  const deep = pass(noise, 'low', 900, rate)
  const airy = pass(pass(noise, 'high', 900, rate), 'low', 4200, rate)
  const raw = noise.map((_, i) => {
    const t = i / rate
    const early = t < 0.012 ? 0 : Math.min(1, t / 0.05)
    const age = -6.9 * t
    return (
      early *
      (deep[i]! * Math.exp(age / seconds) * 1.6 + airy[i]! * Math.exp(age / (seconds * 0.55)))
    )
  })
  const out = pass(raw, 'high', cut, rate)
  const size = Math.sqrt(out.reduce((a, b) => a + b * b, 0))
  return out.map((v) => v / size)
}

const cached = new Map<string, Wave>()
function render(cache: string, name: Piece, score: Score): [Wave, Wave] {
  const n = pieces[name] * rate
  const r = rng(7, 'score:' + name)
  const pair = (): [Wave, Wave] => [new Float64Array(n), new Float64Array(n)]
  const dry = pair()
  const wet = pair()
  for (const { at, by, to, last, gain, pan, into, off, swell, wet: far } of notes(
    score,
    pieces[name],
  )) {
    const [key, from] = by.key
    const label = `${by.name} ${key} ${to}`
    let wave = cached.get(label)
    if (!wave) cached.set(label, (wave = sample(cache, by.name, key, from, to)))
    const skip = Math.round((voices[by.name].skip ?? 0) * rate)
    const length = Math.min(wave.length - skip, Math.round(last * rate))
    if (length < rate * 0.4) throw Error(`${name} の ${label} が短い`)
    const span = length / rate
    const close = voices[by.name].close ?? 1
    for (let i = 0; i < length; i++) {
      const t = i / rate
      const edge = Math.sin((Math.PI / 2) * Math.min(1, t / into, (span - t) / off))
      const lift = 1 - swell + swell * Math.sin(Math.PI * (t / span) ** 0.87)
      const v = wave[skip + i]! * edge * lift * gain
      const place = (Math.round(at * rate) + i) % n
      for (const side of [0, 1] as const) {
        const lane = v * Math.sqrt((1 + (side ? pan : -pan)) / 2)
        dry[side][place]! += lane * close
        wet[side][place]! += lane * far
      }
    }
  }
  // 響きの尾は、繰り返しの頭へ回す。
  let size = 1
  while (size < n + score.hall * 1.3 * rate) size *= 2
  const out = pair()
  for (const side of [0, 1] as const) {
    const re = new Float64Array(size)
    for (let i = 0; i < n; i++) re[i] = 0.75 * wet[side][i]! + 0.25 * wet[1 - side]![i]!
    const im = new Float64Array(size)
    im.set(hall(score.hall, score.cut ?? 110, r))
    // 実数の列を二本まとめて変換し、積を取り出す。
    spin(re, im)
    const x = new Float64Array(size)
    const y = new Float64Array(size)
    for (let i = 0; i < size; i++) {
      const j = (size - i) % size
      const [a, b, c, d] = [re[i]!, im[i]!, re[j]!, im[j]!]
      const [p, q, s, u] = [(a + c) / 2, (b - d) / 2, (b + d) / 2, (c - a) / 2]
      x[i] = (p * s - q * u) / size
      y[i] = (p * u + q * s) / size
    }
    spin(x, y, true)
    out[side].set(dry[side])
    for (let i = 0; i < size; i++) out[side][i % n]! += x[i]!
  }
  return out
}

// 曲どうしの聞こえる大きさを揃える。頂点は割れない高さに抑える。
function level(sides: readonly Wave[], target: number) {
  const top = sides.reduce((a, x) => x.reduce((b, v) => Math.max(b, Math.abs(v)), a), 0)
  const input = pcm(sides.map((x) => x.map((v) => v / top)))
  const told = spawnSync(
    'ffmpeg',
    // prettier-ignore
    ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0', '-af', 'ebur128', '-f', 'null', '-'],
    { input, encoding: 'utf8', maxBuffer: 1 << 26 },
  ).stderr
  const loud = Number(/Summary:[\s\S]*?I:\s+(-?[\d.]+)/.exec(told)?.[1])
  if (!Number.isFinite(loud)) throw Error('大きさを測れない')
  const gain = Math.min(0.85, 10 ** ((target - loud) / 20)) / top
  return { gain, loud: loud + 20 * Math.log10(gain * top) }
}
function pcm(sides: readonly Wave[]) {
  const [left, right] = sides
  const out = new Float32Array(left!.length * 2)
  for (let i = 0; i < left!.length; i++) {
    out[i * 2] = left![i]!
    out[i * 2 + 1] = right![i]!
  }
  return Buffer.from(out.buffer)
}

const [cache, ...only] = process.argv.slice(2)
if (!cache) throw Error('原音の保存先を指定する')
mkdirSync(output, { recursive: true })
for (const name of keysOf(pieces)) {
  if (only.length && !only.includes(name)) continue
  const sides = render(cache, name, scores[name])
  const { gain, loud } = level(sides, scores[name].loud ?? -17)
  // 圧縮の窓と復号器の遅れが継ぎ目にかからないよう、前後に続きを足す。
  const pad = Math.round(spill * rate)
  const whole = sides.map((x) =>
    Float64Array.from(
      { length: x.length + pad * 2 },
      (_, i) => x[(i - pad + x.length) % x.length]! * gain,
    ),
  )
  execFileSync(
    'ffmpeg',
    // prettier-ignore
    ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0',
      '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', '-fflags', '+bitexact',
      join(output, name + '.mp3')],
    { input: pcm(whole) },
  )
  console.log(name, pieces[name] + '秒', loud.toFixed(1), 'LUFS')
}
