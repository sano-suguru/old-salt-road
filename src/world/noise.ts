export function noise(x: number, y: number) {
  let h = Math.imul(x, 13931) ^ Math.imul(y, 173443)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
