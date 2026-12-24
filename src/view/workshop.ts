import type { Actor, Game } from '../game/model'
import { stock, type Goods } from './carvings'

// 視界の三倍ほど先まで。走っても、見えるまでに数秒ある。
const ahead = 45
// 階を移るとすぐに出会うため、階の違いは問わない。
const away = ({ player }: Game, a: Actor) => Math.hypot(a.x - player.x, a.y - player.y)
const label = (a: Actor) => [a.name, a.was, a.id].join('/')
// 断面を彫るのに要るものだけを残した、一人だけの世界。別スレッドへ写して渡す。
export const alone = (g: Game, a: Actor): Game => ({
  ...g,
  actors: [a],
  props: [],
  houses: [],
  roads: [],
  plots: [],
  noises: [],
  shots: [],
  visited: [],
  marks: [],
  blood: [],
})
// 人物を最初に描く時まで読み込まない。
let worker: Worker | undefined
// 頼んだ順に返る。
const waiting: (() => void)[] = []
function open() {
  const shop = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  shop.addEventListener('message', ({ data }: MessageEvent<Goods>) => {
    stock(data)
    waiting.shift()?.()
  })
  // 読み込めなくても待たせない。足りない断面は描画の中で彫る。
  shop.addEventListener('error', () => {
    for (const done of waiting.splice(0)) done()
  })
  return shop
}
export const order = (g: Game) =>
  new Promise<void>((resolve) => {
    worker ??= open()
    waiting.push(resolve)
    // DedicatedWorker の postMessage は送信先を持たない。
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    worker.postMessage(g)
  })
// 近くの敵と住民の断面を、見える前に別スレッドで彫る。
// 一人分に50 ms前後かかり、現れた瞬間に描画の中で彫ると画面が止まる。
export function workshop() {
  const asked = new Set<string>()
  return (g: Game) => {
    const next = g.actors.filter((a) => away(g, a) < ahead && !asked.has(label(a)))
    for (const a of next.toSorted((b, c) => away(g, b) - away(g, c))) {
      asked.add(label(a))
      void order(alone(g, a))
    }
  }
}
