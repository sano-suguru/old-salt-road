import { button, el } from '../dom.ts'

// 一枚の短い画面。止めている時、確かめる時、死んだ時、結末に使う。
export type Choice = { text: string; run: () => void; main?: boolean; off?: string | false }
export function plainPanel(
  title: string,
  lines: readonly string[],
  choices: readonly Choice[],
  cls = '',
) {
  return el(
    'div',
    `panel small ${cls}`,
    title && el('h2', '', title),
    ...lines.map((t) => el('p', '', t)),
    el('nav', '', ...choices.map((c) => button(c.text, c.run, c.main ? 'main' : '', c.off))),
  )
}
// 結末の文章。一行ずつ現れる。
export function endingPanel(lines: readonly string[], choices: readonly Choice[]) {
  const body = el('div', 'verse scroll')
  lines.forEach((t, i) => {
    const p = el('p', '', t)
    p.style.animationDelay = `${1.2 + i * 2.1}s`
    body.append(p)
  })
  const nav = el(
    'nav',
    '',
    ...choices.map((c) => button(c.text, c.run, c.main ? 'main' : '', c.off)),
  )
  nav.style.animationDelay = `${1.2 + lines.length * 2.1}s`
  const root = el('div', 'ending', body, nav)
  // 待たずに読みたい時は、どこかを押すと全部出る。
  root.addEventListener('pointerdown', () => root.classList.add('all'))
  return root
}
