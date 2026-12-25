// 物の鍵と、外から来た値の形を、型と合わせて確かめる。
export const has = <T extends object>(o: T, k: PropertyKey): k is keyof T => Object.hasOwn(o, k)
export const oneOf = <T>(list: readonly T[], v: unknown): v is T =>
  (list as readonly unknown[]).includes(v)
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
export const isTexts = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')

type Key<T> = Extract<keyof T, string>
export const keysOf = <T extends object>(o: T): Key<T>[] =>
  Object.keys(o).filter((k): k is Key<T> => has(o, k))
export const entriesOf = <T extends object>(o: T): [Key<T>, T[Key<T>]][] =>
  keysOf(o).map((k) => [k, o[k]])
// 全ての鍵に値を決めた表を作る。
export function tableOf<K extends string, V>(
  keys: readonly K[],
  value: (k: K, i: number) => V,
): Record<K, V> {
  const out: Partial<Record<K, V>> = {}
  const full = (o: typeof out): o is Record<K, V> => keys.every((k) => has(o, k))
  keys.forEach((k, i) => (out[k] = value(k, i)))
  if (!full(out)) throw Error('表に値がありません')
  return out
}
