import type { Game } from '../sim/game.ts'
import { storeOf } from '../sim/stores.ts'
import { vehicle } from '../sim/works.ts'
import { el } from './dom.ts'

// 置き場の画面に出す、実際に置いてある物。tools/icons.ts が同じ並びで一枚にまとめる。
export const propWide = 112
export const propTall = 80
export const propsWide = 8
export const props = [
  'crate',
  'crateOpen',
  'chest',
  'coffer',
  'barrel',
  'shelf',
  'herbShelf',
  'cupboard',
  'cupboardOpen',
  'wardrobe',
  'desk',
  'table',
  'tableRound',
  'tableLong',
  'moneyTable',
  'workbench',
  'butcherBlock',
  'weaponRack',
  'basket',
  'sack',
  'sacks',
  'bundle',
  'travelPack',
  'bedroll',
  'cargo',
  'cloak',
  'cot',
  'luteCase',
  'cage',
  'bucket',
  'bookPile',
  'woodpile',
  'chopBlock',
  'stump',
  'trough',
  'beehive',
  'handcart',
  'cart',
  'cartOverturned',
  'wagonWreck',
  'sledge',
  'sledgeTipped',
  'boat',
  'boatWreck',
  'stallVillage',
  'stallA',
  'stallB',
  'fieldKitchen',
  'kiln',
  'eelTrap',
  'turnipPatch',
  'appleTree',
  'flowersWhite',
  'spade',
  'stoneGrip',
  'altar',
  'offering',
  'candles',
  'graveOpen',
  'coffin',
  'coffinOpen',
  'bier',
  'corpseCloth',
  'corpseHeap',
  'bones',
  'listener',
  'elseCamp',
] as const
type Prop = (typeof props)[number]
const isProp = (v: string): v is Prop => props.some((p) => p === v)
// 名前と位置だけで置いた置き場では、いちばん近くに見えている物を選ぶ。
export function propOf(g: Game, id: string): Prop {
  if (id.startsWith('body/')) return 'bundle'
  if (id.startsWith('v/')) return vehicle(g, id.slice(2))?.kind === 'boat' ? 'boat' : 'handcart'
  const s = storeOf(g, id)
  if (!s) return 'chest'
  if (s.item && isProp(s.item.part)) return s.item.part
  let best: Prop = 'bundle',
    near = 2.4
  for (const o of g.site.items) {
    if (o.layer !== s.layer || !isProp(o.part) || !g.site.shown(o)) continue
    const far = Math.hypot(o.x - s.x, o.y - s.y)
    if (far < near) {
      near = far
      best = o.part
    }
  }
  return best
}
export function prop(name: Prop) {
  const n = props.indexOf(name),
    e = el('i', `prop ${name}`)
  e.style.setProperty('--ix', String(n % propsWide))
  e.style.setProperty('--iy', String(Math.floor(n / propsWide)))
  return e
}
