import { rng } from '../core/rng.ts'

// 録音のない音と、録音を読めない時の代わりを波形として計算する。
// AudioContext を使わないので、試験と書き出しの道具からも同じ波形を確かめられる。
export const rate = 32000
export type Wave = Float32Array<ArrayBuffer>
export const blank = (seconds: number): Wave => new Float32Array(Math.round(seconds * rate))

type Random = () => number
export const dust = (seed: number, name: string): Random => rng(seed, 'sound:' + name)

const two = Math.PI * 2

// 二次の共鳴器。中心の高さで音量がほぼ1になる。
export function bell(hz: number, q: number) {
  const w = (two * Math.min(hz, rate * 0.45)) / rate
  const alpha = Math.sin(w) / (2 * q)
  const a0 = 1 + alpha
  const b = alpha / a0
  const a1 = (-2 * Math.cos(w)) / a0
  const a2 = (1 - alpha) / a0
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  return (x: number) => {
    const y = b * (x - x2) - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}
export function dull(hz: number) {
  const k = 1 - Math.exp((-two * hz) / rate)
  let a = 0
  let b = 0
  return (x: number) => {
    a += (x - a) * k
    b += (a - b) * k
    return b
  }
}
export function thin(hz: number) {
  const low = dull(hz)
  return (x: number) => x - low(x)
}

// 立ち上がりと減衰。a は立ち上がり、残りを curve 乗で落とす。
export const swell = (t: number, length: number, a: number, curve = 2) =>
  t < 0 || t > length
    ? 0
    : t < a
      ? Math.sin((t / a) * (Math.PI / 2))
      : Math.max(0, 1 - (t - a) / (length - a)) ** curve

export function add(into: Wave, from: Wave, at = 0, gain = 1) {
  const start = Math.round(at * rate)
  const end = Math.min(from.length, into.length - start)
  for (let i = Math.max(0, -start); i < end; i++) into[start + i]! += from[i]! * gain
  return into
}
export const blend = (seconds: number, ...parts: readonly (readonly [Wave, number, number?])[]) => {
  const out = blank(seconds)
  for (const [part, gain, at] of parts) add(out, part, at, gain)
  return out
}

export function peak(x: Float32Array) {
  let top = 0
  for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]!))
  return top
}
export function rms(x: Float32Array, window = 0.2) {
  const width = Math.min(x.length, Math.round(rate * window))
  let sum = 0
  let top = 0
  for (let i = 0; i < x.length; i++) {
    sum += x[i]! ** 2
    if (i >= width) sum -= x[i - width]! ** 2
    if (i >= width - 1) top = Math.max(top, sum / width)
  }
  return Math.sqrt(top)
}
// 録音の断片と同じ基準に大きさを揃える。
export function level(x: Wave, loud = 0.25) {
  const gain = Math.min(loud / (rms(x) || 1), 0.88 / (peak(x) || 1))
  const edge = Math.min(x.length, Math.round(rate * 0.012))
  for (let i = 0; i < x.length; i++) x[i]! *= gain * Math.min(1, (x.length - 1 - i) / edge)
  return x
}
// 滑らかに頭打ちにして倍音を足す。小さなスピーカーでも低い音の輪郭が残る。
export function warm(x: Wave, drive: number) {
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * drive) / Math.tanh(drive)
  return x
}
// 末尾を先頭へ重ねて、継ぎ目のない繰り返しにする。
export function loop(x: Wave, over: number): Wave {
  const n = Math.round(over * rate)
  const out = x.slice(0, x.length - n)
  for (let i = 0; i < n; i++) {
    const turn = ((i / n) * Math.PI) / 2
    out[i] = out[i]! * Math.sin(turn) + x[out.length + i]! * Math.cos(turn)
  }
  return out
}

type Thud = { f: number; end?: number; s: number; body?: number; grit?: number; tone?: number }
// 足や拳や物の、鈍い一打。
export function thud(r: Random, { f, end = f * 0.5, s, body = 1, grit = 0.4, tone = 900 }: Thud) {
  const out = blank(s)
  const low = dull(tone)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const fall = Math.exp((-t * 7) / s)
    phase += (two * (end + (f - end) * Math.exp((-t * 22) / s))) / rate
    out[i] =
      Math.min(1, t * 900) *
      (Math.sin(phase) * fall * body +
        low(r() * 2 - 1) * Math.exp((-t * 18) / s) * grit * 3 +
        (r() * 2 - 1) * Math.exp(-t * 700) * grit * 0.5)
  }
  return out
}

type Wash = {
  lo: number
  hi: number
  s: number
  attack?: number
  curve?: number
  glide?: number
  rough?: number
  q?: number
}
// 息、風切り、水しぶき、布。帯域を動かせる雑音。
export function wash(
  r: Random,
  { lo, hi, s, attack = 0.1 * s, curve = 2, glide = 1, rough = 0, q = 0.7 }: Wash,
) {
  const out = blank(s)
  let state1 = 0
  let state2 = 0
  let flutter = 1
  let aim = 1
  const cut = thin(lo * 0.7)
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    if (i % 256 === 0) aim = 1 - rough * r()
    flutter += (aim - flutter) * 0.02
    const f = 2 * Math.sin((Math.PI * Math.min(rate * 0.16, hi * glide ** (t / s))) / rate)
    const x = r() * 2 - 1
    state1 += f * state2
    const high = x - state1 - q * state2
    state2 += f * high
    out[i] = cut(state1 + state2 * 0.6) * swell(t, s, attack, curve) * flutter
  }
  return out
}

type Ring = { modes: readonly (readonly [number, number, number])[]; s: number; hit?: number }
// 金属、石、硝子。modes は高さ、大きさ、減衰の秒数。
export function ring(r: Random, { modes, s, hit = 0.2 }: Ring) {
  const out = blank(s)
  for (const [hz, gain, fall] of modes) {
    if (hz > rate * 0.45) continue
    const w = (two * hz) / rate
    const c = 2 * Math.cos(w)
    const from = r() * two
    let a = Math.sin(from)
    let b = Math.sin(from - w)
    const keep = Math.exp(-1 / (rate * fall))
    let g = gain
    for (let i = 0; i < out.length; i++) {
      out[i]! += a * g * Math.min(1, i / 24)
      g *= keep
      const next = c * a - b
      b = a
      a = next
    }
  }
  for (let i = 0; i < Math.min(out.length, 600); i++)
    out[i]! += (r() * 2 - 1) * hit * Math.exp(-i / 60)
  return out
}
// 鐘。下の音、短三度、五度の倍音を持つ。
export const bells = (hz: number, fall: number): Ring['modes'] => [
  [hz * 0.5, 0.5, fall],
  [hz, 0.9, fall * 0.7],
  [hz * 1.003, 0.5, fall * 0.65],
  [hz * 1.19, 0.6, fall * 0.5],
  [hz * 1.5, 0.35, fall * 0.35],
  [hz * 2.01, 0.6, fall * 0.35],
  [hz * 2.52, 0.25, fall * 0.2],
  [hz * 3.03, 0.3, fall * 0.16],
  [hz * 4.18, 0.22, fall * 0.1],
  [hz * 5.43, 0.15, fall * 0.06],
]
// 板金や鎖の、倍音にならない響き。
export const plates = (hz: number, fall: number, r: Random): Ring['modes'] =>
  [1, 1.47, 2.09, 2.56, 3.4, 4.25, 5.6, 7.1].map((k, i) => [
    hz * k * (0.97 + r() * 0.06),
    1 / (1 + i * 0.35),
    fall / (1 + i * 0.4),
  ])

type Crumble = {
  n: number
  lo: number
  hi: number
  s: number
  grain?: number
  q?: number
  front?: number
}
// 小さな打音の散らばり。骨、木片、瓦礫、薪、硬貨。front が大きいほど頭に寄る。
export function crumble(r: Random, { n, lo, hi, s, grain = 0.02, q = 6, front = 1.6 }: Crumble) {
  const out = blank(s)
  for (let k = 0; k < n; k++) {
    const at = r() ** front * Math.max(0, s - grain * 5)
    const hz = lo * (hi / lo) ** r()
    const tone = bell(hz, q)
    const size = 0.25 + r() ** 2
    const start = Math.floor(at * rate)
    const length = Math.min(out.length - start, Math.floor(grain * 5 * rate))
    for (let i = 0; i < length; i++) {
      const x = i < 40 ? (r() * 2 - 1) * 3 : (r() * 2 - 1) * 0.15
      out[start + i]! += tone(x) * size * Math.exp(-i / (grain * rate))
    }
  }
  return out
}

type Creak = { from: number; to: number; s: number; body?: number; jerk?: number; q?: number }
// 木や鉄の軋み。引っ掛かって滑る動きの繰り返しを、材の響きに通す。
export function creak(r: Random, { from, to, s, body = 620, jerk = 0.3, q = 9 }: Creak) {
  const out = blank(s)
  const modes = [1, 1.62, 2.4, 3.7].map((k) => bell(body * k * (0.95 + r() * 0.1), q))
  let phase = 0
  let pace = 1
  let force = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length
    phase += (from * (to / from) ** t * pace) / rate
    let x = 0
    if (phase > 1) {
      phase -= 1
      pace = 1 + (r() * 2 - 1) * jerk
      force = 0.5 + r() * 0.5
      x = force * 6
    }
    force *= 0.995
    x += (r() * 2 - 1) * force * 0.15
    let y = 0
    for (let k = 0; k < modes.length; k++) y += modes[k]!(x) / (1 + k * 0.5)
    out[i] = y * swell(t, 1, 0.08, 0.7)
  }
  return out
}

type Bubbles = { n: number; lo: number; hi: number; s: number; long?: number; rise?: number }
// 泡と滴。高さが上がりながら消える短い音の集まり。
export function bubbles(r: Random, { n, lo, hi, s, long = 0.05, rise = 1.6 }: Bubbles) {
  const out = blank(s)
  for (let k = 0; k < n; k++) {
    const hz = lo * (hi / lo) ** r()
    const length = long * (0.5 + r())
    const start = Math.floor((n === 1 ? 0 : r()) * Math.max(0, s - length) * rate)
    const count = Math.min(out.length - start, Math.floor(length * rate))
    const size = 0.3 + r() * 0.7
    let phase = 0
    for (let i = 0; i < count; i++) {
      const t = i / count
      phase += (two * hz * (1 + (rise - 1) * t * t)) / rate
      out[start + i]! += Math.sin(phase) * size * Math.min(1, t * 20) * Math.exp(-t * 4) * (1 - t)
    }
  }
  return out
}

export type Throat = {
  // 声の高さの道筋。時間（0〜1）と Hz。
  pitch: readonly (readonly [number, number])[]
  s: number
  // 口の形。共鳴の高さ、大きさ、鋭さ。
  mouth: readonly (readonly [number, number, number])[]
  // 息の混ざり、声の荒れ、低い震えの速さと深さ。
  breath?: number
  rough?: number
  growl?: readonly [number, number]
  attack?: number
  curve?: number
  // 声の明るさ。小さいほどこもる。
  edge?: number
}
export function trace(points: readonly (readonly [number, number])[], t: number) {
  let last = points[0]!
  for (const p of points) {
    if (t <= p[0]) {
      const k = p[0] === last[0] ? 1 : (t - last[0]) / (p[0] - last[0])
      return last[1] + (p[1] - last[1]) * k * k * (3 - 2 * k)
    }
    last = p
  }
  return last[1]
}
export function throat(
  r: Random,
  {
    pitch,
    s,
    mouth,
    breath = 0.2,
    rough = 0.05,
    growl,
    attack = 0.12 * s,
    curve = 1.2,
    edge = 0.35,
  }: Throat,
) {
  const out = blank(s)
  const holes = mouth.map(([hz, gain, q]) => ({ gain, f: bell(hz, q) }))
  let phase = 0
  let waver = 0
  let shake = 0
  let low = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length
    waver += ((r() * 2 - 1) * rough * 6 - waver) * 0.004
    phase += (trace(pitch, t) * (1 + waver)) / rate
    if (phase > 1) {
      phase -= 1
      shake = (r() * 2 - 1) * rough * 2
    }
    // 声帯の開閉。開く間は丸く、閉じる時に鋭く落とす。
    const open = phase < 0.6 ? Math.sin((phase / 0.6) * Math.PI) ** 2 : -0.25
    low += (open * (1 + shake) - low) * edge
    const air = (r() * 2 - 1) * breath * (0.4 + 0.6 * Math.max(0, open))
    let y = 0
    const x = low + air
    for (let k = 0; k < holes.length; k++) y += holes[k]!.f(x) * holes[k]!.gain
    const gate = growl
      ? 1 - growl[1] * (0.5 + 0.5 * Math.sin((two * growl[0] * i) / rate + waver * 9))
      : 1
    out[i] = y * gate * swell(t * s, s, attack, curve)
  }
  return out
}
// 高い唸りと低い唸りを重ねた、歪んだ叫びの荒れ。
export function rasp(x: Wave, hz: number, depth: number) {
  for (let i = 0; i < x.length; i++)
    x[i]! *= 1 - depth + depth * Math.abs(Math.sin((Math.PI * hz * i) / rate))
  return x
}
export function reverse(x: Wave): Wave {
  return x.toReversed()
}
