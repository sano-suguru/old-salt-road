import { itemOf } from '../../sim/data/items.ts'
import type { Game } from '../../sim/game.ts'
import type { Stack } from '../../sim/state.ts'
import { open, storeOf } from '../../sim/stores.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import { burden, stackWords } from '../words.ts'
import type { Send } from './bag.ts'

// 箱、棚、遺体、荷台。左右の一覧の間で品物を移す。
export function storeName(g: Game, id: string) {
  if (id.startsWith('body/')) return '遺体'
  if (id.startsWith('v/')) return id.includes('boat') || g.state.hero.boat ? '舟の荷' : '荷台'
  if (id.startsWith('built/')) return '箱'
  return storeOf(g, id)?.name ?? '箱'
}
export function storePanel(g: Game, id: string, send: Send, redraw: () => void, close: () => void) {
  const h = g.state.hero,
    list = open(g, id) ?? []
  const side = (title: string, items: readonly Stack[], act: 'take' | 'put') => {
    const box = el('div', 'list scroll')
    items.forEach((s, index) => {
      const d = itemOf(s.id)
      const b = button(
        el(
          'span',
          'row',
          icon(s.id),
          el(
            'span',
            '',
            d.name,
            s.n > 1 && el('b', 'n', ` ×${s.n}`),
            el('small', '', stackWords(s, g.state.time).join('・')),
          ),
        ),
        () => {
          send({ do: act, store: id, index, n: s.n })
          redraw()
        },
      )
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        send({ do: act, store: id, index, n: 1 })
        redraw()
      })
      box.append(b)
    })
    if (!items.length) box.append(el('p', 'dim', '空'))
    return el('section', '', el('h3', '', title), box)
  }
  const all = button(
    '全部取る',
    () => {
      for (let i = list.length - 1; i >= 0; i--)
        send({ do: 'take', store: id, index: i, n: list[i]!.n })
      redraw()
      close()
    },
    '',
    list.length ? false : '空',
  )
  return el(
    'div',
    'panel wide store',
    el(
      'header',
      '',
      el('h2', '', storeName(g, id)),
      el('span', 'grow'),
      all,
      button('閉じる', close, 'plain'),
    ),
    el('div', 'cols even', side('中身', list, 'take'), side(`持ち物　${burden(h)}`, h.bag, 'put')),
    el('p', 'tip', 'クリックで移す。右クリックで1つずつ移す'),
  )
}
