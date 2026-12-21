import { audibility } from '../world/acoustics'
import { distance, type Game, type Noise } from '../game/model'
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
type Cue = { event: Noise; priority: number; until: number; level: number }
let captions: Cue[] = []
const overhead = new Set(['大きな羽音', '翼をたたむ', '翼を広げる'])
const strike = new Set([
  '呻き声',
  '肘が鳴る',
  '荒い息',
  '鎖の音',
  '息を吸う',
  '歯軋り',
  '背を縮める',
  '籠が軋む',
  '縄が張る',
  '鉄輪が鳴る',
  '甲冑が軋む',
  '唸り声',
  '棒を振り上げる',
  '石が擦れる',
  '牙を剥く',
  '水草が揺れる',
  '掛け金が鳴る',
])
// 長い予告は構えの最後まで表示する。攻撃判定はここから作らない。
const warning = new Map([
  ['翼をたたむ', 48],
  ['翼を広げる', 27],
  ['蹄が地面を掻く', 30],
  ['頭が持ち上がる', 24],
  ['棒が地面を叩く', 60],
])
function byDanger(a: Cue, b: Cue) {
  return b.priority - a.priority || b.event.tick - a.event.tick || b.level - a.level
}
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
  const heading = side + depth || (overhead.has(n.name) ? '頭上' : '')
  const name = heading ? heading + '・' + n.name : /鐘/.test(n.name) ? n.name : '足元・' + n.name
  return { pan: x / Math.max(1.5, distance(g.player, n)), word: name }
}
const targets = new WeakMap<AudioParam, number>()
function adjust(param: AudioParam, target: number, at: number) {
  if (targets.get(param) === target) return
  targets.set(param, target)
  param.setTargetAtTime(target, at, 0.08)
}

// 聴覚用の履歴が消えたあとも、長い降下予告の途中で保存した世界には構えが残る。
// 字幕だけを復元して再生、敵の反応、被弾処理は増やさない。
function remainingWarnings(g: Game) {
  const restored: Cue[] = []
  for (const a of g.actors) {
    const flight = a.combat?.flight
    if (flight?.phase !== 'warn' || !a.hp || !a.windup) continue
    const wyvern = a.name === 'ワイバーン'
    const radius = wyvern ? 18 : 12
    const d = distance(a, g.player)
    if (d > radius) continue
    const name = wyvern ? '翼をたたむ' : '翼を広げる'
    if (g.noises.some((n) => n.name === name && n.tick === flight.attack && distance(a, n) < 0.1))
      continue
    const event = { x: a.x, y: a.y, floor: a.floor, tick: flight.attack ?? g.tick, radius, name }
    restored.push({ event, priority: 2, until: g.tick + a.windup, level: 1 - (0.85 * d) / radius })
  }
  return restored
}

// 余韻の再生と字幕は通知を読むだけ。同じtickの別々の音は残し、描画ごとの再生を防ぐ。
export function listen(g: Game, angle: number, effects: number, ambient: number): string {
  if (world !== g) {
    world = g
    seen = new WeakSet()
    captions = remainingWarnings(g)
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
  const incoming: Cue[] = []
  for (let i = g.noises.length - 1; i >= 0; i--) {
    const n = g.noises[i]!
    if (seen.has(n)) break
    seen.add(n)
    const duration = warning.get(n.name)
    const priority = duration ? 2 : strike.has(n.name) ? 1 : 0
    const age = g.tick - n.tick
    if (age > (duration ?? (priority ? 21 : 8)) || n.radius <= 0) continue
    // 上空からの翼の音は低い地上の壁を越える。地下へは届かせない。
    const margin = overhead.has(n.name)
      ? n.radius - distance(g.player, n)
      : audibility(g, g.player, n)
    if (margin < 0) continue
    incoming.push({
      event: n,
      priority,
      until: n.tick + (duration ?? (priority ? 21 : 46)),
      level: 0.15 + (0.85 * margin) / n.radius,
    })
  }
  if (incoming.length) {
    incoming.sort(byDanger)
    // 大勢の死者が同時に動いても降下予告と蹄の音を先に鳴らす。
    if (engine && effects > 0) {
      let played = 0
      const crowd = incoming.length > 4 ? new Set<string>() : undefined
      const alert =
        captions.some(
          (c) => c.priority === 2 && c.until >= g.tick && c.event.floor === g.player.floor,
        ) || incoming[0]!.priority === 2
      for (const cue of incoming) {
        const n = cue.event
        // 復帰時は残っていた予告を字幕で引き継ぎ、古い音の出だしを重ねない。
        if (g.tick - n.tick > 8) continue
        const { pan, word } = direction(g, n, angle)
        if (crowd?.has(word)) continue
        crowd?.add(word)
        const volume = alert && cue.priority < 2 ? cue.level * 0.38 : cue.level
        playEffect(engine.context, engine.effects, n.name, pan, volume)
        if (++played >= 8) break
      }
    }
    captions.push(...incoming.filter((c) => c.event.name !== '足音'))
    captions.sort(byDanger)
  }
  if (!captions.length) return ''
  const words: string[] = []
  const keep: Cue[] = []
  for (const cue of captions) {
    if (cue.until < g.tick || cue.event.floor !== g.player.floor) continue
    if (words.length && !cue.priority) break
    const word = direction(g, cue.event, angle).word
    if (words.includes(word)) continue
    keep.push(cue)
    words.push(word)
    if (words.length === 2) break
  }
  captions = keep
  return words.join('　')
}
