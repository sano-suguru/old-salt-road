import { el, roam } from './dom.ts'

// 重ねて開く画面。上の一枚だけが操作を受ける。開いている間、世界は止まる。
export type Screen = {
  name: string
  root: HTMLElement
  // Esc で閉じるか。閉じられない画面では back を省く。
  back?: () => void
  key?: (e: KeyboardEvent, root: HTMLElement) => boolean
  // 開いたり内容が変わったりした時に、最初に選ぶ所。
  first?: string
}
export class Screens {
  readonly layer: HTMLElement
  private stack: Screen[] = []
  onchange: () => void = () => {}
  onsound: (name: 'open' | 'close' | 'choose') => void = () => {}
  constructor(layer: HTMLElement) {
    this.layer = layer
    addEventListener('keydown', (e) => this.key(e))
    // 画面の大きさが変わったら、書き直す前の位置に留めた枠も収め直す。
    addEventListener('resize', () => {
      for (const { root } of this.stack) {
        root.style.alignSelf = ''
        root.style.marginTop = ''
      }
    })
    // 直前に使った入力の側だけを光らせ、キーで選んだ所とマウスの下を取り違えさせない。
    const by = (way: 'keys' | 'mouse') => (layer.dataset['by'] = way)
    by('keys')
    layer.addEventListener('pointermove', () => by('mouse'))
    addEventListener('keydown', () => by('keys'), true)
    layer.addEventListener('click', (e) => {
      const b = e.target instanceof Element && e.target.closest('button')
      if (b && !b.hasAttribute('aria-disabled')) this.onsound('choose')
    })
  }
  get top() {
    return this.stack.at(-1)
  }
  get open() {
    return this.stack.length > 0
  }
  has(name: string) {
    return this.stack.some((s) => s.name === name)
  }
  push(s: Screen) {
    const at = el('section', `screen ${s.name}`, s.root)
    at.dataset['screen'] = s.name
    this.top?.root.parentElement?.setAttribute('inert', '')
    this.stack.push(s)
    this.layer.append(at)
    this.focus(s)
    this.onsound('open')
    this.onchange()
  }
  private focus(s: Screen) {
    // 見出しの「閉じる」や「戻る」は、ほかに選べる物がない時だけ初めに選ぶ。
    const e =
      (s.first && s.root.querySelector<HTMLElement>(s.first)) ||
      s.root.querySelector<HTMLElement>(':is(button:not([aria-disabled]), input):not(header *)') ||
      s.root.querySelector<HTMLElement>('.tab.on') ||
      s.root.querySelector<HTMLElement>('button:not([aria-disabled])')
    e?.focus({ preventScroll: true })
  }
  // 選んでいた位置を保ったまま、中身を入れ替える。fresh なら初めの位置を選び直す。
  swap(name: string, root: HTMLElement, fresh = false) {
    const s = this.stack.find((v) => v.name === name)
    if (!s) return
    const all = [...s.root.querySelectorAll<HTMLElement>('button, input')],
      at = all.findIndex((e) => e === document.activeElement)
    const scrolls = [...s.root.querySelectorAll('.scroll')].map((e) => e.scrollTop)
    // 行が増減しても上の縁を動かさず、続けて押すボタンが指の下から逃げないようにする。
    const { top: edge } = s.root.getBoundingClientRect(),
      from = s.root.parentElement!.getBoundingClientRect()
    s.root.replaceWith(root)
    s.root = root
    if (!fresh && root.matches('.panel:not(.talk)')) {
      const pad = parseFloat(getComputedStyle(root.parentElement!).paddingTop),
        room = from.height - pad * 2 - root.offsetHeight
      root.style.alignSelf = 'start'
      root.style.marginTop = `${Math.max(0, Math.min(edge - from.top - pad, room))}px`
    }
    if (!fresh) root.querySelectorAll('.scroll').forEach((e, i) => (e.scrollTop = scrolls[i] ?? 0))
    if (s !== this.top) return
    if (fresh) {
      this.focus(s)
      return
    }
    const next = [...root.querySelectorAll<HTMLElement>('button, input')]
    if (at >= 0) next[Math.min(at, next.length - 1)]?.focus({ preventScroll: true })
  }
  pop(name?: string) {
    if (name && this.top?.name !== name) return
    const s = this.stack.pop()
    if (!s) return
    s.root.parentElement?.remove()
    const { top } = this
    top?.root.parentElement?.removeAttribute('inert')
    if (top) this.focus(top)
    this.onsound('close')
    this.onchange()
  }
  clear() {
    if (!this.stack.length) return
    for (const s of this.stack) s.root.parentElement?.remove()
    this.stack = []
    this.onchange()
  }
  private key(e: KeyboardEvent) {
    const { top } = this
    if (!top) return
    // 何もない所を押して選択が外れていても、キーで続けられるようにする。
    if (!top.root.contains(document.activeElement)) this.focus(top)
    if (top.key?.(e, top.root)) {
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) top.back?.()
      return
    }
    const typing = e.target instanceof HTMLInputElement && e.target.type !== 'checkbox'
    const slide = typing && e.target.type === 'range'
    const way = (
      {
        ArrowUp: [0, -1],
        KeyW: [0, -1],
        ArrowDown: [0, 1],
        KeyS: [0, 1],
        ArrowLeft: [-1, 0],
        KeyA: [-1, 0],
        ArrowRight: [1, 0],
        KeyD: [1, 0],
      } as Record<string, [number, number]>
    )[e.code]
    if (!way || (typing && !slide) || (slide && way[0])) return
    e.preventDefault()
    roam(top.root, way[0], way[1])
  }
}
