import { onGrate } from './millrace'
import { footfalls, footfallCaption } from './footfalls'
import { windPhase, gust as windStrength } from '../game/sky'
import { throughGrate } from '../world/grate'
import { audibility } from '../world/acoustics'
import { caller, distance, type Actor, type Game, type Noise, type Pos } from '../game/model'
import { shallows } from '../game/shore'
import { attackVoice } from '../game/combat'
import { covered } from '../world/rain'
import { crossings } from '../world/terrain'
import { paved } from './church'
import { inside, nearby } from '../world/space'
import { bearing } from './direction'
import { weatherBed, playEffect, Voices, type Footing } from './sound'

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
  const wind = weatherBed(context)
  const air = context.createBiquadFilter()
  air.type = 'lowpass'
  air.frequency.value = 320
  const gust = context.createOscillator()
  gust.frequency.value = 0.104
  const drift = context.createGain()
  drift.gain.value = 87
  gust.connect(drift).connect(air.frequency)
  gust.start()
  drift.connect(wind.detune)
  wind.connect(air).connect(ambient)
  wind.start()
  const listener = { x: 0, y: 0, angle: 0, floor: 0, sheltered: false, inspectAt: 0 }
  return { context, effects, ambient, air, listener, voices: new Voices() }
}
let engine: ReturnType<typeof mixer> | undefined
let world: Game | undefined
let seen = new WeakSet<Noise>()
type Cue = {
  event: Noise
  priority: number
  until: number
  level: number
  muffled: boolean
  actor?: Actor
  walker?: Actor
}
let captions: Cue[] = []
let heardThrough = 0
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
// この二つは walk で自分が出す音。数tickまとめて進んでも自分の一歩を背後に定位しない。
function ownStep(name: string) {
  return name === '水音' || name === '足音'
}
// 戸などの単発音は0.4秒読めるようにし、その後は近づく足音の方角を優先。
function captionTime(cue: Cue) {
  return cue.event.tick - (cue.walker ? 12 : 0)
}
function byDanger(a: Cue, b: Cue) {
  return (
    b.priority - a.priority ||
    Number(ownStep(a.event.name)) - Number(ownStep(b.event.name)) ||
    captionTime(b) - captionTime(a) ||
    b.level - a.level
  )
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
    engine.voices.clear()
    const { context, effects, ambient } = engine
    for (const bus of [effects, ambient]) {
      targets.delete(bus.gain)
      bus.gain.cancelScheduledValues(context.currentTime)
      bus.gain.setTargetAtTime(0, context.currentTime, 0.008)
    }
  }
}
function direction(g: Game, n: Noise, angle: number) {
  if (ownStep(n.name)) return { pan: 0, word: '足元・' + n.name }
  const { heading: side, pan } = bearing(g.player, n, angle)
  const heading = side || (overhead.has(n.name) ? '頭上' : '')
  const name = heading ? heading + '・' + n.name : /鐘/.test(n.name) ? n.name : '足元・' + n.name
  return { pan, word: name }
}
const targets = new WeakMap<AudioParam, number>()
function adjust(param: AudioParam, target: number, at: number) {
  if (targets.get(param) === target) return
  targets.set(param, target)
  param.setTargetAtTime(target, at, target ? 0.08 : 0.008)
}

// 伝播の半径は変えず、描画された足場から発音時の材質だけを選ぶ。
export function footing(g: Game, p: Pos): Footing {
  if (p.floor < 0) return 'stone'
  for (const b of crossings) {
    if (Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2)
      return g.generatorVersion >= 4 && b.name === '林の小橋' ? 'wood' : 'stone'
  }
  for (const h of g.houses) {
    if (paved(h, p.x, p.y)) return 'stone'
    if (onGrate(h, p.x, p.y)) return 'wood'
  }
  if (inside(g, p)) return 'wood'
  for (const b of nearby(g, p, 3.6)) {
    if (
      b.name === '水車' &&
      b.w >= 1.25 &&
      p.x >= b.x - 1.95 &&
      p.x < b.x - 0.625 &&
      Math.abs(p.y - b.y) < 1.8
    )
      return 'wood'
    if (b.name === '桟橋' && Math.abs(p.x - b.x) <= 3.2 && Math.abs(p.y - b.y + 0.55) <= 1.05)
      return 'wood'
    if (!b.hp || Math.abs(p.x - b.x) > b.w / 2 || Math.abs(p.y - b.y) > b.h / 2) continue
    if (b.kind === 'floor') return 'wood'
    if (b.name === '回廊の屋根') return 'stone'
  }
  return g.weather === '雨' && !covered(g, p) ? 'mud' : 'earth'
}

function volumeAt(g: Game, n: Noise) {
  // 上空からの翼の音は低い地上の壁を越える。地下へは届かせない。
  const margin = overhead.has(n.name)
    ? n.radius - distance(g.player, n)
    : audibility(g, g.player, n)
  if (margin < 0) return undefined
  return {
    level: 0.15 + (0.85 * margin) / n.radius,
    muffled: n.radius - margin - distance(g.player, n) >= 5 - 1e-6,
  }
}

// 狼からの音が届かない側では、触った戸自体の金具を音源にする。
// 窓を抜ける音と重ねず、戸一枚の減衰も、敵が調べる元の音も保つ。
function latchAt(g: Game, n: Noise, actor: Actor | undefined) {
  if (
    actor?.combat?.special !== 'open' ||
    actor.floor !== n.floor ||
    audibility(g, g.player, n) >= 0
  )
    return n
  const door = nearby(g, g.player, n.radius).find(
    (b) => b.id === actor.combat?.entry && b.kind === 'door' && b.hp && !b.open,
  )
  return door ? { ...n, x: door.x, y: door.y } : n
}

function fromActor(n: Noise, a: Actor) {
  const source = caller(n)
  return source ? source === a : distance(a, n) < 0.1
}

// 構えた本人と声を組にする。音の履歴が切れた後の読込でも、残りの構えから字幕だけを復元する。
function windups(g: Game, fresh: Noise[], loading: boolean) {
  const matches = new Map<Noise, Actor>()
  for (const a of g.actors) {
    if (!a.windup || a.hp <= 0) continue
    const flight = a.combat?.flight
    const diving = flight?.phase === 'warn'
    const special = a.combat?.special
    if (special === 'climb' || flight?.phase === 'rise') continue
    const name = diving
      ? a.name === 'ワイバーン'
        ? '翼をたたむ'
        : '翼を広げる'
      : attackVoice(
          a.name === '溺死者' && g.generatorVersion >= 4 && !shallows(g, a) ? '歩く死者' : a.name,
          special,
        )
    if (!name) continue
    const original = fresh.find(
      (n) =>
        n.floor === g.player.floor &&
        n.name === name &&
        fromActor(n, a) &&
        !matches.has(n) &&
        (!diving || flight.attack === undefined || n.tick === flight.attack),
    )
    if (original) {
      matches.set(original, a)
      continue
    }
    if (!loading) continue
    const radius = diving
      ? a.name === 'ワイバーン'
        ? 18
        : 12
      : special === 'open'
        ? 6
        : special === 'charge' || special === 'warn' || special === 'shift'
          ? 12
          : 9
    const source = {
      x: a.x,
      y: a.y,
      floor: a.floor,
      tick: diving ? (flight.attack ?? g.tick) : g.tick,
      name,
      radius,
    }
    // 別階から聞こえるときは、保存前と同じく格子の出口を音源にする。
    const event = a.floor === g.player.floor ? latchAt(g, source, a) : throughGrate(g, source)
    if (!event) continue
    const mix = volumeAt(g, event)
    if (mix)
      captions.push({
        event,
        ...mix,
        priority: warning.has(name) ? 2 : 1,
        until: g.tick + a.windup,
        actor: a,
      })
  }
  return matches
}

function audible(c: Cue, g: Game) {
  return (
    c.until >= g.tick &&
    c.event.floor === g.player.floor &&
    (!c.walker || c.walker.hp > 0) &&
    (!c.actor || (c.actor.hp > 0 && !!c.actor.windup))
  )
}

// 余韻の再生と字幕は通知を読むだけ。同じtickの別々の音は残し、描画ごとの再生を防ぐ。
export function listen(
  g: Game,
  angle: number,
  effects: number,
  ambient: number,
  warningsOnly = false,
): string {
  return mixSound(g, angle, effects, ambient, warningsOnly ? 'danger' : 'all')
}

export function restoreAudio(g: Game, angle: number) {
  mixSound(g, angle, 0, 0, 'restore')
}

function mixSound(
  g: Game,
  angle: number,
  effects: number,
  ambient: number,
  mode: 'all' | 'danger' | 'restore',
): string {
  const loading = world !== g
  if (loading) {
    engine?.voices.clear()
    world = g
    seen = new WeakSet()
    captions = []
  }
  silent = false
  const incoming: Cue[] = []
  const fresh: Noise[] = []
  for (let i = g.noises.length - 1; i >= 0; i--) {
    const n = g.noises[i]!
    if (seen.has(n)) break
    seen.add(n)
    if (n.radius > 0) fresh.push(n)
  }
  const actors =
    loading || fresh.some((n) => warning.has(n.name) || strike.has(n.name) || n.name === '鎖を引く')
      ? windups(g, fresh, loading)
      : undefined
  for (const n of fresh) {
    const actor = actors?.get(n)
    const duration = warning.get(n.name)
    const priority = duration ? 2 : actor || strike.has(n.name) ? 1 : 0
    const age = g.tick - n.tick
    // 履歴のうち、本人が構えを解いた予告は復元しない。打撃や戸の単発音はそのまま。
    // 通常の描画でも、初めて聞くまでに本人が倒れたり、鉄槌で姿勢を崩したりする。
    if (
      !actor &&
      (priority || n.name === '鎖を引く') &&
      (caller(n) || mode === 'restore' || (loading && age > 0))
    )
      continue
    if (!actor && age > (duration ?? (priority ? 21 : 8))) continue
    const event = latchAt(g, n, actor)
    const mix = volumeAt(g, event)
    if (!mix) continue
    const cue: Cue = {
      event,
      priority,
      until: actor?.windup ? g.tick + actor.windup : n.tick + (duration ?? (priority ? 21 : 46)),
      ...mix,
    }
    if (actor) cue.actor = actor
    incoming.push(cue)
  }
  if (incoming.length) incoming.sort(byDanger)
  // 足運びを足す前の件数で同音の間引きを決め、元の出来事の発音枠と順序を守る。
  const crowded = incoming.length > 4
  const alert = !!incoming[0]?.priority || captions.some((c) => c.priority && audible(c, g))
  if (!loading && !alert && heardThrough !== g.tick) {
    let loudest: Cue | undefined
    for (const { event, walker } of footfalls(g, heardThrough)) {
      const mix = volumeAt(g, event)
      if (mix && (!loudest || mix.level > loudest.level)) {
        loudest = {
          event,
          walker,
          priority: 0,
          until: g.tick + footfallCaption(event.name),
          ...mix,
        }
      }
    }
    if (loudest) incoming.push(loudest)
  }
  heardThrough = g.tick
  if (engine) {
    const { context, air, listener } = engine
    const at = context.currentTime
    engine.voices.prune(at)
    const moved =
      listener.x !== g.player.x || listener.y !== g.player.y || listener.floor !== g.player.floor
    // 自作の屋根や軒下も雨の遮蔽に含む。同じ場所で屋根が落ちたら再検査する。
    if (loading || moved || listener.inspectAt <= g.tick) {
      listener.sheltered = covered(g, g.player)
      listener.inspectAt = g.tick + 3
    }
    if (listener.angle !== angle || moved) {
      listener.floor = g.player.floor
      listener.angle = angle
      listener.x = g.player.x
      listener.y = g.player.y
      engine.voices.turn(at, angle)
    }
    const sheltered = listener.sheltered
    const rain = g.weather === '雨'
    const wind = g.player.floor ? 0 : windStrength(windPhase(g.time)) * (sheltered ? 0.25 : 1)
    adjust(engine.effects.gain, effects, at)
    const roofRain = rain && sheltered && !g.player.floor
    const bed = roofRain ? 0.112 : sheltered ? 0.075 : rain ? 0.19 : 0.16
    adjust(engine.ambient.gain, ambient * (bed + wind * 0.19) * (alert && effects ? 0.47 : 1), at)
    adjust(
      air.frequency,
      (roofRain ? 610 : sheltered ? 225 : rain ? 2900 : g.weather === '霧' ? 285 : 430) +
        wind * (rain && !sheltered ? -1750 : 770),
      at,
    )
  }
  if (incoming.length) {
    // 大勢の死者が同時に動いても降下予告と蹄の音を先に鳴らす。
    if (engine && effects > 0) {
      const { voices, context, effects: bus } = engine
      let played = 0
      const crowd = crowded ? new Set<string>() : undefined
      for (const cue of incoming) {
        const n = cue.event
        // 復帰時は残っていた予告を字幕で引き継ぎ、古い音の出だしを重ねない。
        if (g.tick - n.tick > 8) continue
        const { pan, word } = direction(g, n, angle)
        if (crowd?.has(word)) continue
        crowd?.add(word)
        const volume = alert && !cue.priority ? cue.level * 0.38 : cue.level
        voices.play(context.currentTime, cue.walker ? -1 : cue.priority, volume, () => {
          const voice = playEffect(
            context,
            bus,
            n.name,
            pan,
            volume,
            n.name === '足音' || cue.walker ? footing(g, n) : undefined,
            ownStep(n.name) || cue.walker ? Math.sin(n.tick * 2.39) : 0,
            cue.muffled,
          )
          // 正常に打ち終えた後の余韻は残し、予備中に倒れた個体の次の一打は止める。
          const actor = cue.actor
          if (voice && actor)
            voice.interrupted = () => g.tick < cue.until && (!actor.windup || actor.hp <= 0)
          // 加工は25秒。最後の1秒で止まり、残りの一往復を鳴らさない。
          if (voice && (n.name === '製材台' || n.name === '水車')) {
            const motor = nearby(g, n, 0).find((b) => b.name === n.name && b.kind === 'facility')
            const end = motor?.ready
            if (end) voice.interrupted = () => g.time >= end || motor?.ready !== end
          }
          // 足元で出した音を移動するたびに背後に振らない。
          if (!voice || ownStep(n.name) || distance(g.player, n) < 0.4) return voice
          let previous = pan
          voice.turn = (azimuth) => {
            // 発音した場所を保ち、同じ予告の途中でも字幕と一緒に左右を変える。
            const next = direction(g, n, azimuth).pan
            if (next === previous) return
            previous = next
            voice.pan.setTargetAtTime(next, context.currentTime, 0.01)
          }
          return voice
        })
        if (++played >= Voices.limit) break
      }
    }
    captions.push(...incoming.filter((c) => c.event.name !== '足音'))
  }
  if (loading || incoming.length) captions.sort(byDanger)
  if (!captions.length) return ''
  const words: string[] = []
  const keep: Cue[] = []
  for (const cue of captions) {
    if (!audible(cue, g)) continue
    if (keep.length && !cue.priority) break
    // 表示枠は二件。三件目以降の予告も構えが続く限り候補に残す。
    keep.push(cue)
    if (words.length === 2 || (mode === 'danger' && !cue.priority)) continue
    const word = direction(g, cue.event, angle).word
    if (words.includes(word)) continue
    words.push(word)
  }
  captions = keep
  return words.join('　')
}
