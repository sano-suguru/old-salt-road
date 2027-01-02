import { actions, keyName, type Settings } from '../app/settings.ts'
import { has } from '../core/keys.ts'
import { clamp } from '../core/math.ts'
import { foeOf } from '../sim/data/foes.ts'
import { clinging } from '../sim/foes/small.ts'
import type { Game } from '../sim/game.ts'
import { lasting, type Foe } from '../sim/state.ts'
import type { Offer } from '../sim/offers.ts'
import { heaved } from '../sim/story.ts'
import type { Line } from '../sound/index.ts'
import { el } from './dom.ts'
import { canShoot, canTend, hints, nextHint, urgent, type Hint } from './hints.ts'
import { icon } from './icons.ts'

// 遊んでいる間の表示。普段は何も出さず、必要になった時だけ短く出す。
const quicks = ['quick1', 'quick2', 'quick3', 'quick4'] as const
// 一度に並べる行動の数。
const rows = 5
// 追われている間は、敵を隠さないように行を減らす。
const fewer = 3
type Say = { e: HTMLElement; until: number; stopped: string | undefined }
// 画面の上での体の位置。y は頭、foot は足元。
type Body = { x: number; y: number; foot: number; folk?: boolean }
// 案内で相手を隠す時はすぐ移し、同じ対象のままなら一瞬空いただけでは戻さない。
export class PromptSpot {
  private below: { target: string; until: number } | undefined
  reset() {
    this.below = undefined
  }
  top(
    at: { x: number; y: number },
    own: Body,
    nearby: readonly Body[],
    half: number,
    tall: number,
    height: number,
    now: number,
    target?: string,
  ) {
    const over = (y: number, p: Body, slack: number) =>
      Math.abs(at.x - p.x) < (p.foot - p.y) * 0.25 + half + slack && y < p.foot && y + tall > p.y
    const fits = (y: number) => y + tall <= height && !over(y, own, 4)
    const free = (y: number) => fits(y) && !nearby.some((p) => over(y, p, 0))
    const low = own.foot + 10
    let above = Math.max(8, own.y - tall - 6)
    for (const p of nearby)
      if (p.folk && over(above, p, 0)) above = Math.max(8, Math.min(above, p.y - tall - 6))
    const spots = [at.y, above, low]
    const best = spots.find(free) ?? spots.find(fits) ?? at.y
    if (target && best === low) this.below = { target, until: now + 0.42 }
    else if (this.below && this.below.target === target && now < this.below.until && free(low))
      return low
    else this.reset()
    return best
  }
}
const looming = (f: Foe) => f.dead === undefined && ['large', 'boss'].includes(foeOf(f.kind).size)
export class Hud {
  readonly root = el('div', 'hud')
  private prompt = el('div', 'prompt')
  private says = el('div', 'says')
  // 次に案内を見直す時刻。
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
  private lessonAfter = 0
  private quickKey = ''
  private quickUntil = 0
  private placeUntil = 0
  private spot = new PromptSpot()
  private promptKey = ''
  // 操作案内の位置を決めた時の寸法を使い、照準を置く時にもう一度測らずに済ませる。
  private box = { left: 0, right: 0, top: 0, bottom: 0 }
  covers(x: number, y: number) {
    if (this.prompt.style.display === 'none') return false
    const r = this.box
    return x > r.left - 60 && x < r.right + 60 && y > r.top - 40 && y < r.bottom + 40
  }
  private capKey = ''
  settings: Settings
  constructor(settings: Settings) {
    this.settings = settings
    this.reticle.append(this.tag)
    this.bar.setAttribute('aria-hidden', 'true')
    this.says.setAttribute('role', 'status')
    this.root.append(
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
    this.spot.reset()
    this.check = 0
    this.queue = []
    this.hint = undefined
    this.hintBox.classList.remove('on')
    this.placeBox.className = 'place'
    this.placeUntil = 0
    this.quick.classList.remove('on')
    this.quickUntil = 0
    this.quickKey = this.quickOf(g)
    this.rest = 0
    this.lessonAfter = 0
  }
  say(text: string, now: number, stopped?: string) {
    if (this.list.some((s) => s.e.textContent === text)) return
    const e = el('p', '', text)
    this.says.append(e)
    this.list.push({ e, until: now + 2.2 + text.length * 0.09, stopped })
    while (this.list.length > 3) this.list.shift()!.e.remove()
  }
  resume(act: string) {
    this.list = this.list.filter((s) => {
      if (s.stopped !== act) return true
      s.e.remove()
      return false
    })
  }
  place(name: string, now: number) {
    delete this.placeBox.dataset['side']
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
  did(g: Game, a: NonNullable<Hint['by']>[number]) {
    for (const h of hints)
      if (h.by?.includes(a) && !g.state.hints.includes(h.id)) {
        if (h.id === 'bleed' && !canTend(g)) continue
        if (this.hint?.h === h) this.hint.until = Math.min(this.hint.until, this.clock + 0.5)
        g.state.hints.push(h.id)
      }
  }
  keysChanged() {
    this.promptKey = ''
    delete this.quick.dataset['key']
    if (this.hint) this.hintBox.replaceChildren(this.write(this.hint.h.text))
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
  // 1コマごとの更新。at は、行動の対象の画面上の位置。
  frame(
    g: Game,
    now: number,
    offers: readonly Offer[],
    denied: Offer | undefined,
    pick: number,
    at: { x: number; y: number } | undefined,
    own: Body,
    nearby: readonly Body[],
    lines: readonly Line[],
    calm: boolean,
    pressed = false,
    boarded = false,
  ) {
    const { hero } = g.state
    // 掴まれている間は振りほどくキーを、時間のかかる行動の間はその名を、進み具合と一緒に頭の上へ出す。
    const caught = hero.held,
      choked = caught && g.foe(caught.by)?.kind === 'hand',
      { task } = hero,
      doing =
        !caught && task && task.act !== 'pick' && task.need > 8 && task.need <= 6000
          ? task
          : undefined
    // 取り付いた虫は小さくて見えにくいので、払い落とすまで操作を出しておく。
    const cling = !caught && !doing && hero.dead === undefined && clinging(g)
    if (caught || doing || cling) {
      offers = []
      denied = undefined
      at = { x: own.x, y: Math.max(8, own.y - 34) }
    }
    // 行動。
    // 狭い画面で頭上に五行を並べると、上の案内に届いてしまう。
    const most = !calm && pressed ? 1 : calm && innerHeight > 530 ? rows : fewer
    const key = caught
      ? `held/${choked}/${this.settings.keys.shove}`
      : cling
        ? 'cling'
        : doing
          ? `${doing.name}/${this.settings.keys.use}`
          : `${most}/${this.settings.keys.use}/${offers.map((o) => `${o.text}${o.why ?? ''}`).join('|')}/${pick}/${boarded}/${denied?.text}${denied?.why}`
    if (key !== this.promptKey) {
      this.promptKey = key
      const first = clamp(pick - most + 1, 0, Math.max(0, offers.length - most))
      this.prompt.replaceChildren(
        caught || cling
          ? el(
              'p',
              caught ? 'on mash' : 'on',
              el('kbd', '', keyName(this.settings.keys.shove)),
              choked
                ? '連打で首を絞める手を振りほどく'
                : caught
                  ? '連打で振りほどく'
                  : '血吸い虫を払い落とす',
            )
          : '',
        doing
          ? el(
              'p',
              '',
              doing.act === 'drive' ? this.write('振り下ろすまで待つ　{use}で中断') : doing.name,
            )
          : '',
        ...offers
          .slice(first, first + most)
          .map((o, i) =>
            i + first === pick && boarded
              ? el('p', 'on', '板を打った')
              : el(
                  'p',
                  `${i + first === pick ? 'on' : ''}${o.why ? ' no' : ''}`,
                  i + first === pick && el('kbd', '', keyName(this.settings.keys.use)),
                  o.text,
                  i + first === pick && o.why ? el('small', '', o.why) : undefined,
                ),
          ),
        denied ? el('div', 'no', denied.text, el('small', '', denied.why)) : '',
      )
      this.prompt.classList.toggle('many', most > 1 && offers.length > 1)
      // 出し切れない行動があることは、上下の矢印で示す。
      this.prompt.classList.toggle('above', first > 0)
      this.prompt.classList.toggle('below', first + most < offers.length)
    }
    this.prompt.style.display =
      (offers.length || denied || caught || doing || cling) && at ? '' : 'none'
    let x = at?.x ?? 0,
      top = at?.y ?? 0
    if (at) {
      // 文字を大きくしても、行の両端にあるキーと残り打数を画面内に収める。
      const width = this.prompt.offsetWidth,
        tall = this.prompt.offsetHeight,
        edge = Math.min(innerWidth / 2, Math.ceil(width / 2) + 4)
      x = Math.round(clamp(at.x, edge, innerWidth - edge))
      top = this.spot.top(
        { x, y: at.y },
        own,
        nearby,
        width / 2,
        tall,
        innerHeight,
        now,
        offers[pick]?.target,
      )
      top = Math.round(clamp(top, 8, Math.max(8, innerHeight - tall - 8)))
      const left = Math.round(x - width / 2)
      // 地名が一覧に重なる場合は、消えるまで空いた側に寄せておく。
      if (this.placeUntil && top < innerHeight * 0.33 && !this.placeBox.dataset['side'])
        this.placeBox.dataset['side'] = x < innerWidth / 2 ? 'right' : 'left'
      this.box.left = left
      this.box.right = left + width
      this.box.top = top
      this.box.bottom = top + tall
      this.prompt.style.transform = `translate(${left}px, ${top}px)`
    } else this.spot.reset()
    // 時間のかかる行動。途中で止められた行動は、続きがどこからかを出しておく。
    const next = offers[pick],
      kept = next?.time && lasting.has(next.act) ? heaved(g, next.target) / next.time : 0,
      done = caught
        ? 1 - caught.pull / caught.full
        : doing
          ? doing.t / doing.need
          : kept || undefined
    this.bar.style.display = done === undefined ? 'none' : ''
    if (done !== undefined) {
      this.fill.style.transform = `scaleX(${clamp(done)})`
      this.bar.style.transform = `translate(${x}px, ${Math.round(top - 8)}px)`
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
    // 槌を振るう間と、打った直後の変化を見る間は、急がない説明を後に回す。
    if (doing?.act === 'drive' || (next?.act === 'drive' && !next.why)) this.lessonAfter = now + 4
    const h = this.hint?.h
    if (
      (h?.id === 'choose' && offers.length < 2) ||
      (h?.id === 'shoot' && !canShoot(g)) ||
      (h?.id === 'bleed' && !canTend(g)) ||
      (h?.id === 'press' && !h.when?.(g)) ||
      (h?.lesson && now < this.lessonAfter)
    ) {
      this.hint = undefined
      this.hintBox.classList.remove('on')
    }
    // 倒れた後は、それまでの知らせを片付け、倒れた体だけを見せる。
    if (hero.dead !== undefined) {
      for (const v of this.list.splice(0)) v.e.remove()
      this.hint = undefined
      this.hintBox.classList.remove('on')
    } else if (caught) {
      // 操作できない間は、表示途中の案内を読んだことにしない。
      if (this.hint) {
        if (!this.hint.h.when) this.ask(g, this.hint.h.id)
        this.hint = undefined
        this.hintBox.classList.remove('on')
      }
      this.check = now + 0.5
    } else if (now >= this.check) {
      this.check = now + 0.5
      this.guide(g, now, calm, offers.length > 1)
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
  private guide(g: Game, now: number, calm: boolean, many: boolean) {
    this.clock = now
    // 大きな敵がいる間は、頭や振り上げた腕に案内を重ねない。
    this.hintBox.classList.toggle('aside', g.active.some(looming))
    if (this.hint) {
      const { h, until } = this.hint
      // 敵が迫った時と、今の状況に合う案内が来た時は、急がない案内を下げて、後で出し直す。
      if ((!calm && h.quiet) || (h.lesson && urgent(nextHint(g, calm, this.queue)))) {
        // 読めるだけの時間が経っていたら、繰り返さない。
        if (!h.by && until - now < (h.long ?? 7) - 4) g.state.hints.push(h.id)
        this.hint = undefined
        this.hintBox.classList.remove('on')
        return
      }
      if (now < until) return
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
    const asked = many ? [...this.queue, 'choose'] : this.queue
    const next = nextHint(g, calm, asked, now > this.rest)
    if (!next || (next.lesson && now < this.lessonAfter)) return
    this.queue = this.queue.filter((id) => id !== next.id)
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
