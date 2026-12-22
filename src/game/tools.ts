import { label } from './catalog'
import { notify, type Game, type Stack } from './model'

export const blades = ['knife', 'sword', 'axe', 'poleaxe', 'greatsword', 'crudeKnife']

// 手に持って選んだ一本を優先。予備なら専用の小刀、消耗しない金槌、残り回数の多い順。
// 補修対象自体を工具に選ぶと、直したばかりの木の金槌を摩耗させてしまう。
export function toolFor(g: Game, kind: string, target?: string) {
  let best: Stack | undefined
  let priority = 0
  for (const s of g.player.items) {
    if (s.id === target || s.wear === 0) continue
    const knife = s.item === 'knife' || s.item === 'crudeKnife'
    const usable =
      s.item === kind ||
      (kind === 'blade' && blades.includes(s.item)) ||
      (kind === 'mallet' && s.item === 'crudeMallet') ||
      (kind === 'knife' && knife)
    if (!usable) continue
    if (s.slot === 'hand') return s
    const rank = s.wear < 0 ? 3 : kind === 'blade' && !knife ? 1 : 2
    if (!best || rank > priority || (rank === priority && s.wear > best.wear)) {
      best = s
      priority = rank
    }
  }
  return best
}

export function toolLabel(g: Game, tool: Stack) {
  const place =
    tool.slot === 'hand'
      ? '主手'
      : tool.slot === 'back'
        ? '背'
        : '袋' + (g.player.items.filter((s) => !s.slot).findIndex((s) => s.id === tool.id) + 1)
  const wear =
    tool.wear > 0 ? ' ' + tool.wear + '→' + (tool.wear === 1 ? '破損' : tool.wear - 1) : ''
  return label(tool.item) + '（' + place + wear + '）'
}

export function sameTool(g: Game, shown: Stack | undefined, current: Stack | undefined) {
  if (shown?.id === current?.id) return true
  notify(g, '道具が変わった。選び直そう')
  return false
}

// 支払うと持ち物の配列が置き換わる。材料を引く前に照合し、その後は同じIDにだけ反映する。
export function finishWithTool(
  g: Game,
  chosen: Stack | undefined,
  current: Stack | undefined,
  commit: () => boolean,
) {
  if (!sameTool(g, chosen, current) || !commit()) return false
  if (chosen && chosen.wear > 0) {
    const used = g.player.items.find((s) => s.id === chosen.id)!
    used.wear--
  }
  return true
}

export function toolNote(g: Game, chosen: Stack | undefined) {
  const tool = chosen && g.player.items.find((s) => s.id === chosen.id)
  return tool && tool.wear >= 0 && tool.wear <= 5
    ? '　' + label(tool.item) + (tool.wear ? '　残り' + tool.wear + '回' : '　破損')
    : ''
}
