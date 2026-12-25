// 名前の一覧と表を、型を保ったまま作る。
export const keysOf = <T extends object>(x: T) =>
  Object.keys(x).filter((k): k is Extract<keyof T, string> => k in x)

export function tableOf<K extends string, V>(
  keys: readonly K[],
  make: (key: K) => V,
): Record<K, V> {
  const out: Partial<Record<K, V>> = {}
  for (const k of keys) out[k] = make(k)
  const full = (x: Partial<Record<K, V>>): x is Record<K, V> => keys.every((k) => k in x)
  if (!full(out)) throw Error('表が欠けている')
  return out
}
