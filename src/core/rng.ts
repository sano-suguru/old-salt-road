// 用途ごとに独立した乱数。ほかの用途で引く回数を変えても、結果がずれない。
export type Rng = {
  (): number
  int(n: number): number
  range(a: number, b: number): number
  pick<T>(list: readonly T[]): T
  shuffle<T>(list: readonly T[]): T[]
}
export function hash(text: string) {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b)
  return (n ^ (n >>> 13)) >>> 0
}
function make(state: { s: number }): Rng {
  const next = () => {
    state.s = (state.s + 0x6d2b79f5) | 0
    let t = Math.imul(state.s ^ (state.s >>> 15), 1 | state.s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Object.assign(next, {
    int: (n: number) => Math.floor(next() * n),
    range: (a: number, b: number) => a + (b - a) * next(),
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
    shuffle: <T>(list: readonly T[]) => {
      const out = [...list]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[out[i], out[j]] = [out[j]!, out[i]!]
      }
      return out
    },
  })
}
export const rng = (seed: number, purpose: string) => make({ s: (seed ^ hash(purpose)) | 0 })
// 保存する乱数。続きの値だけを持つ。
export type Dice = { s: number }
export const dice = (seed: number, purpose: string): Dice => ({ s: (seed ^ hash(purpose)) | 0 })
export const roll = (d: Dice) => make(d)
// 0〜1の、個体と用途ごとに決まる値。
export const trait = (seed: number, k: number) => {
  let h = Math.imul(seed ^ (k * 0x9e3779b1), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
