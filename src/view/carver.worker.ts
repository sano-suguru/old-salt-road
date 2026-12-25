import { Cast, type Goods, type Subject } from '../body/index.ts'

// 人物と敵の断面を、画面を止めずに彫る。
export type Order = { id: number; kind: string; seed: number; state: Partial<Subject> }
export type Carved = { id: number; goods: Goods }
self.onmessage = (e: MessageEvent<Order>) => {
  const { id, kind, seed, state } = e.data
  const goods = Cast.models(kind, seed, state)
  // 同じ断面はこのスレッドでも使い続けるので、譲らずに写しを送る。
  self.postMessage({ id, goods } satisfies Carved)
}
