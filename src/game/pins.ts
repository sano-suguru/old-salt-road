import { nearby, relocate } from '../world/space'
import type { Game, Prop } from './model'

// 開けた戸板は蝶番の内側で、描画と同じ厚さに収める。
export const openThickness = 0.135

// 移動する戸の左端（縦戸は北端）を蝶番として、閉じた時の板の局所座標を保存する。
export function onSurface(b: Prop, u: number, v: number) {
  const turn = b.kind === 'door' && b.open ? -Math.PI / 2 : 0
  if (!turn) return { x: b.x + u, y: b.y + v, floor: b.floor, turn }
  const vertical = b.w < b.h
  const l = vertical ? 0 : b.w / 2,
    t = vertical ? b.h / 2 : 0
  // 開けた戸板の厚さは0.135m。閉鎖時の正面と裏面を同じ側へ写す。
  return {
    x: b.x - l + (vertical ? v + t : (v * openThickness) / b.h),
    y: b.y - t - (vertical ? (u * openThickness) / b.w : u + l),
    floor: b.floor,
    turn,
  }
}

// 補強板を外しても窓の上枠は残る。上枠に刺さった軸は落とさない。
export const lintel = 2.1
export function shaftSurface(kind: Prop['kind']) {
  return ['wall', 'door', 'tree', 'apple', 'post', 'window'].includes(kind)
}

export function movePins(g: Game, b: Prop) {
  const opened = b.kind === 'window' && !b.barred
  if (!opened && b.kind !== 'door' && b.hp > 0) return
  if (!shaftSurface(b.kind)) return
  for (const bag of nearby(g, b, Math.max(b.w, b.h) * 1.5 + 0.5)) {
    const pin = bag.pin
    if (!pin || pin.face !== b.id || bag.angle === undefined) continue
    if (opened && b.hp > 0 && (bag.shaft ?? 0) >= lintel) continue
    if (!b.hp || opened) {
      delete bag.pin
      bag.shaft = 0.13
      continue
    }
    const at = onSurface(b, pin.u, pin.v)
    const heading = bag.angle + at.turn
    relocate(g, bag, {
      x: at.x - Math.cos(heading) * 0.09,
      y: at.y - Math.sin(heading) * 0.09,
      floor: at.floor,
    })
  }
}

// 回収位置は軸の手前9 cm。穂先だけを受け面に置く。破損で軸も床へ落とす。
export function pinned(g: Game, bag: Prop) {
  const pin = bag.pin
  if (!pin || bag.angle === undefined) return undefined
  const face = nearby(g, bag, 4).find((b) => b.hp && b.id === pin.face)
  if (!face) return undefined
  const at = onSurface(face, pin.u, pin.v)
  return { ...at, angle: bag.angle + at.turn, pitch: pin.pitch }
}
