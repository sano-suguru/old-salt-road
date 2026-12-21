import { audibility } from '../world/acoustics'
import type { Game, Noise } from '../game/model'
import { inside } from '../world/space'
import { projection } from './projection'
import { noise, playEffect } from './sound'

function mixer() {
  const context = new AudioContext()
  const effects = context.createGain()
  const ambient = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.ratio.value = 8
  effects.connect(limiter)
  ambient.connect(limiter)
  limiter.connect(context.destination)
  effects.gain.value = 0
  ambient.gain.value = 0
  const wind = noise(context)
  const air = context.createBiquadFilter()
  air.type = 'lowpass'
  air.frequency.value = 320
  const gust = context.createOscillator()
  gust.frequency.value = 0.104
  const drift = context.createGain()
  drift.gain.value = 87
  gust.connect(drift).connect(air.frequency)
  gust.start()
  wind.loop = true
  wind.connect(air).connect(ambient)
  wind.start()
  return { context, effects, ambient, air }
}
let engine: ReturnType<typeof mixer> | undefined
let world: Game | undefined
let seen = new WeakSet<Noise>()
let caption: { event: Noise; until: number } | undefined
let silent = true
export function unlock() {
  try {
    engine ??= mixer()
    if (engine.context.state === 'suspended') void engine.context.resume().catch(() => {})
  } catch {
    // 音声出力が使えない機器でもシミュレーションと字幕を残す。
  }
}
export function silence() {
  if (silent) return
  silent = true
  if (engine) {
    const { context, effects, ambient } = engine
    for (const bus of [effects, ambient]) {
      targets.delete(bus.gain)
      bus.gain.cancelScheduledValues(context.currentTime)
      bus.gain.setTargetAtTime(0, context.currentTime, 0.008)
    }
  }
}
function direction(g: Game, n: Noise, angle: number) {
  const { x, y } = projection(angle, 1).project(n.x - g.player.x, n.y - g.player.y, 0)
  const side = Math.abs(x) < 0.4 ? '' : x > 0 ? '右' : '左'
  const depth = Math.abs(y) < 0.4 ? '' : y > 0 ? '手前' : '奥'
  const heading = side + depth
  const name = heading ? heading + '・' + n.name : /鐘/.test(n.name) ? n.name : '足元・' + n.name
  return { pan: Math.max(-1, Math.min(1, x / 6)), word: name }
}
const targets = new WeakMap<AudioParam, number>()
function adjust(param: AudioParam, target: number, at: number) {
  if (targets.get(param) === target) return
  targets.set(param, target)
  param.setTargetAtTime(target, at, 0.08)
}

// 余韻の再生と字幕は通知を読むだけ。同じtickの別々の音は残し、描画ごとの再生を防ぐ。
export function listen(g: Game, angle: number, effects: number, ambient: number): string {
  if (world !== g) {
    world = g
    seen = new WeakSet()
    caption = undefined
  }
  silent = false
  if (engine) {
    const { context, air } = engine
    const at = context.currentTime
    const sheltered = g.player.floor < 0 || !!inside(g, g.player)
    const rain = g.weather === '雨'
    adjust(engine.effects.gain, effects, at)
    adjust(engine.ambient.gain, ambient * (sheltered ? 0.075 : rain ? 0.22 : 0.16), at)
    adjust(air.frequency, sheltered ? 225 : rain ? 2900 : g.weather === '霧' ? 285 : 430, at)
  }
  if (caption && caption.event.floor !== g.player.floor) caption = undefined
  let played = 0
  for (let i = g.noises.length - 1; i >= 0; i--) {
    const n = g.noises[i]!
    if (seen.has(n)) break
    seen.add(n)
    if (g.tick - n.tick > 8 || n.radius <= 0) continue
    const margin = audibility(g, g.player, n)
    if (margin < 0) continue
    if (n.name !== '足音' && (!caption || caption.event.tick < n.tick))
      caption = { event: n, until: g.tick + 46 }
    if (!engine || effects <= 0 || played >= 8) continue
    const { pan } = direction(g, n, angle)
    playEffect(engine.context, engine.effects, n.name, pan, 0.15 + (0.85 * margin) / n.radius)
    played++
  }
  return caption && g.tick <= caption.until ? direction(g, caption.event, angle).word : ''
}
