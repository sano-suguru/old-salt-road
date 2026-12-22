import type { Game } from '../game/model'
import { directions, roadPost } from '../view/direction'
import { nearby } from '../world/space'
import { element } from './dom'

// 操作後に道標のそばを離れたり視点を変えたりしても、同じ刻字に方角を添える。
export function inscription(g: Game, angle: number) {
  if (!g.notice.includes('まで')) return false
  const notice = document.getElementById('notice')!
  // 道標が画面内で移動しても同じ向きなら、再検索とDOMの再構築をしない。
  if (
    notice.firstElementChild?.getAttribute('data-angle') === String(angle) &&
    notice.textContent === g.notice
  )
    return true
  const post = nearby(g, g.player, 20).find((b) => roadPost(b) && b.name === g.notice)
  if (!post) return false
  const sign = element('div', '', 'inscription')
  sign.dataset.angle = String(angle)
  directions(g.roads, post, angle).forEach(({ text, turn }, i) => {
    const row = element('span', text)
    if (turn !== undefined) {
      const arrow = element('i')
      arrow.style.transform = 'rotate(' + turn + 'rad)'
      row.prepend(arrow)
      if (i === 2) row.className = 'trail'
    }
    if (i) sign.append('　')
    sign.append(row)
  })
  notice.replaceChildren(sign)
  return true
}
