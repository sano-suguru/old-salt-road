import { has } from '../../core/keys.ts'
import { count, toolOf } from '../../sim/bag.ts'
import { itemOf } from '../../sim/data/items.ts'
import { recipes, type Recipe } from '../../sim/data/recipes.ts'
import { lacking } from '../../sim/gear.ts'
import type { Game } from '../../sim/game.ts'
import { stationNear } from '../../sim/step.ts'
import { kinds, missingForPlan, plans, needsHammer, holdsHammer } from '../../sim/works.ts'
import type { Built, Hero } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import type { Send } from './bag.ts'

const places = { hearth: '炉', bench: '作業台', forge: '鍛冶場' } as const
function materials(h: Hero, needs: Recipe['needs']) {
  return el(
    'ul',
    'needs',
    el('li', 'label', '材料', el('small', '', '手持ち / 必要')),
    ...needs.map(([id, n]) => {
      const have = count(h.bag, id)
      return el(
        'li',
        have < n ? 'bad' : 'ok',
        icon(id),
        itemOf(id).name,
        have < n && el('small', '', '不足'),
        el('b', '', `${have} / ${n}`),
      )
    }),
  )
}
const condition = (label: string, text: string, ok: boolean) =>
  el(
    'p',
    ok ? 'ok' : 'bad',
    el('small', '', label),
    text,
    !ok && el('em', '', label === '場所' ? '近くにない' : '不足'),
  )
function workshop(
  title: string,
  art: string,
  list: HTMLElement,
  detail: HTMLElement,
  close: () => void,
  tip?: string,
) {
  return el(
    'div',
    `panel wide workshop ${art}`,
    el('header', '', el('h2', '', title)),
    el('div', 'cols', list, detail),
    tip && el('p', 'tip', tip),
    button('閉じる', close, 'plain'),
  )
}
export function makePanel(g: Game, send: Send, close: () => void) {
  const at = stationNear(g),
    h = g.state.hero
  const groups = new Map<string, HTMLElement>()
  const rows = recipes.map((r) => ({
    r,
    why: r.at && r.at !== at ? `${places[r.at]}が要る` : lacking(g, r),
  }))
  const detail = el('section', 'detail')
  let selected: HTMLButtonElement | undefined
  // 材料を満たす物を先に、同じ条件なら目の前の設備を使う物を先に出す。
  const order = ({ r, why }: (typeof rows)[number]) => (why ? 2 : 0) + (r.at === at ? 0 : 1)
  for (const { r, why } of rows.toSorted((a, b) => order(a) - order(b))) {
    let box = groups.get(r.group)
    if (!box) groups.set(r.group, (box = el('div', 'rows')))
    const d = itemOf(r.gives[0])
    const b = button(
      el(
        'span',
        'row',
        icon(r.gives[0]),
        el('span', '', d.name, r.gives[1] > 1 && el('b', 'n', ` ×${r.gives[1]}`)),
        r.with && el('small', '', `${r.with}で`),
      ),
      () => {
        if (selected === b) detail.querySelector('button')?.focus()
        else select()
      },
      why ? 'off' : '',
    )
    // 一覧を作り直すと、キーで目を通すたびにスクロール位置とフォーカスが失われる。
    const select = () => {
      if (selected === b) return
      selected?.classList.remove('on')
      selected = b
      b.classList.add('on')
      detail.replaceChildren(
        el(
          'div',
          'instructions scroll',
          el(
            'div',
            'what',
            icon(r.gives[0], 'big'),
            el('div', '', el('h3', '', d.name), el('p', '', d.text), r.how && el('p', '', r.how)),
          ),
          materials(h, r.needs),
          r.tools &&
            condition('道具', r.tools.map((t) => itemOf(t).name).join('か'), !!toolOf(h, r.tools)),
          r.at && condition('場所', places[r.at], r.at === at),
        ),
        button(
          '作る',
          () => {
            send({ do: 'make', recipe: r.id })
            close()
          },
          'main',
          why,
        ),
      )
    }
    b.addEventListener('focus', select)
    box.append(b)
    if (!selected) select()
  }
  return workshop(
    has(places, at) ? `製作　${places[at]}` : '製作',
    has(places, at) ? at : 'bench',
    el(
      'div',
      'scroll groups',
      ...[...groups].map(([name, box]) => el('section', '', el('h3', '', name), box)),
    ),
    detail,
    close,
  )
}
export function buildPanel(g: Game, pick: (k: Built['kind']) => void, close: () => void) {
  const h = g.state.hero,
    detail = el('section', 'detail'),
    list = el('div', 'builds scroll')
  let selected: HTMLButtonElement | undefined
  for (const [i, k] of kinds.entries()) {
    const plan = plans[k],
      why = missingForPlan(h, plan),
      short = plan.needs.filter(([id, n]) => count(h.bag, id) < n).map(([id]) => itemOf(id).name)
    const row = button(
      el(
        'span',
        'row',
        el('span', '', plan.name),
        why && el('small', '', short.length ? short.join('・') + 'が不足' : why),
      ),
      () => pick(k),
      why ? 'off' : '',
    )
    const select = () => {
      if (selected === row) return
      selected?.classList.remove('on')
      selected = row
      row.classList.add('on')
      const art = el('i', 'sketch')
      art.style.setProperty('--plan', String(i))
      detail.replaceChildren(
        el(
          'div',
          'instructions scroll',
          el('div', 'what', art, el('div', '', el('h3', '', plan.name), el('p', '', plan.text))),
          materials(h, plan.needs),
          needsHammer(plan) && condition('道具', '金槌か右手の鎚矛', holdsHammer(h)),
        ),
        button(why ? '置き場所を見る' : '置き場所を選ぶ', () => pick(k), 'main'),
      )
    }
    row.addEventListener('focus', select)
    row.addEventListener('pointermove', () => row.focus({ preventScroll: true }))
    list.append(row)
    if (!selected) select()
  }
  return workshop(
    '建築',
    'building',
    list,
    detail,
    close,
    '左クリックで建てる　　右クリックで回す　　Esc で止める',
  )
}
