// 画面の部品を作る小さな道具。
type Kid = Node | string | undefined | false | null
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  ...kids: Kid[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  for (const k of kids) if (k) e.append(k)
  return e
}
export function button(text: Kid, run: () => void, cls = '', off?: string | false) {
  const b = el('button', cls, text)
  b.type = 'button'
  if (off) {
    b.setAttribute('aria-disabled', 'true')
    b.append(el('small', 'why', off))
  }
  b.addEventListener('click', () => {
    if (!off) run()
  })
  return b
}
// 矢印と WASD で、いちばん近い項目へ移る。
export function roam(root: HTMLElement, dx: number, dy: number) {
  const all = [
    ...root.querySelectorAll<HTMLElement>('button, input, select, [tabindex="0"]'),
  ].filter((e) => e.offsetParent !== null && !('disabled' in e && e.disabled))
  const now = document.activeElement
  if (!(now instanceof HTMLElement) || !all.includes(now)) {
    all[0]?.focus()
    return
  }
  const a = now.getBoundingClientRect(),
    ax = a.left + a.width / 2,
    ay = a.top + a.height / 2
  // 収納と交換では、左右は品物の一覧の間を移る。下の決定ボタンへは上下で進む。
  const list = now.closest('.cols.even .list')
  let best: HTMLElement | undefined,
    score = Infinity
  for (const e of all) {
    if (e === now) continue
    if (dx && list && !e.closest('.cols.even .list')) continue
    const b = e.getBoundingClientRect(),
      x = b.left + b.width / 2 - ax,
      y = b.top + b.height / 2 - ay
    const along = x * dx + y * dy,
      across = Math.abs(x * dy) + Math.abs(y * dx)
    if (along < 4) continue
    const s = along + across * 2.4
    if (s < score) {
      score = s
      best = e
    }
  }
  // 端まで来たら、反対の端へ回る。
  if (!best && dy) {
    const at = (e: HTMLElement) => {
      const b = e.getBoundingClientRect()
      return (b.top + b.height / 2) * dy + Math.abs(b.left + b.width / 2 - ax) * 0.01
    }
    best = all.filter((e) => e !== now).toSorted((p, q) => at(p) - at(q))[0]
  }
  best?.focus()
  best?.scrollIntoView({ block: 'nearest' })
}

const pages: Partial<Record<string, number>> = { PageDown: 0.8, PageUp: -0.8 }
// 地図のボタンは横一列なので、上下は文を読み進めるのに使う。
const lines: typeof pages = { ArrowDown: 0.4, KeyS: 0.4, ArrowUp: -0.4, KeyW: -0.4 }
export function scrollPaper(e: KeyboardEvent, root: HTMLElement) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return false
  const text = root.querySelector('.paper, .instructions, .lines, .words')
  if (!text) return false
  const long = text.matches('.words') && text.scrollHeight > text.clientHeight
  const step = pages[e.code] ?? (long && lines[e.code])
  if (!step) return false
  text.scrollBy(0, step * text.clientHeight)
  return true
}
