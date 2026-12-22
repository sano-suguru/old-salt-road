import design from '../../data/design.json'
import { region, type Pos } from '../game/model'
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', style = '') {
  const e = document.createElement(tag)
  e.textContent = text
  e.className = style
  return e
}
export const row = (...children: HTMLElement[]) => {
  const d = element('div', '', 'row')
  d.append(...children)
  return d
}
export function button(name: string, fn: (e: MouseEvent) => void, style = '') {
  const b = element('button', name, style)
  b.ariaLabel = name
  b.addEventListener('click', (e) => {
    b.blur()
    fn(e)
  })
  return b
}
export function clock(time: number) {
  return Math.floor(time / 86400) + 1 + '日目　' + n((time / 3600) % 24) + ':' + n((time / 60) % 60)
}
export function area(p: Pos) {
  const r = design.regions.find((s) => s.id === region(p))!
  return p.floor < 0 ? r.underground : r.name
}
export const menu = document.querySelector<HTMLElement>('#menu')!
export function panel(name: string, back?: () => void, style = '') {
  const d = element('div', '', 'panel ' + style)
  const head = row(element('h2', name))
  if (back) head.append(button('戻る', back, 'minor'))
  head.classList.add('top')
  d.append(head)
  menu.replaceChildren(d)
  return d
}
export const kg = (grams: number) => Number((grams / 1000).toFixed(2)) + ' kg'

const n = (t: number) => Math.floor(t).toString().padStart(2, '0')
