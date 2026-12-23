import type { House, Land, Pos } from '../game/model'
import { inside, nearby } from './space'
import { crossings } from './terrain'

// 敷石の寸法を足跡の材質判定と共用する。搬入口の轍は石一枚ずつ曲がる。
export function paving(h: House) {
  const isChapel = h.name === '教会'
  return [
    h.x,
    h.y,
    isChapel ? 0.002 : 0.005,
    h.w + (isChapel ? 1.82 : 1.64),
    h.h + (isChapel ? 1.85 : 1.61),
  ] as const
}
export function porch(h: House) {
  return [h.x, h.y + h.h / 2 + 1.22, 0.026, 3.45, 2.5] as const
}
export function slab(h: House, i: number) {
  return [
    h.x + Math.min(1, Math.max(0, (i - 12) / 8)),
    h.y - h.h / 2 - i * 0.25,
    0.015,
    2.12,
    0.31,
  ] as const
}
export function paved(h: House, x: number, y: number) {
  if (h.name !== '教会' && h.name !== '施療棟') return false
  const on = (tile: readonly [number, number, number, number, number]) =>
    Math.abs(x - tile[0]) <= tile[3] / 2 && Math.abs(y - tile[1]) <= tile[4] / 2
  if (on(paving(h))) return true
  if (h.name === '教会') return on(porch(h))
  if (h.h < 10) return false
  const n = (h.y - h.h / 2 - y) * 4
  for (let i = Math.max(0, Math.floor(n)); i <= Math.min(Math.ceil(n), 29); i++)
    if (on(slab(h, i))) return true
  return false
}

export const grateOffset = 1.24
export const grateLength = 11.15

function onGrate(h: House, x: number, y: number) {
  return (
    h.id === 'A-h0' &&
    h.name === '製材所' &&
    x >= h.x - grateLength &&
    x <= h.x - h.w / 2 &&
    Math.abs(Math.abs(y - h.y) - grateOffset) < 0.48
  )
}

// 07B・20C。足音、敷石の描画、斜面へ射た矢の回収で同じ足場を使う。
export function floorMaterial(g: Land, p: Pos) {
  if (p.floor < 0) return 'stone'
  for (const b of crossings) {
    if (Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2)
      return (g.generatorVersion ?? 0) >= 4 && b.name === '林の小橋' ? 'wood' : 'stone'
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
    // 回廊は軒が落ちても石敷きが残る。床の張り出しを表示と揃える。
    if (
      b.name === '回廊の屋根' &&
      Math.abs(p.x - b.x) <= (b.w + 0.12) / 2 &&
      Math.abs(p.y - b.y) <= (b.h + 0.14) / 2
    )
      return 'stone'
    if (
      b.hp &&
      b.kind === 'floor' &&
      Math.abs(p.x - b.x) <= b.w / 2 &&
      Math.abs(p.y - b.y) <= b.h / 2
    )
      return 'wood'
  }
  return 'earth'
}
