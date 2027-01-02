import { boardsOf, guardMost } from '../../sim/night.ts'
import { people } from '../../sim/data/people.ts'
import type { Game } from '../../sim/game.ts'
import { sleepHours, tillMorning } from '../../sim/body.ts'
import { folkIds, hourOf, isNight } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { partOfDay, sleepWord } from '../words.ts'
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
    hour = hourOf(state),
    morning = tillMorning(hour)
  if (!view.hours) view.hours = sleepHours(state.hero)
  const slide = el('input')
  slide.type = 'range'
  slide.min = '1'
  slide.max = '10'
  slide.value = String(view.hours)
  slide.setAttribute('aria-label', '眠る長さ')
  const until = el('p', 'until')
  const tell = () => {
    until.textContent = `${sleepWord(view.hours)}、${partOfDay((hour + view.hours) % 24)}に起きる`
    slide.setAttribute('aria-valuetext', until.textContent)
  }
  slide.addEventListener('input', () => {
    view.hours = Number(slide.value)
    tell()
  })
  tell()
  const lie = (hours: number) => {
    send({ do: 'sleep', hours, bed })
    close()
  }
  const root = el(
    'div',
    'panel small',
    el('header', '', el('h2', '', '眠る')),
    slide,
    until,
    isNight(state) && el('p', 'warn', '夜の間は、眠りが浅い。物音がすれば目を覚ます'),
    !!state.flags['tapOpen'] && el('p', 'warn', '塔の血は、夜が明けると止まる'),
    el(
      'div',
      'row',
      button('選んだ時間だけ眠る', () => lie(view.hours), 'main'),
      morning !== undefined && button('朝まで眠る', () => lie(morning), 'main'),
    ),
  )
  root.append(guardView(g, send, redraw), button('やめる', close, 'plain'))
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
  const list = el('div', 'scroll')
  box.append(list)
  for (const id of home) {
    const on = state.night.guard.includes(id),
      boards = boardsOf(g, id)
    const b = button(
      el(
        'span',
        'row',
        el('b', '', people[id].name),
        on && el('em', '', '見回る'),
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
    b.setAttribute('aria-pressed', String(on))
    list.append(b)
  }
  return box
}
