// 包帯の配置テストは過去の分布と比較できるように乱数キーを固定する。地図生成には worldRoll を使う。
export function unit(seed: number, key: string): number {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff)
    throw new RangeError('seed must be an unsigned 32-bit integer')
  if (!key || /[^\x21-\x7e]/.test(key)) throw new RangeError('expected a printable ASCII key')
  let h = (seed ^ 0x811c9dc5) >>> 0
  for (let i = 0; i < key.length; ++i) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

type WorldDraw = {
  version: number
  regionId: string
  placeId: string
  purpose: string
  index: number
}

// index は同じ場所・用途内の0始まりの抽選番号。
export function worldRoll(seed: number, { version, regionId, placeId, purpose, index }: WorldDraw) {
  if (!Number.isSafeInteger(version) || version < 1)
    throw new RangeError('invalid generation version')
  if (!Number.isSafeInteger(index) || index < 0) throw new RangeError('invalid draw index')
  for (const part of [regionId, placeId, purpose]) {
    if (!part || part.includes('/')) throw new RangeError('invalid draw key component')
  }
  return unit(seed, `v${version}/${regionId}/${placeId}/${purpose}/${index}`)
}
