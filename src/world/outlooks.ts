import { places } from './chart.ts'

// 高い所からの眺め。場所ごとに、楔が重ならず一枚に収まる向きと画角を選ぶ。
export type View = {
  eye: { x: number; y: number; z: number }
  turn: number
  focal: number
  horizon: number
  // 地面を描き始める距離。
  first: number
  // 空の明るい所。向きに合わせて場所を変える。
  moon: { x: number; y: number }
}
export const outlooks = {
  // 古戦場の丘。すぐ脇に楔が立ち、北東の低い土地を見渡す。
  field: {
    eye: { x: 576.4, y: 813.6, z: 50 },
    turn: -0.79,
    focal: 440,
    horizon: 128,
    first: 26,
    moon: { x: 560, y: 60 },
  },
  // 花の丘。南東の端から、通ってきた島を西へ振り返る。
  flower: {
    eye: { x: 1172.8, y: 846.6, z: 66 },
    turn: -2.33,
    focal: 236,
    horizon: 164,
    first: 34,
    moon: { x: 150, y: 96 },
  },
} as const satisfies Record<string, View>
// 村の見張り台の絵を塗り分ける時刻。朝夕は、夜と昼の間に挟む。
export const hours = ['Night', 'Dawn', 'Day', 'Dusk'] as const
// 村の見張り台からの眺め。村の屋根が入る低さから、古戦場から城塞まで東をひと目に見る。どの時刻も同じ構図。
export const tower = {
  eye: { x: 436, y: 210, z: 32 },
  turn: 0.67,
  focal: 262,
  horizon: 142,
  // 都のアーチの後ろに懸かる月。昼は、ここに雲越しの日がある。r は半径（画素）。
  moon: { x: 224, y: 97, r: 33 },
  // 骨のアーチの、形の1が当たる長さ（m）。
  rib: { size: 58 },
  // 楔の高さ（画素）。
  stake: 32,
  // 神の血の光が都から走る速さ（m/秒）と、記録する時の1段あたりの距離（m）。
  blood: { speed: 800, step: 4.8 },
  // 手前の村と、その先の野を分ける距離（m）。間に霧が流れる。
  cuts: [72, 330],
  // 鉱山の竪穴の口。楔は地下にあり、ここから光だけが漏れる。
  adit: { x: 1022, y: 495.2 },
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
export type OutlookId = 'village' | keyof typeof outlooks
export const outlookOf = (post: string): OutlookId => {
  const id = post.split('/')[1] ?? ''
  return id === 'field' || id === 'flower' ? id : 'village'
}
// 神の血の光を記録する時の、1段あたりの都からの距離（m）。
export const spread = 3.9
export const pictureSize = { w: 640, h: 360 }
const targets = {
  field: 'hill',
  marsh: 'marsh',
  mine: 'mine',
  fortress: 'fortress',
  city: 'city',
} as const
// 楔と都が絵の中で立つ位置。高さは起伏が見えるように強める。足元の楔は、別に大きく描く。
export function marksOf(v: View, height: (x: number, y: number) => number) {
  const c = Math.cos(v.turn),
    s = Math.sin(v.turn)
  return (['field', 'marsh', 'mine', 'fortress', 'city'] as const).map((id) => {
    const p = places[targets[id]],
      dx = p.x - v.eye.x,
      dy = p.y - v.eye.y,
      d = dx * c + dy * s,
      near = Math.hypot(dx, dy) < 60
    return {
      id,
      x: Math.round(pictureSize.w / 2 + ((-dx * s + dy * c) / d) * v.focal),
      y: near
        ? pictureSize.h
        : Math.round(v.horizon + ((v.eye.z - height(p.x, p.y) * 1.5) / d) * v.focal),
      k: v.focal / d,
      near,
    }
  })
}
