import { oneOf } from '../../core/keys.ts'
import { itemOf } from '../../sim/data/items.ts'
import { recipes } from '../../sim/data/recipes.ts'
import { canThrow, coatable, lacking, type Slot } from '../../sim/gear.ts'
import { notes } from '../../sim/data/notes.ts'
import type { Game } from '../../sim/game.ts'
import type { Command } from '../../sim/input.ts'
import type { Stack } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import { bodyWords, burden, slotNames, stackWords, woundWord } from '../words.ts'
import { bleeding } from '../../sim/hurt.ts'

// 持ち物。左に装備と体、右に袋の中身、下に選んだ物の説明と使い道を出す。
export type Send = (c: Command) => void
const usable = (id: string) => {
  const d = itemOf(id)
  return !!d.food
}
export type BagView = { tab: 'bag' | 'notes'; at: string; note?: string }
export function bagPanel(
  g: Game,
  view: BagView,
  send: Send,
  redraw: () => void,
  close: () => void,
) {
  const h = g.state.hero,
    { time } = g.state
  const root = el('div', 'panel wide bag')
  const tab = (id: BagView['tab'], name: string) => {
    const b = button(
      name,
      () => {
        view.tab = id
        redraw()
      },
      view.tab === id ? 'tab on' : 'tab',
    )
    return b
  }
  root.append(
    el(
      'header',
      '',
      tab('bag', '持ち物'),
      tab('notes', '書き置き'),
      button('閉じる', close, 'plain'),
    ),
  )
  if (view.tab === 'notes') {
    root.append(notesView(g, view, redraw))
    return root
  }
  const slots = ['right', 'left', 'back', 'head', 'body', 'cloak', 'feet'] as const
  const worn = (k: Slot) => (k === 'right' || k === 'left' || k === 'back' ? h[k] : h.wear[k])
  const [where, key] = view.at.split(':')
  let index = Number(key)
  let slot = where === 'slot' && oneOf(slots, key) ? key : undefined
  // 空いた装備欄や使い切った品の代わりに、袋の先頭を選ぶ。
  if (!(slot ? worn(slot) : h.bag[index]) && h.bag.length) {
    slot = undefined
    index = 0
    view.at = 'bag:0'
  }
  const pick = (at: string) => () => {
    view.at = at
    redraw()
  }
  const cell = (s: Stack | undefined, at: string, name?: string) => {
    const b = button(s ? icon(s.id) : undefined, pick(at), `cell${view.at === at ? ' on' : ''}`)
    if (s && s.n > 1) b.append(el('b', 'n', String(s.n)))
    if (s && s.wear !== undefined && s.wear < 0.45) b.classList.add('worn')
    if (name) b.append(el('small', '', name))
    else if (s) b.append(el('span', 'name', itemOf(s.id).name))
    b.title = s ? itemOf(s.id).name : (name ?? '')
    b.setAttribute('aria-label', `${name ? `${name}　` : ''}${s ? itemOf(s.id).name : '空き'}`)
    if (s) b.addEventListener('focus', () => view.at !== at && pick(at)())
    return b
  }
  const gear = el('div', 'gear', ...slots.map((k) => cell(worn(k), `slot:${k}`, slotNames[k])))
  const body = el(
    'ul',
    'body scroll',
    ...bodyWords(h).map((w) => el('li', ['ok', 'warn', 'bad'][w.bad], w.text)),
  )
  if (bleeding(h) > 0.1)
    body.append(
      el(
        'li',
        '',
        button('傷を押さえて出血を抑える', () => {
          send({ do: 'press' })
          close()
        }),
      ),
    )
  // 手当ての要る傷から並べる。傷が多い時は、一覧を送って読む。
  for (const w of h.wounds.toSorted((a, b) => Number(!!a.dressed) - Number(!!b.dressed))) {
    const { title, text } = woundWord(w)
    body.append(el('li', w.dressed ? 'warn' : 'bad', `${title}　`, el('small', '', text)))
  }
  const list = el('div', 'grid scroll', ...h.bag.map((s, i) => cell(s, `bag:${i}`)))
  if (!h.bag.length) list.append(el('p', 'dim', '何も持っていない'))
  const about = el('div', 'about')
  const s = slot ? worn(slot) : h.bag[index]
  if (s) {
    const d = itemOf(s.id),
      act = el('div', 'acts')
    const go =
      (c: Command, shut = false) =>
      () => {
        send(c)
        if (shut) close()
        else redraw()
      }
    if (slot) {
      act.append(button('外す', go({ do: 'unequip', slot })))
      if (
        slot !== 'head' &&
        slot !== 'cloak' &&
        slot !== 'feet' &&
        !d.light &&
        (s.wear ?? 1) < 0.92
      )
        act.append(button('手入れする', go({ do: 'fix', slot }, true)))
    } else {
      if (d.weapon) {
        act.append(button('右手に持つ', go({ do: 'equip', index, hand: 'right' })))
        act.append(button('背負う', go({ do: 'equip', index, hand: 'back' })))
      } else if (d.shield || d.light || s.id === 'hook')
        act.append(button('左手に持つ', go({ do: 'equip', index, hand: 'left' })))
      else if (d.wear) act.append(button('着る', go({ do: 'equip', index })))
      if (usable(s.id))
        act.append(
          button(
            d.food && !d.food.fill && d.food.drink ? '飲む' : '食べる',
            go({ do: 'consume', index }, true),
          ),
        )
      const how = d.medicine
      if (how === 'bandage' || how === 'splint' || how === 'salve') {
        let fits = 0
        h.wounds.forEach((w, n) => {
          const fit =
            how === 'splint'
              ? w.kind === 'break' && !w.dressed
              : w.kind !== 'break' && (how === 'salve' ? w.rot > 0.05 : !w.dressed)
          if (!fit) return
          fits++
          act.append(
            button(`${woundWord(w).title}に使う`, go({ do: 'treat', index, wound: n }, true)),
          )
        })
        // ボタンが出ない理由が分かるように、使い時を書く。
        if (!fits) act.append(el('p', 'dim', idle[how]))
      }
      if (how === 'herb') act.append(button('食べる', go({ do: 'consume', index }, true)))
      if (s.id === 'bloodVial' || s.id === 'tonic')
        act.append(button('飲む', go({ do: 'consume', index }, true)))
      if (s.id === 'bloodVial' && coatable(h.right))
        act.append(button('右手の武器に塗る', go({ do: 'coat', index }, true)))
      if (
        canThrow(s.id) ||
        s.id === 'snare' ||
        d.food ||
        how ||
        d.weapon ||
        d.light ||
        d.kind === 'medicine'
      ) {
        const q = el('span', 'quicks', el('small', '', 'ショートカット'))
        for (let n = 0; n < 4; n++)
          q.append(
            button(
              String(n + 1),
              go({ do: 'assign', slot: n, id: h.quick[n] === s.id ? null : s.id }),
              h.quick[n] === s.id ? 'on' : '',
            ),
          )
        act.append(q)
      }
      // 材料は、手元の物だけで今すぐ作れる物をここから作れる。
      for (const r of recipes)
        if (!r.at && r.needs.some(([id]) => id === s.id) && !lacking(g, r))
          act.append(
            button(
              `${r.with ? `${r.with}で` : ''}${itemOf(r.gives[0]).name}を作る`,
              go({ do: 'make', recipe: r.id }, true),
            ),
          )
      act.append(button(s.n > 1 ? '1つ置く' : '置く', go({ do: 'drop', index, n: 1 })))
      if (s.n > 1) act.append(button('全部置く', go({ do: 'drop', index, n: s.n })))
    }
    about.append(
      el(
        'div',
        'what',
        icon(s.id, 'big'),
        el(
          'div',
          '',
          el('h3', '', d.name),
          el('p', 'state', stackWords(s, time).join('・')),
          el('p', '', d.text),
        ),
      ),
      act,
    )
  } else about.append(el('p', 'dim', '品物を選ぶと、説明と使い道が出る'))
  root.append(
    el(
      'div',
      'cols',
      el('div', 'left', el('h3', 'label', '装備'), gear, body),
      el(
        'div',
        'right',
        el('div', 'load', el('h3', 'label', '袋の中身'), `荷　${burden(h)}`),
        list,
      ),
    ),
    about,
  )
  return root
}
const idle = {
  bandage: '今は、巻いていない傷がない',
  splint: '今は、折れた所がない',
  salve: '今は、膿んだ傷がない',
}
function notesView(g: Game, view: BagView, redraw: () => void) {
  const ids = g.state.notes.filter((id) => notes[id])
  const now = view.note && ids.includes(view.note) ? view.note : ids.at(-1)
  if (!now) return el('div', 'cols', el('p', 'dim', '読んだ書き置きは、ここで読み返せる'))
  const list = el(
    'div',
    'list scroll',
    ...ids.map((id) => {
      const read = () => {
        if (id === now) return
        view.note = id
        redraw()
      }
      const b = button(notes[id]!.title, read, id === now ? 'on' : '')
      b.addEventListener('focus', read)
      return b
    }),
  )
  return el('div', 'cols', list, paper(now))
}

export function scrollPaper(e: KeyboardEvent, root: HTMLElement) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return false
  const page = e.code === 'PageDown' ? 1 : e.code === 'PageUp' ? -1 : 0
  if (!page) return false
  const text = root.querySelector('.paper')
  if (!text) return false
  text.scrollBy(0, page * text.clientHeight * 0.8)
  return true
}

export function paper(id: string) {
  const n = notes[id]!
  return el(
    'article',
    'paper',
    el('h3', '', n.title),
    ...n.text.map((t) => el('p', '', t)),
    n.by && !n.title.startsWith(n.by) && el('p', 'by', n.by),
  )
}
