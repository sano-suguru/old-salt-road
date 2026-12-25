import { items } from '../sim/data/items.ts'
import { el } from './dom.ts'

// 品物の絵。tools/icons.ts が同じ並びで一枚にまとめる。
export const iconSide = 40
export const iconsWide = 12
const order = new Map(Object.keys(items).map((id, i) => [id, i]))
export function icon(id: string, cls = '') {
  const n = order.get(id) ?? 0,
    e = el('i', `icon ${cls}`)
  e.style.setProperty('--ix', String(n % iconsWide))
  e.style.setProperty('--iy', String(Math.floor(n / iconsWide)))
  return e
}
export const iconRows = Math.ceil(order.size / iconsWide)
