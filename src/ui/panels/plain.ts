import type { Ending } from '../../sim/story.ts'
import { button, el } from '../dom.ts'

// 一時停止、確認、エラーの画面。
export type Choice = { text: string; run: () => void; main?: boolean; off?: string | false }
export function plainPanel(
  title: string,
  lines: readonly string[],
  choices: readonly Choice[],
  cls = 'notice',
) {
  const root = el(
    'div',
    `panel small ${cls}`,
    title && el('h2', '', title),
    ...lines.map((t) => el('p', '', t)),
    el('nav', '', ...choices.map((c) => button(c.text, c.run, c.main ? 'main' : '', c.off))),
  )
  if (cls === 'notice') {
    root.setAttribute('role', 'alertdialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-label', title)
    root.setAttribute('aria-description', lines.join('　'))
  }
  return root
}
export function landscape(region: string) {
  const scene = el('img', region)
  scene.alt = ''
  scene.src = new URL(`../pause/${region}.png`, import.meta.url).href
  return scene
}
export function pausePanel(region: string, warning: HTMLElement, choices: readonly Choice[]) {
  const panel = plainPanel('一時停止', [], choices, 'pause')
  panel.querySelector('h2')!.after(warning)
  panel.prepend(landscape(region))
  return panel
}
// 心臓の前の選択。心臓を見せたまま、下の字幕に、選んでいる物の結果を出す。
export function fatePanel(choices: readonly (Choice & { after: string })[]) {
  const then = el('p', 'then', choices[0]!.after)
  then.setAttribute('role', 'status')
  let on: HTMLElement | undefined
  const nav = el(
    'nav',
    '',
    ...choices.map((c) => {
      const b = button(c.text, c.run),
        tell = () => {
          if (then.textContent === c.after) return
          then.textContent = c.after
          then.getAnimations().forEach((a) => {
            a.cancel()
            a.play()
          })
        }
      b.setAttribute('aria-description', c.after)
      b.addEventListener('focus', () => {
        on = b
        tell()
      })
      // 開いた時にたまたま下にあったマウスでは変えず、動かした時だけ選び直す。
      b.addEventListener('pointermove', () => b.focus({ preventScroll: true }))
      return b
    }),
  )
  // 余白を押しても選択を外さず、印と説明と決定キーの先をいつも同じにする。
  nav.addEventListener('focusout', (e) => {
    if (!e.relatedTarget) requestAnimationFrame(() => on?.focus({ preventScroll: true }))
  })
  return el('div', 'fate', then, nav)
}
// 結末。絵をゆっくり見せながら、下の字幕に一文ずつ出す。押すと次の文へ進む。
// 絵と音は、同じ名前で用意してある。
export const finales = {
  stop: 'endStop',
  wake: 'endWake',
  guard: 'endGuard',
} as const satisfies Record<Ending, string>
export function endingPanel(e: Ending, lines: readonly string[], choices: readonly Choice[]) {
  const sight = el('img', `sight ${e}`),
    verse = el('p', 'verse'),
    nav = el('nav', '', ...choices.map((c) => button(c.text, c.run, c.main ? 'main' : '', c.off))),
    root = el('div', 'ending', sight, verse, nav)
  sight.src = `${import.meta.env.BASE_URL}packs/${finales[e]}.png`
  sight.alt = ''
  verse.setAttribute('role', 'status')
  nav.hidden = true
  let at = -1,
    wait = 0,
    shown = 0
  const done = () => at >= lines.length - 1
  const next = () => {
    clearTimeout(wait)
    if (done()) return
    const text = lines[++at]!
    // 二文が一行に収まらない時は、まず句点で分ける。
    verse.replaceChildren(...text.split(/(?<=。)/).map((part) => el('span', '', part)))
    if (done()) {
      nav.hidden = false
      shown = performance.now()
      nav.querySelector('button')?.focus({ preventScroll: true })
    } else wait = window.setTimeout(next, 2200 + text.length * 95)
  }
  wait = window.setTimeout(next, 5000)
  root.addEventListener('pointerdown', next)
  return {
    root,
    key: (k: KeyboardEvent) => {
      if (!['Enter', 'Space', 'KeyE'].includes(k.code)) return false
      // 文を送っていた手の続きで、最後の選択まで決めさせない。
      if (done()) return k.repeat || performance.now() - shown < 900
      if (!k.repeat) next()
      return true
    },
  }
}
