import type { Game } from '../../sim/game.ts'
import { daylight, heartbeat } from '../../render/sky.ts'
import { hourOf } from '../../sim/state.ts'
import { Outlook } from '../../view/vista.ts'
import { button, el } from '../dom.ts'
import { regionNames } from '../words.ts'

// 見張り台からの眺め。楔の方角と、打ち直した本数を景色で確かめる。
const picture = new Outlook()
export function outlookPanel(g: Game, flash: number, close: () => void) {
  const { state } = g,
    known = !!state.flags['stakesKnown'],
    open = !!state.flags['heartOpen'],
    n = state.stakes.length
  const frame = el('div', 'far', picture.canvas)
  void picture
    .load(import.meta.env.BASE_URL)
    .then(() => {
      if (known)
        for (const m of picture.marks) {
          if (m.id === 'city' && !open) continue
          const tag = el('span', '', regionNames[m.id] ?? '')
          tag.style.left = `${(m.x / 640) * 100}%`
          tag.style.top = `${(m.y / 360) * 100}%`
          frame.append(tag)
        }
      const paint = (t: number) => {
        picture.draw(
          { day: daylight(hourOf(state)), driven: state.stakes, open },
          heartbeat(t / 1000),
          flash,
        )
        if (frame.isConnected) requestAnimationFrame(paint)
      }
      requestAnimationFrame(paint)
    })
    .catch(() => frame.append(el('p', '', '霧で何も見えない')))
  const text = open
    ? '四つの光は消えた。代わりに、都の足元が赤く光っている。'
    : n
      ? `赤い光は、残り${['', '三つ', '二つ', '一つ'][n]}。打ち直した楔は、暗く立っている。`
      : known
        ? '抜けかけた4本の楔が、地平で赤く光っている。どこから行ってもいい。'
        : '地平に、塔より高い杭が4本立っている。どれも赤く光り、同じ間隔で明滅する。'
  return el(
    'div',
    'panel outlook',
    frame,
    el('footer', '', el('p', '', text), button('下りる', close, 'main')),
  )
}
