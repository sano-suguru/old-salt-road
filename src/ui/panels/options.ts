import { actions, keyName, type Action, type GuidePage, type Settings } from '../../app/settings.ts'
import { entriesOf, keysOf } from '../../core/keys.ts'
import { button, el } from '../dom.ts'

// 設定。変えた値はすぐに効き、端末に覚える。
type Num = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]
type Bool = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]
export type OptionsView = { tab: 'screen' | 'sound' | 'keys'; wait?: Action }
const percent = (v: number) => (v === 0 ? 'なし' : `${Math.round(v * 100)}`)
export const fullscreenLabel = () =>
  document.fullscreenElement ? 'ウィンドウに戻す' : '全画面にする'
export function optionsPanel(
  s: Settings,
  view: OptionsView,
  changed: () => void,
  redraw: () => void,
  fullscreen: () => void,
  close: () => void,
) {
  const range = (
    k: Num,
    name: string,
    lo: number,
    hi: number,
    step: number,
    say: (v: number) => string,
  ) => {
    const out = el('output', '', say(s[k]))
    const i = el('input')
    i.type = 'range'
    i.min = String(lo)
    i.max = String(hi)
    i.step = String(step)
    i.value = String(s[k])
    i.setAttribute('aria-label', name)
    const fill = () => i.style.setProperty('--fill', `${(100 * (s[k] - lo)) / (hi - lo)}%`)
    fill()
    i.addEventListener('input', () => {
      s[k] = Number(i.value)
      fill()
      out.textContent = say(s[k])
      changed()
    })
    return el('label', 'option', el('span', '', name), i, out)
  }
  const flip = (k: Bool, name: string, text: readonly [string, string], note = '') => {
    const b = button(
      text[Number(s[k])],
      () => {
        s[k] = !s[k]
        changed()
        redraw()
      },
      s[k] ? 'on' : '',
    )
    b.setAttribute('aria-label', `${name}　${text[Number(s[k])]}`)
    return el('div', 'option', el('span', '', name, note && el('small', '', note)), b)
  }
  const body = el('div', 'options scroll')
  if (view.tab === 'screen')
    body.append(
      el(
        'div',
        'option',
        el('span', '', '表示モード', document.fullscreenEnabled && el('small', '', 'Alt + Enter')),
        button(
          fullscreenLabel(),
          fullscreen,
          'fullscreen',
          !document.fullscreenEnabled && 'この環境では使えない',
        ),
      ),
      flip('integer', '画面の拡大', ['画面に合わせる', '整数倍']),
      range('bright', '明るさ', 0.7, 1.8, 0.1, (v) =>
        v === 1 ? '標準' : `${Math.round(v * 100)}`,
      ),
      range('ui', '文字と枠の大きさ', 0.8, 2, 0.2, (v) =>
        v === 1 ? '標準' : `${Math.round(v * 100)}`,
      ),
      range('flash', '点滅', 0, 1, 0.25, percent),
      range('shake', '画面の揺れ', 0, 1, 0.25, percent),
      flip('gore', '血と傷の見え方', ['控えめ', '標準'], '控えめにしても、敵の状態は見分けられる'),
      range('wide', '敵の姿が見える角度', 120, 360, 30, (v) =>
        v === 120 ? '標準' : v === 360 ? '全周' : `${v}度`,
      ),
      flip('outline', '構えた敵の輪郭', ['そのまま', '光らせる']),
      flip('light', '描画', ['標準', '軽量'], '軽量では、雨や灰の粒、日差しの帯、光のにじみを省く'),
    )
  if (view.tab === 'sound')
    body.append(
      range('master', '全体の音量', 0, 1, 0.05, percent),
      range('effects', '物音と声', 0, 1, 0.05, percent),
      range('ambience', '風と環境の音', 0, 1, 0.05, percent),
      flip('mono', '左右の聞こえ方', ['左右で分ける', '両耳に同じ音']),
      flip('captions', '音の字幕', ['表示しない', '表示する'], '音の種類と方向を文字で示す'),
    )
  if (view.tab === 'keys') {
    body.append(flip('hold', 'しゃがみ方', ['押している間', '押すたびに切り替え']))
    for (const [a, [name]] of entriesOf(actions)) {
      const same = keysOf(actions).some((b) => b !== a && s.keys[b] === s.keys[a])
      const b = button(
        view.wait === a ? 'キーを押す' : keyName(s.keys[a]),
        () => {
          view.wait = a
          redraw()
        },
        `key${view.wait === a ? ' on' : ''}${same ? ' warn' : ''}`,
      )
      b.setAttribute('aria-label', `${name}　${keyName(s.keys[a])}`)
      body.append(
        el(
          'div',
          'option',
          el('span', '', name, same && el('small', '', 'ほかの操作と重なっている')),
          b,
        ),
      )
    }
    body.append(
      button('キーを初めの設定に戻す', () => {
        for (const [a, v] of entriesOf(actions)) s.keys[a] = v[1]
        changed()
        redraw()
      }),
    )
  }
  const tab = (id: OptionsView['tab'], name: string) =>
    menuTab(name, view.tab === id, () => {
      view.tab = id
      delete view.wait
      redraw()
    })
  return menu(
    'options',
    '設定',
    [tab('screen', '画面'), tab('sound', '音'), tab('keys', '操作')],
    body,
    close,
  )
}

function menuTab(name: string, active: boolean, run: () => void) {
  const tab = button(name, run, active ? 'tab on' : 'tab')
  tab.setAttribute('aria-pressed', String(active))
  return tab
}

function menu(
  cls: string,
  title: string,
  tabs: HTMLButtonElement[],
  body: HTMLElement,
  close: () => void,
) {
  return el(
    'div',
    `panel menu ${cls}`,
    el('h2', 'heading', title),
    el('header', '', ...tabs),
    body,
    button('閉じる', close, 'plain'),
  )
}

export function guidePanel(pages: GuidePage[], close: () => void) {
  const list = el('div', 'guide scroll')
  const tabs = pages.map((page, i) => menuTab(page.title, i === 0, () => show(page)))
  function show(page: GuidePage) {
    tabs.forEach((tab, i) => {
      const active = pages[i] === page
      tab.classList.toggle('on', active)
      tab.setAttribute('aria-pressed', String(active))
    })
    list.replaceChildren()
    for (const [keys, action] of page.rows) {
      const [name, ...note] = action.split('。')
      list.append(
        el(
          'div',
          'command',
          el('span', '', name, note.length > 0 && el('small', '', note.join('。'))),
          el('span', 'marks', ...keys.split(' ').map((key) => el('kbd', '', key))),
        ),
      )
    }
    list.scrollTop = 0
  }
  show(pages[0]!)
  return menu('controls', '操作の一覧', tabs, list, close)
}

// 左右で分かれた値とスライダーを、横位置にかかわらず上から順にたどる。
export function menuKey(e: KeyboardEvent, root: HTMLElement) {
  const up = e.code === 'ArrowUp' || e.code === 'KeyW'
  if (!up && e.code !== 'ArrowDown' && e.code !== 'KeyS') return false
  const dy = up ? -1 : 1
  const list = root.querySelector<HTMLElement>('.scroll')!
  if (list.classList.contains('guide')) {
    const before = list.scrollTop
    list.scrollBy(0, dy * list.clientHeight * 0.65)
    if (list.scrollTop !== before) return true
  }
  const order = [
    root.querySelector<HTMLElement>('.tab.on')!,
    ...list.querySelectorAll<HTMLElement>('input,button'),
    root.querySelector<HTMLElement>('.plain')!,
  ]
  const active = document.activeElement
  const index = active?.matches('.tab') ? 0 : order.findIndex((item) => item === active)
  if (index < 0) return false
  const next = order[(index + dy + order.length) % order.length]!
  next.focus()
  next.scrollIntoView({ block: 'nearest' })
  return true
}
