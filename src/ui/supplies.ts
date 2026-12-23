import type { Game, Stack } from '../game/model'
import { description } from '../game/catalog'
import { usable } from '../game/inventory'

// 登録は品目で、薬と食べ物は複数の束から使える。棚の中や期限切れを数えない。
export function supplyNote(g: Game, s?: Stack) {
  if (!s) return '未携行'
  if (s.water !== undefined) return !s.water ? '空' : s.dirty ? '汚水' : s.water + '口'
  if (s.wear >= 0) return s.wear ? '残' + s.wear : '破損'
  const food = description(s.item).food
  if (!food && s.item !== 'bandage' && s.item !== 'clean') return ''
  let count = 0
  for (const entry of g.player.items) {
    if (entry.item !== s.item) continue
    const index = usable(entry, g.time)
    if (index >= 0) count += entry.count - index
  }
  return count ? count + (food ? '食' : '枚') : '傷み'
}
