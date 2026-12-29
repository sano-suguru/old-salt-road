import { actions, keyName, type Action, type Settings } from '../app/settings.ts'
import { has } from '../core/keys.ts'
import { clamp } from '../core/math.ts'
import { foeOf } from '../sim/data/foes.ts'
import { itemOf } from '../sim/data/items.ts'
import { wearWord } from '../sim/data/words.ts'
import { clinging } from '../sim/foes/small.ts'
import type { Game } from '../sim/game.ts'
import type { Foe } from '../sim/state.ts'
import type { Offer } from '../sim/offers.ts'
import type { Line } from '../sound/index.ts'
import { el } from './dom.ts'
import { hints, type Hint } from './hints.ts'
import { icon } from './icons.ts'
import { bodyWords, gripWords } from './words.ts'

// 遊んでいる間の表示。普段は何も出さず、必要になった時だけ短く出す。
const quicks = ['quick1', 'quick2', 'quick3', 'quick4'] as const
// 一度に並べる行動の数。
const rows = 5
type Say = { e: HTMLElement; until: number }
// 画面の上での体の位置。y は頭、foot は足元。
type Body = { x: number; y: number; foot: number }
const looming = (f: Foe) => f.dead === undefined && ['large', 'boss'].includes(foeOf(f.kind).size)
export class Hud {
  readonly root = el('div', 'hud')
  private prompt = el('div', 'prompt')
  private stair = el('div', 'stair')
  private says = el('div', 'says')
  // 次に助言と体の不調を見直す時刻。
  private check = 0
  private hintBox = el('div', 'hint')
  private placeBox = el('div', 'place')
  private quick = el('div', 'quick')
  private caps = el('div', 'captions')
  private fill = el('i')
  private bar = el('div', 'doing', this.fill)
  readonly reticle = el('div', 'reticle', el('i'), el('i'), el('i'), el('i'), el('b'))
  private tag = el('em')
  private list: Say[] = []
  private queue: string[] = []
  private clock = 0
  private hint: { h: Hint; until: number } | undefined
  private rest = 0
  private quickKey = ''
  private quickUntil = 0
  private body = new Set<string>()
  private wear = ''
  private placeUntil = 0
  private promptKey = ''
  // 行動の候補の文字に掛かる所か。照準に添える文字を重ねない。
  covers(x: number, y: number) {
    if (this.prompt.style.display === 'none') return false
    const r = this.prompt.getBoundingClientRect()
    return x > r.left - 60 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 50
  }
  private capKey = ''
  settings: Settings
  constructor(settings: Settings) {
    this.settings = settings
    this.reticle.append(this.tag)
    this.says.setAttribute('role', 'status')
    this.root.append(
      this.stair,
      this.prompt,
      this.bar,
      this.says,
      this.hintBox,
      this.placeBox,
      this.quick,
      this.caps,
      this.reticle,
    )
  }
  reset(g: Game) {
    for (const s of this.list) s.e.remove()
    this.list = []
    this.check = 0
    this.queue = []
    this.hint = undefined
    this.hintBox.classList.remove('on')
    this.placeBox.className = 'place'
    this.quick.classList.remove('on')
    this.body = new Set(bodyWords(g.state.hero).map((w) => w.text))
    this.quickKey = this.quickOf(g)
    this.wear = ''
    this.rest = 0
  }
  say(text: string, now: number) {
    if (this.list.some((s) => s.e.textContent === text)) return
    const e = el('p', '', text)
    this.says.append(e)
    this.list.push({ e, until: now + 2.2 + text.length * 0.09 })
    while (this.list.length > 3) this.list.shift()!.e.remove()
  }
  place(name: string, now: number) {
    this.placeBox.textContent = name
    this.placeBox.className = 'place'
    // 配置を計算させ、動きを初めから流し直す。
    this.placeBox.getBoundingClientRect()
    this.placeBox.className = 'place on'
    this.placeUntil = now + 5
  }
  ask(g: Game, id: string) {
    if (!g.state.hints.includes(id) && !this.queue.includes(id)) this.queue.push(id)
  }
  did(g: Game, a: Action | 'attack' | 'guard' | 'move' | 'choose') {
    for (const h of hints)
      if (h.by?.includes(a) && !g.state.hints.includes(h.id)) {
        if (this.hint?.h === h) this.hint.until = Math.min(this.hint.until, this.clock + 0.5)
        g.state.hints.push(h.id)
      }
  }
  private write(text: string) {
    const out = el('span')
    for (const part of text.split(/(\{\w+\})/)) {
      const key = /^\{(\w+)\}$/.exec(part)?.[1]
      if (key && has(actions, key)) out.append(el('kbd', '', keyName(this.settings.keys[key])))
      else out.append(part)
    }
    return out
  }
  private quickOf(g: Game) {
    const { hero } = g.state
    return hero.quick
      .map((id) => `${id}:${id ? hero.bag.reduce((n, s) => n + (s.id === id ? s.n : 0), 0) : ''}`)
      .join()
  }
  // 建てる所を決める間、カーソルのそばに出す言葉。
  note(text: string, bad: boolean) {
    if (this.tag.textContent !== text) this.tag.textContent = text
    this.tag.classList.toggle('bad', bad)
  }
  showQuick(now: number) {
    this.quickUntil = now + 2.6
  }
  // 階段の口に添える言葉。
  steps(text: string, at?: { x: number; y: number }) {
    this.stair.style.display = at ? '' : 'none'
    if (!at) return
    if (this.stair.textContent !== text) this.stair.replaceChildren(el('p', '', text))
    this.stair.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`
  }
  // 1コマごとの更新。at は、行動の対象の画面上の位置。
  frame(
    g: Game,
    now: number,
    offers: readonly Offer[],
    pick: number,
    at: { x: number; y: number } | undefined,
    own: Body,
    foes: readonly Body[],
    lines: readonly Line[],
    calm: boolean,
  ) {
    const { hero } = g.state
    // 掴まれている間は振りほどくキーを、時間のかかる行動の間はその名を、進み具合と一緒に頭の上へ出す。
    const caught = hero.held,
      grip = caught && gripWords(g),
      { task } = hero,
      doing = !caught && task && task.need > 8 && task.need <= 6000 ? task : undefined
    // 取り付いた虫は小さくて見えにくいので、払い落とすまで操作を出しておく。
    const cling = !caught && !doing && hero.dead === undefined && clinging(g)
    if (caught || doing || cling) {
      offers = []
      at = { x: own.x, y: Math.max(8, own.y - 34) }
    }
    // 行動。
    const most = calm ? rows : 1
    const key = caught
      ? `held${grip}`
      : cling
        ? 'cling'
        : doing
          ? doing.name
          : `${most}${offers.map((o) => `${o.text}${o.why ?? ''}`).join('|')}/${pick}`
    if (key !== this.promptKey) {
      this.promptKey = key
      const first = clamp(pick - most + 1, 0, Math.max(0, offers.length - most))
      this.prompt.replaceChildren(
        caught || cling
          ? el(
              'p',
              'on',
              el('kbd', '', keyName(this.settings.keys.shove)),
              caught ? '連打して振りほどく' : '血吸い虫を払い落とす',
              grip && el('small', '', grip),
            )
          : '',
        doing ? el('p', '', doing.name) : '',
        ...offers
          .map((o, i) =>
            el(
              'p',
              `${i === pick ? 'on' : ''}${o.why ? ' no' : ''}`,
              i === pick && el('kbd', '', keyName(this.settings.keys.use)),
              o.text,
              i === pick && o.why ? el('small', '', o.why) : undefined,
            ),
          )
          .slice(first, first + most),
      )
      this.prompt.classList.toggle('many', most > 1 && offers.length > 1)
    }
    this.prompt.style.display = (offers.length || caught || doing || cling) && at ? '' : 'none'
    let top = at?.y ?? 0
    if (at) {
      // 主人公や敵に重なる時は、頭の上か足元へ逃がす。
      const { offsetHeight: tall, firstElementChild: row } = this.prompt,
        half = (row?.clientWidth ?? 0) / 2,
        { x } = at
      const over = (y: number, p: Body, slack: number) =>
        Math.abs(x - p.x) < (p.foot - p.y) * 0.25 + half + slack && y < p.foot && y + tall > p.y
      const spots = [at.y, Math.max(8, own.y - tall - 6), own.foot + 10]
      const y =
        spots.find((v) => !over(v, own, 4) && !foes.some((p) => over(v, p, 0))) ??
        spots.find((v) => !over(v, own, 4)) ??
        at.y
      top = y
      this.prompt.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(y)}px)`
    }
    // 時間のかかる行動。
    const done = caught ? 1 - caught.pull / caught.full : doing ? doing.t / doing.need : undefined
    this.bar.style.display = done === undefined ? 'none' : ''
    if (done !== undefined) {
      this.fill.style.width = `${clamp(done) * 100}%`
      this.bar.style.transform = `translate(${Math.round(at!.x)}px, ${Math.round(top - 8)}px)`
    }
    // 言葉。
    this.list = this.list.filter((s) => {
      if (s.until > now) return true
      s.e.remove()
      return false
    })
    if (this.placeUntil && now > this.placeUntil) {
      this.placeBox.className = 'place'
      this.placeUntil = 0
    }
    // 倒れた後は、それまでの知らせを片付け、倒れた体だけを見せる。
    if (hero.dead !== undefined) {
      for (const v of this.list.splice(0)) v.e.remove()
      this.hint = undefined
      this.hintBox.classList.remove('on')
    }
    // 体の不調と武器の傷みは、悪くなった時だけ伝える。描画が遅れて tick が飛んでも、間を空けすぎない。
    else if (now >= this.check) {
      this.check = now + 0.5
      const words = bodyWords(hero)
      for (const w of words) if (w.bad && !w.told && !this.body.has(w.text)) this.say(w.text, now)
      this.body = new Set(words.map((w) => w.text))
      const arm = hero.right
      const worn = arm?.wear === undefined ? '' : `${arm.id}/${wearWord(arm.id, arm.wear)}`
      if (this.wear && worn && worn !== this.wear && worn.split('/')[0] === this.wear.split('/')[0])
        this.say(`${itemOf(arm!.id).name}は${worn.split('/')[1]}`, now)
      this.wear = worn
      this.guide(g, now, calm)
    }
    const q = this.quickOf(g)
    if (q !== this.quickKey) {
      this.quickKey = q
      this.quickUntil = now + 2.6
    }
    const showing = now < this.quickUntil
    if (showing && this.quick.dataset['key'] !== q) {
      this.quick.dataset['key'] = q
      this.quick.replaceChildren(
        ...hero.quick.map((id, i) => {
          const n = id ? hero.bag.reduce((v, s) => v + (s.id === id ? s.n : 0), 0) : 0
          return el(
            'span',
            id && n ? '' : 'none',
            el('small', '', keyName(this.settings.keys[quicks[i]!])),
            id ? icon(id) : undefined,
            id ? el('b', '', String(n)) : undefined,
          )
        }),
      )
    }
    this.quick.classList.toggle('on', showing)
    this.captions(lines)
  }
  private guide(g: Game, now: number, calm: boolean) {
    this.clock = now
    // 大きな敵がいる間は、頭や振り上げた腕に案内を重ねない。
    this.hintBox.classList.toggle('aside', g.active.some(looming))
    if (this.hint) {
      // 敵が迫ったら、急がない案内は下げて、後で出し直す。
      if (!calm && this.hint.h.quiet) {
        // 読めるだけの時間が経っていたら、繰り返さない。
        const { h, until } = this.hint
        if (!h.by && until - now < (h.long ?? 7) - 4) g.state.hints.push(h.id)
        this.hint = undefined
        this.hintBox.classList.remove('on')
        return
      }
      if (now < this.hint.until) return
      const { h } = this.hint
      // 操作を求めない案内は、読む時間を置いたら済みにする。
      if (!g.state.hints.includes(h.id)) {
        if (!h.by) g.state.hints.push(h.id)
        else {
          const n = (g.state.flags[`hint#${h.id}`] ?? 0) + 1
          g.state.flags[`hint#${h.id}`] = n
          if (n > 1) g.state.hints.push(h.id)
        }
      }
      this.hint = undefined
      this.hintBox.classList.remove('on')
      this.rest = now + 6
      return
    }
    let next: Hint | undefined
    while (this.queue.length && !next) {
      const id = this.queue.shift()!
      if (!g.state.hints.includes(id)) next = hints.find((h) => h.id === id)
    }
    if (!next && now > this.rest && calm)
      next = hints.find((h) => h.when && !g.state.hints.includes(h.id) && h.when(g))
    if (!next) return
    this.hint = { h: next, until: now + (next.long ?? 7) }
    this.hintBox.replaceChildren(this.write(next.text))
    this.hintBox.classList.add('on')
  }
  private captions(lines: readonly Line[]) {
    this.caps.style.display = this.settings.captions ? '' : 'none'
    if (!this.settings.captions) return
    const say = lines.map((l) => ({
      way: ((Math.round((l.turn / Math.PI) * 4) % 8) + 8) % 8,
      text: `${l.near < 0.35 ? '遠くの' : ''}${l.text}`,
    }))
    const key = JSON.stringify(say)
    if (key === this.capKey) return
    this.capKey = key
    this.caps.replaceChildren(
      ...say.map(({ way, text }) => {
        const i = el('i')
        i.style.transform = `rotate(${way * 45}deg)`
        return el('p', '', i, text)
      }),
    )
  }
}
