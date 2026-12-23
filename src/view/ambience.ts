import type { Game } from '../game/model'
import { distance, region } from '../game/model'
import { hourOf, day, dawn } from '../game/hours'
import { windPhase, gust } from '../game/sky'
import { centre } from '../world/terrain'
import { noise } from '../world/noise'
import { inside } from '../world/space'
import type { Bank, BedName, ClipName } from './samples'

export type Place = 'under' | 'inside' | 'town' | 'wood' | 'marsh' | 'open'
// 家並みの広がり。街道の途中では風の鳴る路地の音を使わない。
const outskirts = 95
export function place(g: Game): Place {
  const p = g.player
  if (p.floor < 0) return 'under'
  if (inside(g, p)) return 'inside'
  const id = region(p)
  if ((id === 'D' || id === 'E') && distance(p, centre(id)) < outskirts) return 'town'
  return id === 'A' ? 'wood' : id === 'F' ? 'marsh' : 'open'
}

// 敵の間合い。本人が見つけられ、追われている間だけ緊張の層を入れる。
export function hunted(g: Game) {
  return g.actors.some(
    (a) =>
      a.hp > 0 &&
      a.combat?.quarry === g.player.id &&
      a.floor === g.player.floor &&
      distance(a, g.player) < 24,
  )
}

// 五十秒の区切りごとに、風も持続音もほとんど止まる時間を挟む。
const spell = 1500
export function lull(g: Game) {
  return noise(Math.floor(g.tick / spell), (g.seed % 983) + 5) < 0.2
}

export type Scene = Record<BedName, number>
const layers = [
  'windOpen',
  'windWood',
  'windTown',
  'room',
  'cave',
  'marsh',
  'fire',
  'rain',
  'roof',
  'dread',
  'strain',
  'pulse',
] as const satisfies readonly BedName[]
const silent = (): Scene => ({
  windOpen: 0,
  windWood: 0,
  windTown: 0,
  room: 0,
  cave: 0,
  marsh: 0,
  fire: 0,
  rain: 0,
  roof: 0,
  dread: 0,
  strain: 0,
  pulse: 0,
})
// 屋根や地下に入った時はすぐに替え、持続音は気づかないうちに替える。
const paces: Partial<Record<BedName, number>> = { fire: 1.5, dread: 1.5, strain: 1.5 }

// 場所、時刻、天気、追跡の有無から、重ねる環境音の大きさを決める。状態は変えない。
export function scene(g: Game, at: Place, sheltered: boolean, chased: boolean): Scene {
  const mix = silent()
  const hour = hourOf(g)
  const time = g.time % day
  const outdoors = at !== 'under' && at !== 'inside'
  const quiet = hour === 'hush' || lull(g)
  // 夜が明けてから一時間かけて、張りつめた音が戻る。それまでは風だけにする。
  const eased = Math.min(1, Math.max(0, (time - dawn) / 3600))
  const strainful = hour === 'day' ? 0.35 * eased : 1
  const breeze =
    (hour === 'hush' ? 0.18 : lull(g) ? 0.3 : hour === 'night' ? 1.1 : 0.9) *
    (0.8 + 1.3 * gust(windPhase(g.time))) *
    (sheltered && outdoors ? 0.35 : 1)
  if (at === 'under') mix.cave = 0.3
  else {
    mix.windOpen = (at === 'open' ? 0.34 : at === 'marsh' ? 0.24 : outdoors ? 0.13 : 0.04) * breeze
    mix.windWood = (at === 'wood' ? 0.3 : at === 'open' ? 0.06 : 0) * breeze
    mix.windTown = (at === 'town' ? 0.2 : at === 'inside' ? 0.05 : 0) * breeze
  }
  if (at === 'marsh') mix.marsh = 0.16
  if (at === 'inside') mix.room = hour === 'day' ? 0.16 : 0.22
  // 遠い煙の下の火は、風が止むほど聞こえる。
  if (outdoors) mix.fire = hour === 'day' ? 0.08 : hour === 'hush' ? 0.2 : 0.13
  if (g.weather === '雨' && at !== 'under') {
    if (sheltered) mix.roof = 0.14
    else mix.rain = 0.46
  }
  const dread = (g.player.dread ?? 0) / 100
  // 静止の間は、ほかの音が引いた後に不協和な持続音だけが残る。
  mix.dread = (hour === 'hush' ? 0.34 : quiet ? 0.03 : at === 'under' ? 0.2 : 0.11) * strainful
  mix.strain = (hour === 'hush' ? 0.16 : quiet ? 0 : 0.05) * strainful + dread * 0.12
  mix.dread += dread * 0.16
  if (chased) {
    mix.pulse = 0.13
    mix.dread += 0.03
  }
  return mix
}

type Object = readonly [clip: ClipName, gain: number, rate: number, low: number]
// 遠くの物音。攻撃の予告が使う録音は避け、低く遠い響きにして区別する。
export const objects: Record<Place, readonly Object[]> = {
  open: [
    ['timber', 0.33, 0.7, 700],
    ['clank', 0.23, 0.6, 800],
    ['rubble', 0.33, 0.7, 900],
    ['creakLong', 0.26, 0.6, 900],
  ],
  wood: [
    ['creakLong', 0.33, 0.65, 1000],
    ['creakLong', 0.29, 0.5, 800],
    ['timber', 0.33, 0.75, 700],
  ],
  town: [
    ['creakLong', 0.29, 0.8, 1200],
    ['clank', 0.23, 0.75, 1000],
    ['doorShut', 0.33, 0.75, 800],
    ['wheelSqueak', 0.14, 0.55, 1600],
    ['timber', 0.26, 0.8, 700],
  ],
  marsh: [
    ['plunge', 0.26, 0.6, 800],
    ['creakLong', 0.26, 0.6, 900],
    ['drop', 0.23, 0.6, 1400],
  ],
  inside: [
    ['boardCreak', 0.26, 0.8, 1300],
    ['creakLong', 0.23, 0.8, 1200],
    ['knock', 0.23, 0.7, 800],
    ['wheelSqueak', 0.12, 0.6, 1500],
  ],
  under: [
    ['drop', 0.33, 0.7, 2200],
    ['rubble', 0.26, 0.75, 1100],
    ['clank', 0.23, 0.5, 700],
    ['timber', 0.26, 0.55, 500],
  ],
}
// 静止と追跡の間だけに打つ、低い金属の一打。
const stroke: Object = ['clank', 0.15, 0.34, 520]

const every = 300
// 世界の時刻から決めるので、描画の回数や乱数に左右されない。
export function distantObject(g: Game, at: Place, chased: boolean, last: number) {
  const turn = Math.floor(g.tick / every)
  // 休息の早送りやロードで時刻が飛んだ時は、続けて鳴らさない。
  if (turn === Math.floor(last / every) || last >= g.tick || g.tick - last > 8) return undefined
  const roll = (salt: number) => noise(turn, (g.seed % 991) + salt)
  if (hourOf(g) === 'hush' || chased) return { sound: stroke, pan: 0, index: turn }
  if (roll(11) > 0.62) return undefined
  const choice = objects[at]
  return {
    sound: choice[Math.floor(roll(13) * choice.length)]!,
    pan: roll(17) * 1.7 - 0.85,
    index: Math.floor(roll(19) * 8),
  }
}

// 残響の波形。左右で違う雑音を減衰させ、時間とともに高域を落とす。
export function echo(ctx: BaseAudioContext, seconds: number, dark: number) {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let held = 0
    for (let i = 0; i < data.length; i++) {
      const age = i / data.length
      const open = Math.max(0.02, (1 - age) * dark)
      held += (noise(i, 71 + channel) * 2 - 1 - held) * open
      data[i] = held * Math.exp(-6.9 * age)
    }
  }
  return buffer
}

// 環境音の鳴らし分け。必要になった音源だけを作り、止めずに音量を交差させる。
export function ambience(ctx: BaseAudioContext, output: AudioNode) {
  const levels = new Map<BedName, { gain: GainNode; target: number }>()
  const far = ctx.createConvolver()
  far.buffer = echo(ctx, 2.6, 0.35)
  const wet = ctx.createGain()
  wet.gain.value = 1.2
  far.connect(wet).connect(output)
  function open(bank: Bank, name: BedName) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    // 一本の録音を、半周ずらして左右から鳴らす。
    const sides = ctx.createChannelMerger(2)
    const buffer = bank.beds[name]
    for (const side of [0, 1]) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(sides, 0, side)
      source.start(0, (buffer.duration * side) / 2)
    }
    sides.connect(gain).connect(output)
    const level = { gain, target: 0 }
    levels.set(name, level)
    return level
  }
  return {
    // 追われ始めた時だけ速く入れ、離れた後はゆっくり引く。
    blend(bank: Bank, mix: Scene, at: number) {
      for (const name of layers) {
        const target = mix[name]
        const level = levels.get(name) ?? (target ? open(bank, name) : undefined)
        if (!level || Math.abs(level.target - target) < 0.004) continue
        const rising = target > level.target
        level.target = target
        const pace = name === 'pulse' && !rising ? 3 : (paces[name] ?? 0.2)
        level.gain.gain.setTargetAtTime(target, at, pace)
      }
    },
    strike(bank: Bank, event: NonNullable<ReturnType<typeof distantObject>>) {
      const [clip, gain, rate, low] = event.sound
      const takes = bank.clips[clip]
      const source = ctx.createBufferSource()
      source.buffer = takes[event.index % takes.length]!
      source.playbackRate.value = rate
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = low
      source.connect(filter)
      const sides = ctx.createChannelMerger(2)
      for (const side of [0, 1]) {
        const lane = ctx.createGain()
        lane.gain.value = gain * Math.sqrt((1 + (side ? event.pan : -event.pan)) / 2)
        filter.connect(lane).connect(sides, 0, side)
      }
      sides.connect(far)
      sides.connect(output)
      source.start(ctx.currentTime)
    },
  }
}
