import { has } from '../../core/keys.ts'
import { count } from '../../sim/bag.ts'
import { itemOf } from '../../sim/data/items.ts'
import { recipes } from '../../sim/data/recipes.ts'
import { lacking } from '../../sim/gear.ts'
import type { Game } from '../../sim/game.ts'
import { stationNear } from '../../sim/step.ts'
import { kinds, plans } from '../../sim/works.ts'
import type { Built } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import type { Send } from './bag.ts'

const places = { hearth: '炉', bench: '作業台', forge: '鍛冶場' } as const
// 作る。手元の材料で作れる物を先に並べる。
export function makePanel(
  g: Game,
  view: { at: string },
  send: Send,
  redraw: () => void,
  close: () => void,
) {
  const at = stationNear(g),
    h = g.state.hero
  const groups = new Map<string, HTMLElement>()
  const rows = recipes.map((r) => ({
    r,
    why: r.at && r.at !== at ? `${places[r.at]}が要る` : lacking(g, r),
  }))
  const pick = (id: string) => {
    view.at = id
    redraw()
  }
  for (const { r, why } of rows.toSorted((a, b) => Number(!!a.why) - Number(!!b.why))) {
    let box = groups.get(r.group)
    if (!box) groups.set(r.group, (box = el('div', 'rows')))
    const b = button(
      el(
        'span',
        'row',
        icon(r.gives[0]),
        el('span', '', itemOf(r.gives[0]).name, r.gives[1] > 1 && el('b', 'n', ` ×${r.gives[1]}`)),
        r.with && el('small', '', `${r.with}で`),
      ),
      // 選んである物をもう一度押すと、「作る」へ移る。
      () => (view.at === r.id ? root.querySelector<HTMLElement>('.main')?.focus() : pick(r.id)),
      `${view.at === r.id ? 'on ' : ''}${why ? 'off' : ''}`,
    )
    // キーで動かした時も、右の説明を合わせる。
    b.addEventListener('focus', () => view.at !== r.id && pick(r.id))
    box.append(b)
  }
  const now = rows.find((v) => v.r.id === view.at) ?? rows[0]!
  const { r, why } = now
  const about = el(
    'div',
    'about',
    el(
      'div',
      'what',
      icon(r.gives[0], 'big'),
      el(
        'div',
        '',
        el('h3', '', itemOf(r.gives[0]).name),
        el('p', '', itemOf(r.gives[0]).text),
        r.how && el('p', '', r.how),
      ),
    ),
    el(
      'ul',
      'needs',
      ...r.needs.map(([id, n]) => {
        const have = count(h.bag, id)
        return el('li', have < n ? 'bad' : 'ok', icon(id), `${itemOf(id).name}　${have} / ${n}`)
      }),
      r.tools &&
        el(
          'li',
          r.tools.some((t) => count(h.bag, t) || h.right?.id === t || h.back?.id === t)
            ? 'ok'
            : 'bad',
          `道具　${r.tools.map((t) => itemOf(t).name).join('か')}`,
        ),
      r.at && el('li', r.at === at ? 'ok' : 'bad', `場所　${places[r.at]}`),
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
  const root = el(
    'div',
    'panel wide',
    el(
      'header',
      '',
      el('h2', '', has(places, at) ? `作る　${places[at]}` : '作る'),
      el('span', 'grow'),
      button('閉じる', close, 'plain'),
    ),
    el(
      'div',
      'cols',
      el(
        'div',
        'scroll groups',
        ...[...groups].map(([name, box]) => el('section', '', el('h3', '', name), box)),
      ),
      about,
    ),
  )
  return root
}
export function buildPanel(g: Game, pick: (k: Built['kind']) => void, close: () => void) {
  const h = g.state.hero
  return el(
    'div',
    'panel wide',
    el('header', '', el('h2', '', '建てる'), el('span', 'grow'), button('閉じる', close, 'plain')),
    el(
      'div',
      'builds scroll',
      ...kinds.map((k) => {
        const p = plans[k],
          lack = p.needs.some(([id, n]) => count(h.bag, id) < n)
        return button(
          el(
            'span',
            'plan',
            el('b', '', p.name),
            el('small', '', p.text),
            el(
              'span',
              'needs',
              ...p.needs.map(([id, n]) =>
                el(
                  'span',
                  count(h.bag, id) < n ? 'bad' : 'ok',
                  icon(id),
                  `${count(h.bag, id)}/${n}`,
                ),
              ),
            ),
          ),
          () => pick(k),
          lack ? 'off' : '',
        )
      }),
    ),
    el(
      'p',
      'tip',
      '選んだ後、マウスで置く所を決める。左クリックで建て、右クリックで向きを変える。Escで止める',
    ),
  )
}
