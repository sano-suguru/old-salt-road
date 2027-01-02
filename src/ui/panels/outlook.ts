import type { Game } from '../../sim/game.ts'
import { daylight } from '../../render/sky.ts'
import { hourOf } from '../../sim/state.ts'
import { Outlook } from '../../view/outlook.ts'
import { outlookOf } from '../../world/outlooks.ts'
import { button, el } from '../dom.ts'
import { regionNames } from '../words.ts'

// 高い所からの眺め。楔の方角と、打ち直した本数を景色で確かめる。
const pictures = {
  village: new Outlook('village'),
  field: new Outlook('field'),
  flower: new Outlook('flower'),
}
const driven = (left: number) => `赤い光は、残り${left}つ。打ち直した楔は、暗く立っている。`
const words = {
  village: {
    // 鉱山の楔は地下にあり、坑口の光だけが見える。
    fresh: '地平に、赤く光る太い杭が3本と、赤い穴が1つ。どれも同じ間隔で明滅する。',
    known: '抜けかけた楔が3本と、坑口の赤い光。どこから行ってもいい。',
    driven: (left: number) => `赤い光は、残り${left}つ。楔を打ち直した所は、もう光らない。`,
    leave: '下りる',
  },
  field: {
    fresh: 'すぐ脇の杭が赤く明滅している。北と東の地平でも、3つの光が同じ間隔で明滅する。',
    known: 'すぐ脇の楔が抜けかけている。北と東にも、同じ赤い光が3つ見える。',
    driven,
    leave: '戻る',
  },
  flower: {
    fresh: '西から北の地平に、赤く光る太い杭が3本と、赤い穴が1つ。どれも同じ間隔で明滅する。',
    known: '島を振り返ると、抜けかけた3本の楔と、鉱山の坑口が赤く光っている。',
    driven,
    leave: '戻る',
  },
} as const
export function outlookPanel(g: Game, target: string, flash: number, close: () => void) {
  const id = outlookOf(target),
    picture = pictures[id],
    { state } = g,
    known = !!state.flags['stakesKnown'],
    open = !!state.flags['heartOpen'],
    n = state.stakes.length
  const frame = el('div', 'far', picture.canvas)
  const day = daylight(hourOf(state))
  const say = words[id]
  void picture
    .load(import.meta.env.BASE_URL)
    .then(() => {
      if (!frame.isConnected) return
      if (known)
        for (const m of picture.places()) {
          if (m.id === 'city' && !open) continue
          const tag = el('span', m.id === 'city' ? 'capital' : '', regionNames[m.id] ?? '')
          tag.style.left = `${(m.x / 640) * 100}%`
          tag.style.top = `${(m.y / 360) * 100}%`
          frame.append(tag)
        }
      const paint = (t: number) => {
        if (!frame.isConnected) return
        picture.draw(
          {
            day,
            dawn: hourOf(state) < 12,
            driven: state.stakes,
            open,
            still: state.ending === 'stop',
          },
          t / 1000,
          flash,
          state.hero.cls,
        )
        requestAnimationFrame(paint)
      }
      requestAnimationFrame(paint)
    })
    .catch(() => frame.append(el('p', '', '眺めの絵を読み込めない')))
  const text = open
    ? '4つの光は消えた。代わりに、都の足元が赤く光っている。'
    : n
      ? say.driven(4 - n)
      : known
        ? say.known
        : say.fresh
  return el(
    'div',
    'outlook',
    frame,
    el('footer', '', el('p', '', text), button(say.leave, close, 'main')),
  )
}
