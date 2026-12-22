import { beam, dark, iron, oak, wood } from './paint'
import { mat } from './palette'
import { carve, type Model } from './sections'

const metal = 0xb59158,
  rim = 0x464249,
  plank = mat.wood << 24
// 同じ幅の建具は一度だけ切る。読込時に極端な寸法で断面を確保しない。
const units = (m: number) => Math.max(3, Math.min(128, Math.round(m * 16)))
const cuts = new Map<string, Model>()
function piece(name: string, make: () => Model) {
  let model = cuts.get(name)
  if (!model) {
    model = make()
    cuts.set(name, model)
  }
  return model
}

// 中央のほぞ、樫の輻、鉄輪。納屋では平置き、両手で運ぶときは縦置き。
function wheel(x: number, y: number, z: number) {
  const u = x - 7,
    v = y - 7
  const r = u * u + v * v
  if (r <= 4) return z === 3 || z === 0 ? iron : metal
  if (z === 0 || z === 3 || r > 56) return 0
  if (r > 41) return rim
  if (r >= 30) return oak
  return u === 0 || v === 0 || Math.abs(u) === Math.abs(v) ? 0xd6984c : 0
}
export const spare = carve(15, 15, 4, wheel)
export const carriedWheel = carve(4, 15, 15, (x, y, z) => wheel(y, z, x))

export function cask(short: boolean, cut: boolean) {
  const top = cut ? 6 : short ? 16 : 17
  return piece('cask' + top + String(short), () =>
    carve(14, 14, top + 1, (x, y, z) => {
      const u = Math.abs(x - 6.5),
        v = Math.abs(y - 6.5)
      if (z === top) return x >= 5 && x <= 6 && y >= 7 && y <= 8 ? metal : 0
      const edge = Math.min(z, top - 1 - z)
      // 角を落とし、胴の両側は一層膨らませる。箍の上下で同じ輪郭を使う。
      const hi = Math.max(u, v),
        lo = Math.min(u, v)
      if (edge < 2 ? hi > 5.5 || lo > 3.5 : lo > 4.5 || (hi > 5.5 && lo > 2.5)) return 0
      if (z === top - 1) {
        if (hi === 5.5 || (lo === 3.5 && hi === 4.5)) return dark
        return x % 3 === 1 ? 0x9d6240 : oak
      }
      if (edge === 2 || edge === 3) return iron
      const mark = u > v ? y : x
      return mark % 3 === 1 ? wood : short ? 0xb6804a : 0x98613c
    }),
  )
}

export function marker(slab: boolean, rise: number) {
  const top = 13 + Math.round(rise * 10)
  return piece((slab ? 'slab' : 'cross') + top, () =>
    carve(12, 7, top + 2, (x, y, z) => {
      const u = Math.abs(x - 5.5),
        v = Math.abs(y - 3)
      const stone = top > 18 ? 0xb6ad96 : 0x98947d
      if (z < 3) return u <= 5 && u + v < 7.5 ? 0x767458 : 0
      if (z < 5) return u <= 4 && v <= 2 ? stone : 0
      if (v > 1) return 0
      if (slab) {
        if (u > 4) return 0
        if (z >= top) return u < 3 ? 0xd5cba8 : 0
        if ((u < 1 && z >= top - 6) || (u <= 2 && z === top - 3)) return dark
        if (z === top - 8 && u < 3 && x !== 7) return 0x716751
        return stone
      }
      if (z >= top - 5 && z < top - 1) return stone
      if (u > 2) return 0
      return z === top - 1 ? 0xd5cba8 : stone
    }),
  )
}

export function cupboardBody(w: number, h: number, broken: boolean) {
  const a = units(w),
    b = units(h)
  return piece('shelf' + [a, b, broken].join('/'), () =>
    carve(a, b, 27, (x, _y, z) => {
      const edge = Math.min(x, a - 1 - x)
      if (edge < 2 && (!broken || x >= 2 || z < 19)) return z === 3 || z === 4 ? wood : beam
      if (z === 3 || z === 4 || z === 10 || z === 11 || z === 18 || z === 19) return plank | oak
      if (!broken && z >= 25) return plank | wood
      return 0
    }),
  )
}

export function chest(w: number, h: number, linen: boolean, dye = wood) {
  const a = units(w),
    b = units(h),
    top = linen ? 8 : 13
  return piece('box' + [a, b, top, dye].join('/'), () =>
    carve(a, b, top, (x, y, z) => {
      const edge = Math.min(x, a - 1 - x)
      if (edge === Math.round(a * 0.18)) return iron
      if (y === b - 1 && Math.abs(x - a / 2) < 1.6 && z >= top - 5 && z < top - 1)
        return z === top - 4 && x === Math.floor(a / 2) ? dark : metal
      if (z === top - 1) return plank | oak
      if (z === top - 2) return dark
      return plank | dye
    }),
  )
}

export function doorLeaf(width: number, low: boolean) {
  const a = units(width)
  return piece('door' + [a, low].join('/'), () =>
    carve(a, 4, low ? 6 : 33, (x, y, z) => {
      if (y === 0 || y === 3) {
        if ((z === 3 || z === 4 || z === 26 || z === 27) && x < 0.74 * a)
          return z % 2 && x % 6 === 2 ? metal : iron
        if (x >= a - 4 && x < a - 2 && z >= 15 && z <= 17) return 0xf2cd8c
      }
      const strip = Math.floor((6 * x) / a)
      return plank | (strip % 2 === 0 ? 0x93603a : strip === 3 ? 0xb9804a : 0xa6703c)
    }),
  )
}

export function pier(w: number, d: number, rise: number) {
  const a = units(w),
    b = units(d),
    top = units(rise)
  return piece('post' + [a, b, top].join('/'), () =>
    carve(a, b, top, (x, y, z) => {
      if (a >= 5 && (z === 3 || z === 4 || z === top - 4 || z === top - 5))
        return x === Math.floor(a / 2) && z % 2 ? metal : iron
      return plank | (z < top - 1 && (x === 0 || y === 0) ? beam : wood)
    }),
  )
}

export const lintel = carve(28, 8, 4, (x, y, z) => {
  if ((x === 2 || x === 25) && z !== 3) return iron
  return plank | (y === 0 || y === 7 ? 0x99663d : wood)
})
