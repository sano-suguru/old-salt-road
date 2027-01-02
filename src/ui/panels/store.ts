import { itemOf } from '../../sim/data/items.ts'
import type { Game } from '../../sim/game.ts'
import type { Stack } from '../../sim/state.ts'
import { open, storeOf } from '../../sim/stores.ts'
import { vehicle } from '../../sim/works.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import { burden, stackWords } from '../words.ts'
import type { Send } from './bag.ts'

function storeName(g: Game, id: string) {
  if (id.startsWith('body/')) return '遺体'
  if (id.startsWith('v/')) return vehicle(g, id.slice(2))?.kind === 'boat' ? '舟の荷' : '荷台'
  return storeOf(g, id)?.name ?? '箱'
}
// 島に初めからある置き場には、舟や倒れた人も含まれる。
function scene(name: string) {
  if (/遺体|棺|(?:兵|坑夫|男|薬売り|隊長)$/.test(name)) return 'fallen'
  if (name.includes('舟')) return 'boat'
  if (/荷台|車/.test(name)) return 'cart'
  return 'cellar'
}
export function storePanel(g: Game, id: string, send: Send, redraw: () => void, close: () => void) {
  const h = g.state.hero,
    list = open(g, id) ?? [],
    name = storeName(g, id)
  const side = (items: readonly Stack[], act: 'take' | 'put') => {
    const box = el('div', 'list scroll')
    items.forEach((s, index) => {
      const move = (n: number) => {
        const screen = box.closest('.screen')
        send({ do: act, store: id, index, n })
        redraw()
        // 左側の行数が変わっても、次の決定で逆に移してしまわないようにする。
        const rows = screen?.querySelectorAll<HTMLButtonElement>(`.${act} button`)
        const next =
          rows?.[Math.min(index, rows.length - 1)] ??
          screen?.querySelector<HTMLButtonElement>('.plain')
        next?.focus({ preventScroll: true })
        next?.scrollIntoView({ block: 'nearest' })
      }
      const b = button(
        el(
          'span',
          'row',
          icon(s.id),
          el(
            'span',
            '',
            itemOf(s.id).name,
            s.n > 1 && el('b', 'n', ` ×${s.n}`),
            el('small', '', stackWords(s, g.state.time).join('・')),
          ),
          el('em', '', act === 'take' ? '取る' : '入れる'),
        ),
        () => move(s.n),
      )
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        move(1)
      })
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !e.shiftKey) return
        e.preventDefault()
        if (!e.repeat) move(1)
      })
      box.append(b)
    })
    if (!items.length) box.append(el('p', 'dim', '空'))
    return el(
      'section',
      act,
      el('h3', '', act === 'take' ? '中身' : '持ち物', act === 'put' && el('small', '', burden(h))),
      box,
    )
  }
  const all = button(
    '全部取る',
    () => {
      for (let i = list.length - 1; i >= 0; i--)
        send({ do: 'take', store: id, index: i, n: list[i]!.n })
      close()
    },
    'main',
    list.length ? false : '空',
  )
  return el(
    'div',
    `panel wide store ${scene(name)}`,
    el('header', '', el('h2', '', name)),
    el('div', 'cols even', side(list, 'take'), side(h.bag, 'put')),
    el(
      'p',
      'tip',
      el('span', 'keys', 'Enter で移す　　Shift ＋ Enter で一つだけ移す'),
      el('span', 'mouse', 'クリックで移す　　右クリックで一つだけ移す'),
    ),
    el('footer', '', all, button('閉じる', close, 'plain')),
  )
}
