import { beaten } from './camps.ts'
import { chance, cloud } from '../../art/grain.ts'
import { TAU } from '../../core/math.ts'
import { outside, roads, size, within, type Place } from '../chart.ts'
import { curved, toBlood, tract } from '../land.ts'
import { roadside, vacant } from '../lay/outside.ts'
import type { Region } from '../region.ts'
import type { Site } from '../site.ts'
import { soil } from '../soil.ts'
import { scatter } from './scatter.ts'

// 地域の外の野原。林、藪、岩場、草地を、地形とまとまりに沿って埋める。
const step = 11
// 地下に神の血が流れる所だけ、木と藪が赤い。遠くからも血の筋をたどれる。
const reddens = (x: number, y: number, k: number) => toBlood(x, y) < 9 + 9 * hash(k + 0.37)
const hash = (k: number) => chance(Math.floor(k * 1024), 3, 41)
type Stand = {
  tall: readonly string[]
  low: readonly string[]
  near: readonly string[]
}
const stands = {
  oak: {
    tall: ['oak', 'oakB', 'oakC', 'birch'],
    low: ['bush', 'bramble', 'sapling', 'logFallen'],
    near: ['fern', 'ferns', 'leafPile', 'mushroomRing', 'tallGrass'],
  },
  pine: {
    tall: ['pine', 'pineB', 'pine', 'pineDead', 'birchB'],
    low: ['rockBig', 'logHollow', 'stump', 'sapling', 'bush'],
    near: ['ferns', 'fern', 'mossMound', 'rockA', 'rootTangle'],
  },
  bare: {
    tall: ['oakDead', 'thornTree', 'pineDead'],
    low: ['bramble', 'thornTree', 'standingStone', 'stump'],
    near: ['thistle', 'nettle', 'tallGrassB', 'rockB'],
  },
  rock: {
    tall: ['pine', 'birch', 'thornTree'],
    low: ['rockBig', 'rockBigB', 'slab', 'scree', 'boneSpur'],
    near: ['rockA', 'rockC', 'fern', 'thistle', 'flowersPale'],
  },
  // 枯れ野。木は少なく、立ち枯れと石が目印になる。
  heath: {
    tall: ['thornTree', 'oakDead'],
    low: ['standingStone', 'bramble', 'thornTree', 'rockBigB'],
    near: ['tallGrassB', 'thistle', 'tallGrassB', 'rockC'],
  },
  // 湿った窪地。
  hollow: {
    tall: ['willow', 'birchB', 'willow'],
    low: ['reeds', 'logHollow', 'rootTangle', 'reeds'],
    near: ['reeds', 'fern', 'mossMound', 'ferns'],
  },
  meadow: {
    tall: ['oakB', 'appleTree', 'oakC'],
    low: ['bush', 'bramble', 'tallGrass'],
    near: ['tallGrass', 'tallGrassB', 'flowersPale', 'thistle', 'flowersWhite'],
  },
} satisfies Record<string, Stand>
// 地域の縁の空き地に使うまとまり。村は広場と畑まで決めてあるので、足さない。
const rims: Partial<Record<Place, Stand>> = {
  ferry: stands.meadow,
  field: stands.bare,
  hill: stands.bare,
  marsh: stands.hollow,
  mine: stands.bare,
  city: stands.meadow,
  fortress: stands.rock,
  forest: stands.pine,
  flower: stands.meadow,
}
// 舗装や骨の地面には植えない。土を調べるには地面の升を作るので、そういう所のある地域だけで確かめる。
const firm = new Set<Place | undefined>(['hill', 'mine', 'city', 'fortress'])
const paved = new Set<number>([soil.cobble, soil.tile, soil.flesh, soil.gore, soil.bone])
export const wild: Region = {
  id: 'road',
  name: '',
  reach: 0,
  ground: () => [],
  lay(s) {
    const { land } = s.survey
    scatter(s, inside)
    for (let j = 1; j < size.h / step - 1; j++)
      for (let i = 1; i < size.w / step - 1; i++) {
        const k = i * 7.31 + j * 131.7,
          x = (i + 0.15 + 0.7 * hash(k)) * step,
          y = (j + 0.15 + 0.7 * hash(k + 0.41)) * step
        const { h } = land.peek(x, y)
        if (h < 0.7) continue
        const thick = cloud(x * 0.021, y * 0.021, 11),
          kind = cloud(x * 0.009, y * 0.009, 23),
          steep = Math.abs(land.peek(x + 2, y).h - h) + Math.abs(land.peek(x, y + 2).h - h)
        const near = roadside(x, y)
        if (inside(x, y)) {
          rim(s, x, y, k)
          continue
        }
        const lie = tract(x, y)
        const stand: Stand =
          steep > 1.7 || lie.crag > 0.5
            ? stands.rock
            : lie.hollow > 0.5
              ? stands.hollow
              : lie.heath > 0.5
                ? stands.heath
                : x > 1130 && y < 560
                  ? stands.pine
                  : y > 560 && x < 620
                    ? stands.bare
                    : thick < 0.44
                      ? stands.meadow
                      : kind > 0.5
                        ? stands.oak
                        : stands.pine
        const wood = thick > 0.47 && lie.heath < 0.5,
          odds = hash(k + 0.77)
        // 道から遠い林は、木だけを置いて軽くする。
        const far = near > 45
        if (wood ? odds < 0.86 : odds < 0.16) tree(s, stand, x, y, k)
        const low = reddens(x, y, k) ? ['bushRed', ...stand.low] : stand.low
        if (odds > (far ? 0.86 : wood ? 0.3 : 0.45)) drop(s, low, x, y, k + 0.13, 4.2, 1.1)
        if (!far)
          for (let n = 0; n < (wood ? 3 : 2); n++)
            drop(s, stand.near, x, y, k + 0.29 + n * 0.17, 5.6, 0.7)
      }
    verges(s)
  },
}
// 道のどちらの側にも、見渡して何もない所を残さない。
function verges(s: Site) {
  for (const [i, r] of roads.entries()) {
    const path = curved(r.path)
    for (let n = 2; n < path.length - 2; n++) {
      const a = path[n]!,
        b = path[n + 1]!,
        way = Math.atan2(b.y - a.y, b.x - a.x),
        k = i * 17.3 + n * 2.37,
        side = r.wide / 2 + 3 + 3 * hash(k)
      for (const turn of [1, -1])
        rim(s, a.x - Math.sin(way) * side * turn, a.y + Math.cos(way) * side * turn, k + turn)
    }
  }
}
function inside(x: number, y: number) {
  return outside(x, y) < (cloud(x * 0.05, y * 0.05, 5) - 0.5) * 16
}
// 地域の設計が届いていない、広く空いた所だけを埋める。
function rim(s: Site, x: number, y: number, k: number) {
  const place = within(x, y),
    stand = place ? rims[place] : stands.meadow
  if (!stand || !vacant(s, x, y, 7, 1.4)) return
  if (firm.has(place) && paved.has(s.survey.land.soil(x, y))) return
  // 一つずつ散らすと、どこも同じに見える。木か岩を芯にして、下草を寄せる。
  if (hash(k + 0.77) < 0.55) tree(s, stand, x, y, k)
  for (let n = 0; n < 2; n++) drop(s, stand.low, x, y, k + 0.13 + n * 0.23, 2.8, 0.5)
  const thick = 3 + Math.floor(hash(k + 0.93) * 5)
  for (let n = 0; n < thick; n++) drop(s, stand.near, x, y, k + 0.29 + n * 0.17, 3.6, 0.15)
}
function tree(s: Site, stand: Stand, x: number, y: number, k: number) {
  // 道の手前で視界を塞がないよう、幹を離す。
  if (beaten(x, y) || !vacant(s, x, y, 1.6, 2.6)) return
  const name = reddens(x, y, k)
    ? 'maple'
    : stand.tall[Math.floor(hash(k + 0.61) * stand.tall.length)]!
  s.put(name, x, y, {
    z: s.survey.land.peek(x, y).h,
    turn: hash(k + 0.5) * TAU,
    size: 0.86 + 0.3 * hash(k + 0.9),
  })
}
function drop(
  s: Site,
  parts: readonly string[],
  x: number,
  y: number,
  k: number,
  far: number,
  gap: number,
) {
  const a = hash(k) * TAU,
    d = (0.35 + 0.65 * hash(k + 0.3)) * far,
    px = x + Math.cos(a) * d,
    py = y + Math.sin(a) * d
  if (beaten(px, py) || !vacant(s, px, py, gap, 0.7)) return
  s.put(parts[Math.floor(hash(k + 0.7) * parts.length)]!, px, py, {
    z: s.survey.land.peek(px, py).h,
    turn: hash(k + 0.2) * TAU,
  })
}
