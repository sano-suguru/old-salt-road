import type { Game, Stack } from '../game/model'
import { description } from '../game/catalog'
import { usable } from '../game/inventory'
import { condition, draught } from '../game/wording'

// 登録は品目で、薬と食べ物は複数の束から使える。棚の中や期限切れを数えない。
export function supplyNote(g: Game, s?: Stack) {
  if (!s) return 'なし'
  if (s.water !== undefined) return draught(s.water, s.dirty)
  if (s.wear >= 0) return condition(s)
  if (!description(s.item).food && s.item !== 'bandage' && s.item !== 'clean') return ''
  let count = 0
  for (const entry of g.player.items) {
    if (entry.item !== s.item) continue
    const index = usable(entry, g.time)
    if (index >= 0) count += entry.count - index
  }
  return count ? '×' + count : '傷んでいる'
}
