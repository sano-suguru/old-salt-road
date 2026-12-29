import { boardsOf, guardMost } from '../../sim/night.ts'
import { people } from '../../sim/data/people.ts'
import type { Game } from '../../sim/game.ts'
import { sleepHours } from '../../sim/body.ts'
import { folkIds, hourOf, isNight } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { partOfDay } from '../words.ts'
import type { Send } from './bag.ts'

// 眠る。起きる時分と、村では今夜の見張りを決める。
export function restPanel(
  g: Game,
  view: { hours: number },
  send: Send,
  redraw: () => void,
  close: () => void,
  bed: string,
) {
  const { state } = g,
    hour = hourOf(state)
  if (!view.hours) view.hours = sleepHours(state.hero)
  const slide = el('input')
  slide.type = 'range'
  slide.min = '1'
  slide.max = '10'
  slide.value = String(view.hours)
  slide.setAttribute('aria-label', '眠る長さ')
  const until = el('p', 'until')
  const tell = () => (until.textContent = `${partOfDay((hour + view.hours) % 24)}に起きる`)
  slide.addEventListener('input', () => {
    view.hours = Number(slide.value)
    tell()
  })
  tell()
  const root = el(
    'div',
    'panel small',
    el('header', '', el('h2', '', '眠る'), el('span', 'grow'), button('やめる', close, 'plain')),
    slide,
    until,
    isNight(state) && el('p', 'warn', '夜の間は、眠りが浅い。物音がすれば目を覚ます'),
    !!state.flags['tapOpen'] && el('p', 'warn', '塔の血は、夜が明けると止まる'),
    button(
      '横になる',
      () => {
        send({ do: 'sleep', hours: view.hours, bed })
        close()
      },
      'main',
    ),
  )
  root.append(guardView(g, send, redraw))
  return root
}
function guardView(g: Game, send: Send, redraw: () => void) {
  const { state } = g
  const home = folkIds.filter(
    (id) => state.folk[id].alive && state.folk[id].place === 'home' && state.folk[id].met,
  )
  if (!home.length || state.region !== 'village' || state.after) return el('div')
  const box = el(
    'section',
    'guard',
    el('h3', '', '今夜、守りを固める家'),
    el(
      'p',
      'dim',
      `選んだ家を、寝る前に見回る。ひと晩に${guardMost}軒。戸や窓に板を打った家は、破られにくい`,
    ),
  )
  for (const id of home) {
    const on = state.night.guard.includes(id),
      boards = boardsOf(g, id)
    const b = button(
      el(
        'span',
        'row',
        el('b', '', people[id].name),
        el(
          'small',
          '',
          boards > 5
            ? '戸も窓も塞いである'
            : boards > 1
              ? 'いくらか塞いである'
              : '戸も窓も、板を打っていない',
        ),
      ),
      () => {
        send({ do: 'guard', who: id })
        redraw()
      },
      on ? 'on' : '',
      !on && state.night.guard.length >= guardMost ? '手が足りない' : false,
    )
    box.append(b)
  }
  return box
}
