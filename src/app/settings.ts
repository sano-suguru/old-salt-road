import { has, isRecord, keysOf, tableOf } from '../core/keys.ts'

// 設定。端末ごとに覚える。読めない値は初めの値へ戻す。
export const actions = {
  up: ['上へ歩く', 'KeyW'],
  left: ['左へ歩く', 'KeyA'],
  down: ['下へ歩く', 'KeyS'],
  right: ['右へ歩く', 'KeyD'],
  run: ['走る', 'ShiftLeft'],
  crouch: ['しゃがむ', 'KeyC'],
  dodge: ['避ける', 'Space'],
  shove: ['押し返す', 'KeyF'],
  heavy: ['重い一撃', 'KeyV'],
  use: ['調べる・使う', 'KeyE'],
  swap: ['武器を持ち替える', 'KeyQ'],
  light: ['灯りをつける・消す', 'KeyL'],
  ground: ['灯りを地面に置く', 'KeyG'],
  hook: ['鉤を投げる', 'KeyH'],
  mimic: ['死者の真似をする', 'KeyX'],
  quick1: ['ショートカット1', 'Digit1'],
  quick2: ['ショートカット2', 'Digit2'],
  quick3: ['ショートカット3', 'Digit3'],
  quick4: ['ショートカット4', 'Digit4'],
  bag: ['持ち物', 'Tab'],
  make: ['作る', 'KeyT'],
  build: ['建てる', 'KeyB'],
  map: ['地図', 'KeyM'],
  turnLeft: ['画面を左へ回す', 'KeyZ'],
  turnRight: ['画面を右へ回す', 'KeyR'],
  zoomIn: ['画面を拡大する', 'Equal'],
  zoomOut: ['画面を縮小する', 'Minus'],
} as const satisfies Record<string, readonly [string, string]>
export type Action = keyof typeof actions
export type Settings = {
  keys: Record<Action, string>
  ui: number
  bright: number
  master: number
  effects: number
  ambience: number
  mono: boolean
  captions: boolean
  flash: number
  shake: number
  gore: boolean
  wide: number
  ranges: boolean
  light: boolean
  hold: boolean
}
const plain = (): Settings => ({
  keys: tableOf(keysOf(actions), (k) => actions[k][1]),
  ui: 1,
  bright: 1,
  master: 0.8,
  effects: 1,
  ambience: 0.8,
  mono: false,
  captions: false,
  flash: 1,
  shake: 1,
  gore: true,
  wide: 120,
  ranges: false,
  light: false,
  hold: true,
})
const key = 'herzgrab/settings'
const limits: Partial<Record<keyof Settings, readonly [number, number]>> = {
  ui: [0.8, 2],
  bright: [0.7, 1.8],
  master: [0, 1],
  effects: [0, 1],
  ambience: [0, 1],
  flash: [0, 1],
  shake: [0, 1],
  wide: [120, 360],
}
export function loadSettings(): Settings {
  const out = plain()
  try {
    const old: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (!isRecord(old)) return out
    for (const [k, v] of Object.entries(old)) {
      if (!has(out, k)) continue
      const limit = limits[k]
      if (limit && typeof v === 'number')
        Object.assign(out, { [k]: Math.min(limit[1], Math.max(limit[0], v)) })
      else if (typeof v === 'boolean' && typeof out[k] === 'boolean') Object.assign(out, { [k]: v })
    }
    const codes = old['keys']
    if (!isRecord(codes)) return out
    for (const k of keysOf(actions)) {
      const code = codes[k]
      if (typeof code === 'string') out.keys[k] = code
    }
  } catch {
    // 読めない設定は使わない。
  }
  return out
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
  } catch {
    // 保存できなくても、この回の設定は使える。
  }
}
const names: Record<string, string> = {
  Space: 'Space',
  Tab: 'Tab',
  ShiftLeft: '左Shift',
  ShiftRight: '右Shift',
  ControlLeft: '左Ctrl',
  ControlRight: '右Ctrl',
  AltLeft: '左Alt',
  AltRight: '右Alt',
  Equal: '+',
  Minus: '-',
  Enter: 'Enter',
  ArrowUp: '上矢印',
  ArrowDown: '下矢印',
  ArrowLeft: '左矢印',
  ArrowRight: '右矢印',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backquote: '`',
}
export const keyName = (code: string) =>
  names[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'テンキー')
