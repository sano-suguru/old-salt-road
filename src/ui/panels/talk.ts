import { count, weigh } from '../../sim/bag.ts'
import { itemOf } from '../../sim/data/items.ts'
import { people } from '../../sim/data/people.ts'
import { packs, packWords } from '../../sim/data/talk.ts'
import { weightWord } from '../../sim/data/words.ts'
import type { Game } from '../../sim/game.ts'
import { isFolk, type FolkId, type SpeakerId } from '../../sim/state.ts'
import { gifts, stock, toldBy, topicsFor, words, worth } from '../../sim/story.ts'
import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import { stackWords } from '../words.ts'
import type { Send } from './bag.ts'

// 会話。聞いた言葉を上に残し、下で次に話すことを選ぶ。
export type TalkView = {
  who: SpeakerId
  lines: string[]
  at: number
  // 前に聞いた話の一覧を開いているか。
  past?: boolean
  packing?: true | string
  trade?: { give: Map<number, number>; get: Map<string, number> }
}
const contents = (items: ReturnType<typeof gifts>) =>
  items.map(({ id, n }) => itemOf(id).name + (n > 1 ? ` ×${n}` : '')).join('・')
// key は、押し続けて先へ進めるキーの名。
export function talkPanel(
  g: Game,
  v: TalkView,
  key: string,
  send: Send,
  redraw: (focus?: 'first') => void,
  close: () => void,
) {
  const { who } = v,
    f = g.state.folk[who]
  const root = el('div', 'panel talk')
  root.append(
    el(
      'header',
      '',
      el('h2', '', people[who].name),
      el('small', '', people[who].role),
      el('span', 'grow'),
      button('立ち去る', close, 'plain'),
    ),
  )
  if (v.trade && isFolk(who)) {
    root.append(tradeView(g, who, v, send, redraw))
    return root
  }
  const topics = topicsFor(g, who)
  const ask = (id: string, received?: string[]) => {
    v.lines = received ?? [...words(g, who, id)]
    send({ do: 'talk', who, topic: id })
    v.at = received ? received.length - 1 : 0
    delete v.packing
    redraw('first')
  }
  const choices = topics.filter((t) => packs.includes(t))
  if (v.packing) {
    const list = el('div', 'asks packs')
    const pack = choices.find((t) => t.id === v.packing)
    if (pack) {
      const names = contents(gifts(pack, g.state.time)),
        [line, ...rumor] = packWords(g, pack)
      root.append(
        el('div', 'lines', el('div', '', el('p', '', pack.ask), el('p', 'new', line))),
        list,
      )
      list.append(
        button('ほかの包みを見る', () => {
          v.packing = true
          redraw('first')
        }),
        button(
          'この包みを受け取る',
          () => ask(pack.id, [names + 'を受け取った。', ...rumor]),
          'main',
        ),
      )
      return root
    }
    for (const t of choices) {
      const items = gifts(t, g.state.time),
        weight = weightWord(weigh(items))
      list.append(
        button(
          el(
            'span',
            'row',
            icon(items[0]!.id),
            el(
              'span',
              '',
              t.ask,
              weight && el('em', '', `　${weight}`),
              el('small', '', contents(items)),
            ),
          ),
          () => {
            v.packing = t.id
            redraw('first')
          },
        ),
      )
    }
    list.append(
      button('今は見送る', () => {
        delete v.packing
        redraw('first')
      }),
    )
    root.append(
      el(
        'div',
        'lines',
        el(
          'p',
          'new',
          'みんなで持ち寄ったの。一包みだけ持っていって。残りは、ここで夜をしのぐのに要るわ。',
        ),
      ),
      list,
    )
    return root
  }
  root.append(
    el(
      'div',
      'lines',
      el(
        'div',
        '',
        ...v.lines.slice(0, v.at + 1).map((t, i) => el('p', i === v.at ? 'new' : '', t)),
      ),
    ),
  )
  const asks = el('div', 'asks')
  if (v.at < v.lines.length - 1)
    asks.append(
      button(
        el('span', '', el('kbd', '', key), '続きを聞く'),
        () => {
          v.at++
          redraw('first')
        },
        'main',
      ),
    )
  else if (v.past) {
    asks.append(el('p', 'past', '前に聞いた話'))
    for (const t of toldBy(g, who))
      asks.append(
        button(t.ask, () => {
          v.lines = packs.includes(t) ? packWords(g, t) : [...words(g, who, t.id)]
          v.at = 0
          delete v.past
          redraw('first')
        }),
      )
    asks.append(
      button('戻る', () => {
        delete v.past
        redraw('first')
      }),
    )
  } else {
    for (const t of topics) {
      if (choices.includes(t)) {
        if (t === choices[0])
          asks.append(
            button('旅支度を選ぶ（一包み）', () => {
              v.packing = true
              redraw('first')
            }),
          )
        continue
      }
      const lack = t.needs?.find(([id, n]) => count(g.state.hero.bag, id) < n)
      asks.append(
        button(
          t.ask,
          () => ask(t.id),
          '',
          lack && `${itemOf(lack[0]).name} ${count(g.state.hero.bag, lack[0])}/${lack[1]}`,
        ),
      )
    }
    if (toldBy(g, who).length)
      asks.append(
        button('前に聞いた話', () => {
          v.past = true
          redraw('first')
        }),
      )
    if (f.met && isFolk(who))
      asks.append(
        button('物を交換する', () => {
          v.trade = { give: new Map(), get: new Map() }
          redraw('first')
        }),
      )
  }
  root.append(asks)
  return root
}
const row = (id: string, text: string, chosen: number, most: number, set: (n: number) => void) => {
  const b = button(
    el(
      'span',
      'row',
      icon(id),
      el(
        'span',
        '',
        itemOf(id).name,
        el('b', 'n', most > 1 ? ` ×${most}` : ''),
        el('small', '', text),
      ),
      chosen > 0 && el('em', '', most > 1 ? `${chosen}つ` : '選択中'),
    ),
    () => set(chosen >= most ? 0 : chosen + 1),
    chosen ? 'on' : '',
  )
  b.setAttribute('aria-pressed', String(chosen > 0))
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.shiftKey) return
    e.preventDefault()
    if (!e.repeat) set(chosen ? 0 : most)
  })
  b.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    set(chosen ? 0 : most)
  })
  return b
}
function tradeView(
  g: Game,
  who: FolkId,
  v: TalkView,
  send: Send,
  redraw: (focus?: 'first') => void,
) {
  const { trade } = v,
    { give, get } = trade!,
    h = g.state.hero,
    shop = stock(g, who),
    f = g.state.folk[who]
  let mine = 0,
    theirs = 0
  for (const [i, n] of give) if (h.bag[i]) mine += worth({ ...h.bag[i], n }, who)
  for (const [id, n] of get) theirs += worth({ id, n })
  const need = theirs * (1.1 - Math.min(0.35, f.trust * 0.05))
  const fair = theirs > 0 && mine >= need
  const left = el('div', 'list scroll')
  h.bag.forEach((s, i) => {
    if (itemOf(s.id).kind === 'key' || itemOf(s.id).kind === 'note') return
    left.append(
      row(s.id, stackWords(s, g.state.time).join('・'), give.get(i) ?? 0, s.n, (n) => {
        if (n) give.set(i, n)
        else give.delete(i)
        redraw()
      }),
    )
  })
  if (!left.childElementCount) left.append(el('p', 'dim', '渡せる物がない'))
  const right = el('div', 'list scroll')
  for (const s of shop)
    right.append(
      row(s.id, itemOf(s.id).text, get.get(s.id) ?? 0, s.n, (n) => {
        if (n) get.set(s.id, n)
        else get.delete(s.id)
        redraw()
      }),
    )
  if (!shop.length) right.append(el('p', 'dim', '今日は、もう渡せる物がない'))
  const say = !theirs
    ? '欲しい物と、渡す物を選ぶ'
    : fair
      ? mine > need * 1.8
        ? '「もらいすぎだ」'
        : '「それでいい」'
      : mine > need * 0.6
        ? '「もう少し」'
        : '「それでは渡せない」'
  return el(
    'div',
    'trade',
    el(
      'div',
      'cols even',
      el('section', '', el('h3', '', '渡す物'), left),
      el('section', '', el('h3', '', 'もらう物'), right),
    ),
    el(
      'p',
      'tip',
      el('span', 'keys', 'Enter で一つずつ選ぶ　　Shift ＋ Enter で全部選ぶ・取り消す'),
      el('span', 'mouse', 'クリックで一つずつ選ぶ　　右クリックで全部選ぶ・取り消す'),
    ),
    el(
      'footer',
      '',
      el('span', 'grow', say),
      button('やめる', () => {
        delete v.trade
        redraw('first')
      }),
      button(
        '交換する',
        () => {
          send({ do: 'trade', who, give: [...give], get: [...get] })
          v.trade = { give: new Map(), get: new Map() }
          redraw('first')
        },
        'main',
        fair ? false : theirs ? '値打ちが足りない' : '欲しい物を選んでいない',
      ),
    ),
  )
}
