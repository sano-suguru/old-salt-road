import type { Volume } from './volume.ts'

// 彫り上げた断面の置き場。同じ鍵の断面は一度だけ作る。
export type Goods = [key: string, model: Volume][]
const made = new Map<string, Volume>()
let fresh: Goods | undefined
export function once(key: string, make: () => Volume): Volume {
  let v = made.get(key)
  if (!v) {
    made.set(key, (v = make()))
    fresh?.push([key, v])
  }
  return v
}
// 処理の間に新しく彫った断面を返す。
export function harvest(work: () => void): Goods {
  const goods: Goods = (fresh = [])
  try {
    work()
  } finally {
    fresh = undefined
  }
  return goods
}
// 別スレッドで彫った断面を受け取る。先に自分で彫った断面は、描画中なので替えない。
export function stock(goods: Goods) {
  for (const [key, model] of goods) if (!made.has(key)) made.set(key, model)
}
