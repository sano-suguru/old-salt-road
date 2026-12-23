import { button, element, panel, row } from './dom'
const defaults: Record<string, string> = {
  KeyW: '上',
  KeyS: '下',
  KeyA: '左',
  KeyD: '右',
  ShiftLeft: '走る',
  KeyC: 'しゃがむ',
  KeyV: '戸の隙間を覗く',
  Space: '押し返す',
  KeyR: '持ち替え',
  KeyE: '調べる',
  KeyQ: '左回転',
  KeyF: '右回転',
  Tab: '持ち物',
  KeyB: '建築',
  KeyM: '地図',
  AltLeft: '床を狙う',
  Digit1: 'ショートカット1',
  Digit2: 'ショートカット2',
  Digit3: 'ショートカット3',
  Digit4: 'ショートカット4',
}
export const settings = {
  scale: 100,
  low: false,
  blood: true,
  flash: true,
  shake: true,
  toggle: false,
  captions: false,
  // 攻撃の届く範囲を地面に描く。標準では体の動きと音だけで伝える。
  ranges: false,
  hints: true,
  replay: false,
  seen: [] as string[],
  // 視界の角度と暗部の明るさ。0が標準。
  wider: 0,
  bright: 0,
  effects: 65,
  ambient: 30,
  keys: {} as Record<string, string>,
}
function bindable(code: string) {
  return !!code && !/^(Escape|Control|Meta|Unidentified|Fn|Power)/.test(code)
}
try {
  const saved = JSON.parse(localStorage.getItem('road-settings') ?? '{}')
  // 以前割り当てられた、ブラウザ操作と競合するキーは次の起動時に戻す。
  for (const key of [
    'low',
    'blood',
    'flash',
    'shake',
    'toggle',
    'captions',
    'ranges',
    'hints',
    'replay',
  ] as const)
    if (typeof saved?.[key] === 'boolean') settings[key] = saved[key]
  for (const key of ['scale', 'effects', 'ambient'] as const) {
    const v = saved?.[key]
    if (
      Number.isInteger(v) &&
      v >= (key === 'scale' ? 75 : 0) &&
      v <= (key === 'scale' ? 150 : 100)
    )
      settings[key] = v
  }
  for (const key of ['wider', 'bright'] as const) {
    const v = saved?.[key]
    if (Number.isInteger(v) && v >= 0 && v <= 3) settings[key] = v
  }
  if (Array.isArray(saved?.seen))
    settings.seen = saved.seen.filter((s: unknown) => typeof s === 'string')
  const active = Object.keys(defaults)
  const bindings = active.map((k) => saved?.keys?.[k] ?? k)
  if (
    bindings.every((v) => typeof v === 'string' && bindable(v)) &&
    new Set(bindings).size === active.length
  ) {
    for (const [i, k] of active.entries()) if (bindings[i] !== k) settings.keys[k] = bindings[i]
  }
} catch {
  /* 保存領域なしでも表題を表示する */
}
export function persist() {
  document.documentElement.style.fontSize = settings.scale + '%'
  try {
    localStorage.setItem('road-settings', JSON.stringify(settings))
  } catch {
    /* 現在のタブで有効 */
  }
}
const ways: Record<string, string> = { Up: '上', Down: '下', Left: '左', Right: '右' }
export const keyName = (code: string) =>
  (settings.keys[code] ?? code)
    .replace(/^Key|^Digit/, '')
    .replace(/^Arrow(Up|Down|Left|Right)$/, (_match, way: string) => ways[way]! + '矢印')
    .replace(/^(Shift|Alt)Left$/, '左$1')
    .replace(/^(Shift|Alt)Right$/, '右$1')
export const binding = (code: string) =>
  Object.keys(defaults).find((k) => (settings.keys[k] ?? k) === code)
export function options(back: () => void) {
  const d = panel('設定', back, 'settings')
  for (const [k, title] of [
    ['scale', '表示倍率'],
    ['effects', '効果音'],
    ['ambient', '環境音'],
  ] as const) {
    const slider = element('input'),
      txt = element('span')
    slider.type = 'range'
    slider.min = k === 'scale' ? '75' : '0'
    slider.max = k === 'scale' ? '150' : '100'
    slider.step = '5'
    slider.value = String(settings[k])
    slider.ariaLabel = title
    txt.textContent = slider.value + ' %'
    slider.addEventListener('input', () => {
      settings[k] = Number(slider.value)
      txt.textContent = slider.value + ' %'
      persist()
    })
    d.append(row(element('label', title), slider, txt))
  }
  for (const [k, title] of [
    ['wider', '視界の広さ'],
    ['bright', '暗い所の明るさ'],
  ] as const) {
    const names = ['標準', '一段広げる', '二段広げる', '最大']
    if (k === 'bright') names.splice(1, 2, '一段上げる', '二段上げる')
    const slider = element('input'),
      txt = element('span', names[settings[k]])
    slider.type = 'range'
    slider.min = '0'
    slider.max = '3'
    slider.value = String(settings[k])
    slider.ariaLabel = title
    slider.addEventListener('input', () => {
      settings[k] = Number(slider.value)
      txt.textContent = names[settings[k]]!
      persist()
    })
    d.append(row(element('label', title), slider, txt))
  }
  const group = element('div', '', 'choices')
  for (const [k, title] of [
    ['low', '軽量描画'],
    ['shake', '揺れ'],
    ['flash', '点滅'],
    ['blood', '血痕'],
    ['toggle', '長押しを切替に'],
    ['captions', '音の字幕'],
    ['ranges', '攻撃の範囲'],
    ['hints', '操作案内'],
  ] as const) {
    const text = () => title + '　' + (settings[k] ? '入' : '切')
    const b = button(text(), () => {
      settings[k] = !settings[k]
      persist()
      b.ariaLabel = b.textContent = text()
    })
    group.append(b)
  }
  group.append(
    button('操作案内をもう一度表示', () => {
      settings.hints = true
      settings.seen = []
      settings.replay = true
      persist()
      options(back)
    }),
  )
  d.append(
    group,
    element('h3', 'キー割り当て'),
    element('p', '左で攻撃、右で防御・照準。ホイールで倍率を変更。'),
  )
  const keys = element('div', '', 'choices')
  for (const [code, title] of Object.entries(defaults)) {
    const b = button(title + '　' + keyName(code), () => {
      if (b.nextElementSibling?.matches('small.red')) b.nextElementSibling.remove()
      b.ariaLabel = b.textContent = 'キーを押す'
      const cancel = new AbortController()
      window.addEventListener(
        'pointerdown',
        () => {
          cancel.abort()
          b.ariaLabel = b.textContent = title + '　' + keyName(code)
        },
        { once: true, capture: true, signal: cancel.signal },
      )
      window.addEventListener(
        'keydown',
        (e) => {
          cancel.abort()
          if (!d.isConnected) return
          e.preventDefault()
          e.stopImmediatePropagation()
          if (e.code !== 'Escape') {
            if (!bindable(e.code) || e.ctrlKey || e.metaKey) {
              b.ariaLabel = b.textContent = title + '　' + keyName(code)
              b.insertAdjacentElement(
                'afterend',
                element('small', 'このキーは使えません。別のキーを選んでください。', 'red'),
              )
              return
            }
            const old = binding(e.code)
            if (old) settings.keys[old] = settings.keys[code] ?? code
            settings.keys[code] = e.code
            persist()
          }
          options(back)
        },
        { once: true, capture: true, signal: cancel.signal },
      )
    })
    keys.append(b)
  }
  d.append(
    keys,
    button(
      '標準のキーに戻す',
      () => {
        settings.keys = {}
        persist()
        options(back)
      },
      'minor',
    ),
  )
}
