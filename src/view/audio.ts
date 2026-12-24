import { footMaterial as footing } from '../game/tread'
import { restSpeed } from './motion'
import { whisper } from './whispers'
import { footfalls, footfallCaption } from './footfalls'
import { windPhase, gust as windStrength } from '../game/sky'
import { throughGrate } from '../world/grate'
import { audibility } from '../world/acoustics'
import { caller, distance, type Actor, type Game, type Noise } from '../game/model'
import { wading } from '../game/shore'
import { attackVoice } from '../game/combat'
import { covered } from '../world/rain'
import { inside, nearby } from '../world/space'
import { roads } from '../world/district'
import { bearing } from './direction'
import { ambience, distantObject, echo, hunted, place, scene } from './ambience'
import { loadRecordings, recordings } from './samples'
import { weatherBed, playEffect, Voices } from './sound'
import type { Footing } from './voicing'

function mixer() {
  const context = new AudioContext()
  const effects = context.createGain()
  const ambient = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.ratio.value = 8
  effects.connect(limiter)
  ambient.connect(limiter)
  // 圧縮が追いつかない打音の頭だけを丸め、出力が振り切れて割れるのを防ぐ。
  const ceiling = context.createWaveShaper()
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1
    const over = Math.abs(x) - 0.7
    return over < 0 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh(over / 0.28))
  })
  limiter.connect(ceiling).connect(context.destination)
  effects.gain.value = 0
  ambient.gain.value = 0
  // 残響は効果音の音量より手前に置き、消音した時に余韻だけが残らないようにする。
  const stage = context.createGain()
  // 三体に襲われても圧縮で予告が潰れない余裕を残す。
  stage.gain.value = 0.8
  stage.connect(effects)
  function reverberate(seconds: number, dark: number) {
    const buffer = echo(context, seconds, dark)
    const wet = context.createGain()
    wet.gain.value = 0
    wet.connect(effects)
    let reverb: ConvolverNode | undefined
    // 畳み込みは入力を止めても余韻を出し続ける。世界を読み直した時は作り直して消す。
    function renew() {
      if (reverb) {
        stage.disconnect(reverb)
        reverb.disconnect()
      }
      reverb = context.createConvolver()
      reverb.buffer = buffer
      stage.connect(reverb).connect(wet)
    }
    renew()
    return { gain: wet.gain, renew }
  }
  const chamber = reverberate(0.55, 0.7)
  const hall = reverberate(2.3, 0.4)
  const beds = ambience(context, ambient)
  const synthetic = context.createGain()
  synthetic.gain.value = 0
  synthetic.connect(ambient)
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
  wind.connect(air).connect(synthetic)
  wind.start()
  const listener = {
    x: 0,
    y: 0,
    angle: 0,
    floor: 0,
    sheltered: false,
    chased: false,
    place: 'open' as ReturnType<typeof place>,
    inspectAt: 0,
  }
  // prettier-ignore
  return {
    context, effects, stage, ambient, synthetic, beds, chamber, hall, air, listener,
    voices: new Voices(),
  }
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
const overhead = new Set(['大きな羽音', '翼をたたむ', '翼を広げる', '遠い鐘'])
export const strike = new Set([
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
export const warning = new Map([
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
    void loadRecordings()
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
  // 傷を負った声は自分のもの。足元に別の誰かがいるように読ませない。
  if (!heading && n.name === '負傷') return { pan, word: '自分・負傷' }
  const name = heading ? heading + '・' + n.name : /鐘/.test(n.name) ? n.name : '足元・' + n.name
  return { pan, word: name }
}
const targets = new WeakMap<AudioParam, number>()
function adjust(param: AudioParam, target: number, at: number) {
  if (targets.get(param) === target) return
  targets.set(param, target)
  param.setTargetAtTime(target, at, target ? 0.08 : 0.008)
}

export { footing }

// 足音だけに使う細かい材質。道から外れた土は草地で、藁の荷のそばには藁が散る。
function ground(g: Game, n: Noise): Footing {
  const base = footing(g, n)
  if (base !== 'earth' || inside(g, n)) return base
  if (nearby(g, n, 1.3).some((b) => b.hp && /藁|干し草/.test(b.name))) return 'straw'
  const trodden = roads(g, n.x, n.y, 3).some(({ points, i, cart }) => {
    const a = points[i - 1]!,
      b = points[i]!
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = ((n.x - a.x) * dx + (n.y - a.y) * dy) / (dx * dx + dy * dy || 1)
    const s = Math.max(0, Math.min(1, t))
    return Math.hypot(n.x - a.x - dx * s, n.y - a.y - dy * s) < (cart ? 1.6 : 1.1)
  })
  return trodden || place(g) === 'town' ? 'earth' : 'grass'
}

// 個体ごとに声の高さを変え、同じ種別が並んでも別の口から聞こえるようにする。
function timbre(a: Actor | undefined) {
  if (!a) return 1
  let n = 7
  for (let i = 0; i < a.id.length; i++) n = (n * 31 + a.id.charCodeAt(i)) % 1009
  return 0.94 + (n / 1009) * 0.12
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
      : attackVoice(a.name === '溺死者' && !wading(g, a) ? '歩く死者' : a.name, special)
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

export function restoreAudio(g: Game, angle: number, mode: 'restore' | 'respawn' = 'restore') {
  mixSound(g, angle, 0, 0, mode)
}

function mixSound(
  g: Game,
  angle: number,
  effects: number,
  ambient: number,
  mode: 'all' | 'danger' | 'restore' | 'respawn',
): string {
  const loading = world !== g || mode === 'respawn'
  if (loading) {
    if (engine) {
      engine.voices.clear()
      engine.chamber.renew()
      engine.hall.renew()
    }
    world = g
    // 再出発は同じ世界で聞き手が替わる。続く構えは新しい位置で調べ直す。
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
    if (n.radius > 0 && !n.prior) fresh.push(n)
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
    const event = whisper(g, heardThrough)
    const mix = event && volumeAt(g, event)
    if (event && mix) incoming.push({ event, priority: 0, until: g.tick + 46, ...mix })
  }
  const previousTick = heardThrough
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
      listener.place = place(g)
      listener.chased = hunted(g)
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
    adjust(engine.ambient.gain, ambient * (alert && effects ? 0.47 : 1), at)
    const { place: here, chased } = listener
    adjust(engine.chamber.gain, here === 'inside' ? 0.22 : here === 'under' ? 0.1 : 0, at)
    // 屋外では反射を足さず、中断した攻撃の余韻を残さない。
    adjust(engine.hall.gain, here === 'under' ? 0.34 : here === 'inside' ? 0.03 : 0, at)
    const bank = recordings()
    adjust(engine.synthetic.gain, bank ? 0 : bed + wind * 0.19, at)
    if (bank && ambient > 0) {
      engine.beds.blend(bank, scene(g, here, sheltered, chased), at)
      const event = alert ? undefined : distantObject(g, here, chased, previousTick)
      if (event && !loading) engine.beds.strike(bank, event)
    }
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
      const { voices, context, stage: bus } = engine
      let played = 0
      const crowd = crowded ? new Set<string>() : undefined
      for (const cue of incoming) {
        const n = cue.event
        // 復帰時は残っていた予告を字幕で引き継ぎ、古い音の出だしを重ねない。
        if (g.tick - n.tick > 8) continue
        const { pan, word } = direction(g, n, angle)
        if (crowd?.has(word)) continue
        crowd?.add(word)
        // 自分の足音は距離で弱まらない。忍び足、歩き、駆け足の違いを半径から取る。
        const own = ownStep(n.name) ? Math.min(0.8, 0.28 + n.radius * 0.05) : 1
        const volume = cue.level * own * (alert && !cue.priority ? 0.38 : 1)
        voices.play(context.currentTime, cue.walker ? -1 : cue.priority, volume, () => {
          const voice = playEffect(
            context,
            bus,
            n.name,
            pan,
            volume,
            n.name === '足音' || cue.walker ? ground(g, n) : undefined,
            ownStep(n.name) || cue.walker ? Math.sin(n.tick * 2.39) : 0,
            cue.muffled,
            timbre(cue.actor ?? cue.walker),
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
    // 休息中の単発音も46 tick分の読む時間を保つ。攻撃の予告は本人の動きに従う。
    if (!loading && g.player.rest && !cue.priority && !cue.walker) {
      const elapsed = g.tick - Math.max(previousTick, cue.event.tick)
      if (elapsed > 0 && elapsed <= restSpeed) cue.until += elapsed * (1 - 1 / restSpeed)
    }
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
