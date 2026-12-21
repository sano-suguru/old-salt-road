export function unit(seed: number, key: string): number {
  // 安定した ASCII のキー。ゲーム抽選用。順序や他用途の呼び出し数に依存させない。
  let h = (seed ^ 0x811c9dc5) >>> 0
  for (let i = 0; i < key.length; ++i) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
