import type { Spot } from '../core/math.ts'
import { places } from './chart.ts'

// 花の丘からの眺め。南東の端から、通ってきた島を西へ振り返る。
export const meadow = {
  eye: { x: 1172.8, y: 846.6, z: 66 },
  turn: -2.33,
  focal: 236,
  horizon: 164,
  // 地面を描き始める距離。
  first: 34,
  moon: { x: 150, y: 96 },
} as const
// 眺めの絵を塗り分ける時刻。朝夕は、夜と昼の間に挟む。
export const hours = ['Night', 'Dawn', 'Day', 'Dusk'] as const
// 村の見張り台からの眺め。村の屋根が入る低さから、古戦場から城塞まで東をひと目に見る。どの時刻も同じ構図。
const village = {
  eye: { x: 436, y: 210, z: 32 },
  turn: 0.67,
  focal: 262,
  horizon: 142,
  // 都のアーチの後ろに懸かる月。昼は、ここに雲越しの日がある。r は半径（画素）。
  moon: { x: 224, y: 97, r: 33 },
  // 骨のアーチの、形の1が当たる長さ（m）。
  rib: { size: 58, aside: 0 },
  // 楔の高さ（画素）。
  stake: 32,
  // 神の血の光が都から走る速さ（m/秒）と、記録する時の1段あたりの距離、折れる間隔（m）。
  blood: { speed: 800, step: 4.8, stride: 3 },
  // 手前の村と、その先の野を分ける距離（m）。間に霧が流れる。
  cuts: [72, 330],
  // 鉱山の竪穴の口。楔は地下にあり、ここから光だけが漏れる。
  adit: { x: 1022, y: 495.2 },
  // 名札や楔が重なって読めない所だけ、わずかに寄せる画素。
  nudge: { city: -4, fortress: 0 },
  // 手前の手すりと主人公。k は1 mの画素数、rail は手すりの行、hero は主人公の列、gaze は首の向き。
  front: { k: 112, tilt: 0.2, rail: 298, hero: 418, gaze: -0.5 },
  // 奥から順に、霧の中心の行、上下の幅、横のちぎれ方、濃さ、時刻ごとの色、1秒に流れる画素。
  fogs: [
    {
      row: 143,
      up: 18,
      down: 16,
      thin: 15,
      lump: 1.5,
      thick: 0.9,
      inks: [
        [112, 117, 131],
        [176, 156, 160],
        [206, 200, 184],
        [168, 134, 118],
      ],
      drift: 1.1,
    },
    {
      row: 165,
      up: 20,
      down: 22,
      thin: 13,
      lump: 1.9,
      thick: 0.85,
      inks: [
        [88, 93, 110],
        [138, 130, 142],
        [176, 179, 172],
        [126, 110, 110],
      ],
      drift: 1.9,
    },
    {
      row: 205,
      up: 26,
      down: 32,
      thin: 17,
      lump: 1.6,
      thick: 0.7,
      inks: [
        [60, 65, 82],
        [100, 100, 114],
        [150, 155, 144],
        [92, 86, 92],
      ],
      drift: 3.1,
    },
  ],
} as const
// 古戦場の丘。頂に立つ楔と主人公を後ろから見て、その先に北の低い土地と都を見渡す。
const field = {
  eye: { x: 579.6, y: 828.3, z: 23.6 },
  turn: -1,
  focal: 440,
  horizon: 128,
  moon: { x: 214, y: 84, r: 36 },
  // aside は、城塞の楔に重ならないように絵の中でずらす画素。
  rib: { size: 40, aside: -18 },
  stake: 30,
  blood: { speed: 800, step: 4.8, stride: 0.8 },
  cuts: [52, 330],
  adit: village.adit,
  nudge: { city: -14, fortress: 11 },
  // 主人公の立つ所。足元の楔と、立てた旗の間。
  hero: { x: 587.5, y: 809.3 },
  fogs: village.fogs.map((f) => ({ ...f, row: f.row - 14 })),
} as const
// 高い所からの眺め。
export const outlooks = { village, field } as const
export type OutlookId = 'flower' | keyof typeof outlooks
export const outlookOf = (post: string): OutlookId => {
  const id = post.split('/')[1] ?? ''
  return id === 'field' || id === 'flower' ? id : 'village'
}
// 神の血の光を記録する時の、1段あたりの都からの距離（m）。
export const spread = 3.9
export const pictureSize = { w: 640, h: 360 }
export const targets = {
  field: 'hill',
  marsh: 'marsh',
  fortress: 'fortress',
  mine: 'mine',
  city: 'city',
} as const
type Aim = { eye: Spot; turn: number; focal: number }
// 目から見た前への距離と、絵の中の列。
export function across({ eye, turn, focal }: Aim, p: Spot) {
  const dx = p.x - eye.x,
    dy = p.y - eye.y,
    d = dx * Math.cos(turn) + dy * Math.sin(turn)
  return {
    d,
    x: pictureSize.w / 2 + ((dy * Math.cos(turn) - dx * Math.sin(turn)) / d) * focal,
  }
}
// 花の丘の絵で、楔と都が立つ位置。高さは起伏が見えるように強める。
export const meadowMarks = (height: (x: number, y: number) => number) =>
  (['field', 'marsh', 'mine', 'fortress', 'city'] as const).map((id) => {
    const p = places[targets[id]],
      { d, x } = across(meadow, p),
      k = meadow.focal / d
    return {
      id,
      x: Math.round(x),
      y: Math.round(meadow.horizon + (meadow.eye.z - height(p.x, p.y) * 1.5) * k),
      k,
    }
  })
