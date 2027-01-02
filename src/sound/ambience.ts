import { clamp, smooth } from '../core/math.ts'
import type { Hearing } from './cue.ts'
import { use, type Layer } from './layer.ts'
import { pieceOf, type Piece } from './pieces.ts'
import { bedNames, type BedName } from './samples.ts'
import { tableOf } from './table.ts'

export type Scene = Record<BedName, number>
// 島の外の画面で聞く物。
export type ScreenName = 'title' | 'endStop' | 'endWake' | 'endGuard'
export const screenAir = (region: ScreenName): Hearing => ({
  x: 0,
  y: 0,
  z: 0,
  right: 0,
  region,
  indoors: false,
  under: false,
  day: 0,
  weather: 'cloud',
  wind: 0.35,
  gust: 0.3,
  chased: 0,
  vein: 0,
  health: 1,
  near: 0.4,
  stakes: 0,
  around: { water: 0.3, fire: 0, trees: 0.2, blood: 0, crowd: 0 },
  paused: false,
})
const title = (region: string) => region === 'title' || region.startsWith('end')

// 約七十秒ごとに、風も曲もほとんど止まる時間を挟む。0で無音、1で通常。
const round = 97
function presence(t: number) {
  const turn = (t % round) / round
  return smooth(0.02, 0.14, turn) * (1 - smooth(0.6, 0.76, turn))
}

// 場所、時刻、天気、追跡の有無から、重ねる環境音の大きさを決める。
export function scene(h: Hearing, t: number): Scene {
  const mix: Scene = tableOf(bedNames, () => 0)
  if (h.paused) return mix
  const night = 1 - smooth(0.12, 0.5, h.day)
  const { around } = h
  if (title(h.region)) {
    mix.windOpen = h.region === 'endStop' ? 0.3 : 0.16
    mix.fire = h.region === 'title' ? 0.12 : 0
    mix.crowd = h.region === 'endWake' ? 0.5 : 0
    mix.blood = h.region === 'endGuard' ? 0.35 : 0
    return mix
  }
  const heart = h.region === 'heart'
  const still = Math.max(0.3 + 0.7 * presence(t + 30), h.gust)
  const blow = (0.25 + 0.95 * h.wind) * (0.75 + 0.75 * h.gust) * still
  const outside = !h.indoors && !h.under
  if (h.under || heart) {
    mix.cave = heart ? 0.45 : 0.34
    if (h.region === 'mine') mix.windTown = 0.05
    if (heart) mix.blood = 0.55
  } else if (h.indoors) {
    mix.room = 0.2 + 0.1 * night
    mix.windTown = (h.region === 'fortress' ? 0.16 : 0.07) * blow
    mix.windOpen = 0.05 * blow
  } else {
    const street = h.region === 'city'
    const high = h.region === 'fortress'
    const soft = h.region === 'flower'
    mix.windOpen = (street ? 0.14 : high ? 0.42 : soft ? 0.16 : 0.32) * blow
    mix.windTown = (street ? 0.22 : high ? 0.24 : 0.02) * blow
    mix.windWood = (0.04 + 0.42 * around.trees) * blow
  }
  if (h.region === 'marsh' && outside) mix.marsh = 0.1
  const covered = h.indoors ? 0.35 : 1
  mix.marsh += 0.34 * around.water * covered
  // 舟着き場の波は水際で寄せては引く。風が弱い間も岸の音が残る。
  if (outside && h.region === 'ferry') {
    const swell = (0.5 + 0.5 * Math.sin(t * 1.36 + 0.55 * Math.sin(t * 0.74))) ** 2
    mix.marsh += around.water * (0.08 + 0.26 * swell)
  }
  mix.fire = 0.5 * around.fire
  mix.blood += 0.45 * around.blood
  // 見えている群れの声を低く重ねる。
  mix.crowd = 0.55 * around.crowd * covered
  const wet = h.weather === 'rain' ? 1 : h.weather === 'storm' ? 1.45 : 0
  if (wet && !h.under && !heart) {
    if (h.indoors) mix.roof = 0.26 * wet
    else mix.rain = 0.4 * wet
  }
  if (h.weather === 'storm' && outside) mix.windOpen += 0.2
  // 霧の中では、遠い音から消えて近い水気だけが残る。
  if (h.weather === 'fog' && outside) {
    mix.windOpen *= 0.45
    mix.windWood *= 0.55
    mix.windTown *= 0.6
  }
  // 夕暮れから低い軋みが入り、真夜中に最も濃くなる。花の丘だけは静かなままにする。
  const calm = h.region === 'flower' ? 0.15 : 1
  mix.dread = (0.05 + 0.2 * night) * presence(t) * calm * (h.under ? 1.4 : 1)
  mix.strain = (0.02 + 0.11 * night) * presence(t + 21) * calm
  if (h.chased > 0.05) mix.pulse = 0.34 * clamp(h.chased)
  return mix
}

type Tones = { name: Piece; gain: number }[]
// 地域の曲と、追跡と楔の場面の曲。
export function tones(h: Hearing, t: number, stake: number): Tones {
  if (title(h.region)) return [{ name: pieceOf(h.region), gain: h.paused ? 0.25 : 0.85 }]
  const night = 1 - smooth(0.12, 0.5, h.day)
  const chased = clamp(h.chased)
  const heart = h.region === 'heart' ? 0.45 : 0
  // 止めている間も名前は返し、読み込んだ曲を手放さない。
  const live = h.paused ? 0 : 1
  const place =
    live *
    Math.max(heart, presence(t) * (0.3 + 0.3 * night)) *
    (1 - 0.8 * chased) *
    (1 - 0.9 * stake)
  return [
    { name: pieceOf(h.region), gain: place },
    // 村の節は聞き飽きないよう、夜の三度に一度だけ鳴らす。
    ...(h.region === 'village'
      ? [{ name: 'tune' as const, gain: Math.floor(t / round) % 3 ? 0 : place * night }]
      : []),
    { name: 'chase', gain: live * 0.6 * smooth(0.1, 0.9, chased) * (1 - 0.6 * stake) },
    { name: 'stake', gain: live * 0.95 * stake },
  ]
}

type Far = readonly Layer[]
const far = (...layers: Layer[]): Far => layers
// 遠くの物音。敵の声に使う録音は避け、低くこもらせて、近くの危険と聞き分けられるようにする。
// 高さのはっきりした音を長く伸ばすと、近くの人が唸ったように聞こえる。木は短く、元の速さに近く鳴らす。
export const objects: Record<string, readonly Far[]> = {
  ferry: [
    far(
      use('knock', 0.26, { rate: 0.6, low: 700 }),
      use('knock', 0.16, { at: 0.9, rate: 0.66, low: 700 }),
    ),
    far(use('boardCreak', 0.26, { rate: 0.9, low: 1300 })),
    far(use('oar', 0.2, { rate: 0.7, low: 1100 })),
    far(use('chain', 0.16, { rate: 0.6, low: 1400 })),
    far(use('splash', 0.2, { rate: 0.6, low: 900, attack: 0.08 })),
  ],
  village: [
    far(use('wheelSqueak', 0.14, { rate: 0.55, low: 1500 })),
    far(use('boardCreak', 0.28, { rate: 0.9, low: 1200 })),
    far(use('doorShut', 0.22, { rate: 0.7, low: 700 })),
    far(use('handbell', 0.08, { rate: 0.7, low: 1800 })),
  ],
  field: [
    far(use('hide', 0.4, { rate: 0.55, low: 900 })),
    far(
      use('hide', 0.4, { rate: 0.6, low: 900 }),
      use('timber', 0.2, { at: 0.5, rate: 0.6, low: 600 }),
    ),
    far(use('clank', 0.22, { rate: 0.6, low: 800 })),
    far(use('hornLow', 0.13, { rate: 0.8, low: 420 })),
  ],
  marsh: [
    far(use('plunge', 0.26, { rate: 0.6, low: 800 })),
    far(use('drop', 0.24, { rate: 0.55, low: 1500 })),
    far(use('sunkIron', 0.3, { rate: 0.8, low: 700 })),
    far(use('toll', 0.12, { rate: 0.42, low: 380 })),
    far(use('boil', 0.24, { rate: 0.8, low: 900 })),
  ],
  mine: [
    far(use('drop', 0.3, { rate: 0.7, low: 2200 })),
    far(use('rubble', 0.24, { rate: 0.7, low: 1100 })),
    far(
      use('pick', 0.14, { rate: 0.7, low: 1200 }),
      use('pick', 0.12, { at: 1.1, rate: 0.72, low: 1200 }),
    ),
    far(use('slide', 0.26, { rate: 0.6, low: 600 })),
    far(use('chain', 0.14, { rate: 0.5, low: 1000 })),
  ],
  city: [
    far(use('bigCreak', 0.24, { rate: 0.9, low: 1100 })),
    far(use('doorShut', 0.26, { rate: 0.65, low: 700 })),
    far(use('clank', 0.2, { rate: 0.7, low: 900 })),
    far(use('rubble', 0.2, { rate: 0.8, low: 900 })),
    far(use('toll', 0.1, { rate: 0.5, low: 500 })),
  ],
  forest: [
    far(use('bigCreak', 0.26, { rate: 0.6, low: 800 })),
    far(use('timber', 0.24, { rate: 0.7, low: 700 })),
    far(use('crack', 0.2, { rate: 0.7, low: 1600 })),
    far(use('leather', 0.26, { rate: 0.45, low: 900 })),
  ],
  fortress: [
    far(use('chainDrag', 0.2, { rate: 0.6, low: 900 })),
    far(
      use('gear', 0.16, { rate: 0.7, low: 1500 }),
      use('gear', 0.14, { at: 0.8, rate: 0.7, low: 1500 }),
    ),
    far(use('hide', 0.36, { rate: 0.5, low: 1000 })),
    far(use('rock', 0.22, { rate: 0.6, low: 700 })),
  ],
  // 花の丘では、岩の奥で何かが動く音だけがする。
  flower: [
    far(use('grind', 0.2, { rate: 0.42, low: 320 })),
    far(use('knuckle', 0.2, { rate: 0.7, low: 260 })),
  ],
  heart: [
    far(use('churn', 0.34, { rate: 0.6, low: 900 })),
    far(use('bone', 0.3, { rate: 0.4, low: 1100 })),
    far(use('deep', 0.2, { rate: 0.6, low: 420 })),
  ],
  road: [
    far(use('bigCreak', 0.22, { rate: 0.9, low: 900 })),
    far(use('timber', 0.24, { rate: 0.7, low: 600 })),
    far(use('rubble', 0.2, { rate: 0.7, low: 800 })),
  ],
  title: [
    far(use('toll', 0.12, { rate: 0.42, low: 420 })),
    far(use('boulders', 0.2, { rate: 0.6, low: 420 })),
    far(use('earth', 0.26, { rate: 0.8, low: 300 })),
  ],
  indoors: [
    far(use('boardCreak', 0.24, { rate: 0.75, low: 1200 })),
    far(use('timber', 0.18, { rate: 0.8, low: 900 })),
    far(use('knock', 0.18, { rate: 0.7, low: 700 })),
    far(use('stepStraw', 0.12, { rate: 0.7, low: 2200 })),
  ],
  under: [
    far(use('drop', 0.3, { rate: 0.7, low: 2200 })),
    far(use('drop', 0.24, { rate: 0.5, low: 1500 })),
    far(use('rubble', 0.22, { rate: 0.75, low: 1000 })),
    far(use('timber', 0.22, { rate: 0.55, low: 480 })),
  ],
}
export function distant(h: Hearing): readonly Far[] {
  if (title(h.region)) return h.region === 'title' ? objects.title! : []
  const own = objects[h.region] ?? objects.road!
  if (h.region === 'heart' || h.region === 'mine') return own
  return h.under ? objects.under! : h.indoors ? objects.indoors! : own
}
