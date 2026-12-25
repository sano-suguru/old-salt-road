import { boardsOf, guardMost } from '../../sim/night.ts'
import { onWatch, watchFrom } from '../../sim/watch.ts'
import type { Game } from '../../sim/game.ts'
import { sleepHours } from '../../sim/body.ts'
import { folkIds, hourOf, isNight } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { folkNames, partOfDay } from '../words.ts'
import type { Send } from './bag.ts'

// 眠る。起きる時分と、村では今夜の見張りを決める。
export function restPanel(
  g: Game,
  view: { hours: number },
  send: Send,
  redraw: () => void,
  close: () => void,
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
    button(
      '横になる',
      () => {
        send({ do: 'sleep', hours: view.hours })
        close()
      },
      'main',
    ),
  )
  root.append(guardView(g, send, redraw))
  return root
}
export function guardView(g: Game, send: Send, redraw: () => void) {
  const { state } = g
  const home = folkIds.filter(
    (id) => state.folk[id].alive && state.folk[id].place === 'home' && state.folk[id].met,
  )
  if (!home.length || state.region !== 'village' || state.after) return el('div')
  const watch = onWatch(g)
  const box = el(
    'section',
    'guard',
    el('h3', '', '今夜、守りを固める家'),
    el(
      'p',
      'dim',
      watch
        ? `見張り台には${folkNames[watch.id]}が立つ。${watch.through ? '朝まで' : '夜半過ぎまで'}`
        : `見張り台に立つ人がいない。${watchFrom}人が暮らせば、交代で番ができる`,
    ),
    el('p', 'dim', `見回りの手が足りるのは${guardMost}軒まで。板を打った家は、破られにくい`),
  )
  for (const id of home) {
    const on = state.night.guard.includes(id),
      boards = boardsOf(g, id)
    const b = button(
      el(
        'span',
        'row',
        el('b', '', folkNames[id]),
        el(
          'small',
          '',
          boards > 5
            ? '戸も窓も塞いである'
            : boards > 1
              ? 'いくらか塞いである'
              : '何も打っていない',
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
