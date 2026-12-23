import type { Game, Land, House, Pos, Prop } from '../game/model'
import { roofHeight, elevation } from '../game/roofline'
import { nearby } from './space'
import { floorMaterial } from './surface'
import { water } from './terrain'

// 20B、P05。屋根を表示から外しても、雨を受け止める高さは変わらない。
// 建物の判定は軒を含む。増築部は空中の当たり判定と同じ部材寸法・高さを使う。
export function rainHeight(x: number, y: number, homes: readonly House[], parts: readonly Prop[]) {
  let highest = 0
  for (const h of homes) {
    if (h.floor || Math.abs(x - h.x) > h.w / 2 + 1 || Math.abs(y - h.y) > h.h / 2 + 1) continue
    highest = Math.max(highest, roofHeight(h, x, y))
  }
  for (const b of parts) {
    if (
      b.kind === 'roof' &&
      b.hp > 0 &&
      !b.floor &&
      Math.abs(x - b.x) <= b.w / 2 &&
      Math.abs(y - b.y) <= b.h / 2
    )
      highest = Math.max(highest, elevation(b))
  }
  return highest
}

export function covered(g: Land, p: Pos, close?: readonly Prop[]) {
  return p.floor < 0 || rainHeight(p.x, p.y, g.houses, close ?? nearby(g, p, 0)) > 0
}

function dampSoil(g: Land, at: Pos) {
  return at.floor === 0 && !water(at.x, at.y, g.template, g.generatorVersion) && !covered(g, at)
}
// 木道・石敷き・水面を足音と土埃の両方で除く。
export function muddy(g: Land, x: number, y: number) {
  const at = { x, y, floor: 0 }
  return dampSoil(g, at) && floorMaterial(g, at) === 'earth'
}
export function surfaceAt(g: Game, at: Pos) {
  const ground = floorMaterial(g, at)
  return ground === 'earth' && g.weather === '雨' && dampSoil(g, at) ? 'mud' : ground
}

export const dripTicks = 90
export function outlet(b: Prop) {
  return {
    x: b.x + (b.open ? 3 : 0),
    y: b.y,
    floor: b.floor,
    z: b.name === '教会の雨樋' ? 2.97 : 2.21,
  }
}
