import { keysOf } from '../../src/core/keys.ts'
import { actions, keyName } from '../../src/app/settings.ts'

// 試遊の担当が送る命令。例: hold W+D 1.5, key E
export type Step =
  | { do: 'key'; codes: string[] }
  | { do: 'hold'; codes: string[]; seconds: number }
  | { do: 'mouse'; x: number; y: number }
  | { do: 'click'; button: 'left' | 'right'; seconds: number }
  | { do: 'wheel'; by: number }
  | { do: 'wait'; seconds: number }
export const view = { width: 1280, height: 720 }
// 一度に長く進めると、途中で起きたことに反応できない。
const longest = 10
// 割り当てのあるキーと、画面の中で使うキー。
const spare = ['Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const codes = new Map(
  [...keysOf(actions).map((a) => actions[a][1]), ...spare].map((c) => [
    keyName(c).toLowerCase(),
    c,
  ]),
)
// 画面の表示と違っても、キーボードの刻印どおりに書かれたら通す。
for (const [name, code] of [
  ['shift', 'ShiftLeft'],
  ['esc', 'Escape'],
] as const)
  codes.set(name, code)

function press(text = '') {
  // 「+」はつなぐ記号と同じなので、それだけなら拡大のキーと見なす。
  const names = text === '+' ? ['+'] : text.split('+')
  return names.map((name) => {
    const code = codes.get(name.toLowerCase())
    if (!code) throw Error(`知らないキーです: ${name}`)
    return code
  })
}
function time(text: string | undefined, usual: number) {
  const s = text === undefined ? usual : Number(text)
  if (!(s > 0 && s <= longest)) throw Error(`秒は0より大きく${longest}以下です: ${text}`)
  return s
}
function within(text: string | undefined, max: number) {
  const v = Number(text)
  if (!text || !(v >= 0 && v < max)) throw Error(`画像の外です: ${text}`)
  return v
}
function read(text: string): Step {
  const [name = '', a, b, ...rest] = text.split(/\s+/)
  if (rest.length || (b && ['key', 'wheel', 'wait'].includes(name)))
    throw Error('余分な言葉があります')
  switch (name) {
    case 'key':
      return { do: 'key', codes: press(a) }
    case 'hold':
      return { do: 'hold', codes: press(a), seconds: time(b, 1) }
    case 'mouse':
      return { do: 'mouse', x: within(a, view.width), y: within(b, view.height) }
    case 'click':
      if (a !== undefined && a !== 'left' && a !== 'right') throw Error(`left か right です: ${a}`)
      return { do: 'click', button: a ?? 'left', seconds: time(b, 0.1) }
    case 'wheel':
      if (a !== '1' && a !== '-1') throw Error(`1 か -1 です: ${a}`)
      return { do: 'wheel', by: Number(a) }
    case 'wait':
      return { do: 'wait', seconds: time(a, 1) }
    default:
      throw Error('知らない命令です')
  }
}
// 途中まで実行してから失敗しないよう、全部を読んでから返す。
export const parse = (script: string) =>
  script
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      try {
        return read(s)
      } catch (e) {
        throw Error(`${s}（${e instanceof Error ? e.message : String(e)}）`, { cause: e })
      }
    })
