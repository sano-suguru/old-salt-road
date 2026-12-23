import type { Prop, Stack } from '../game/model'
import { type Paint, dark, oak } from './paint'
import { carve, imprint } from './sections'

// 床と荷物欄と同じ、黄銅の鍵、緑の紐、巻布の朱帯。単位は1/16 m。
export const key = carve(14, 7, 2, (x, y, z) => {
  if (x < 7) {
    const tooth = (x < 2 || x === 4) && y > 4
    if (!tooth && y !== 3 && y !== 4) return 0
  } else if (x > 8 && x < 12 && y > 1 && y < 5) return 0
  if (!z) return 0x9e5d21
  return y === 0 || x === 7 ? 0xffefac : 0xf3bb4e
})
export const littleKey = carve(7, 4, 1, (x, y) => {
  const ring = x >= 3 && (x === 3 || x === 6 || y === 0 || y === 3)
  const teeth = x < 3 && (y === 2 || (y === 3 && x !== 1))
  return ring || teeth ? 0xf3bb4e : 0
})
export const roll = carve(6, 4, 4, (x, y, z) => {
  const edge = y === 0 || y === 3
  if (edge && (z === 0 || z === 3)) return 0
  if (x === 1 || x === 2) return 0xd52c24
  if (!edge && (x === 0 || x === 5) && (z === 1 || z === 2)) return oak
  return z ? 0xfff9e8 : 0xc7b183
})
const folded = (clean: boolean) =>
  carve(6, 5, 2, (x, _y, z) => {
    if (clean && (x === 1 || x === 2)) return 0x268455
    if (clean) return z ? 0xf5fffa : 0x9eb5b7
    return z ? 0xe2be80 : 0x935534
  })
export const washed = folded(true)
export const cloth = folded(false)
const top = 27 / 16

// 鍵を取っても右の革袋は動かさない。敷物に残るのは取った品の空きだけ。
function keeperTray(p: Paint, b: Prop) {
  const { x, y } = b
  p.box(x, y, top, 1.51, 0.62, 0.053, dark)
  p.box(x, y, top + 0.054, 1.44, 0.56, 0.019, 0x33404a)
  const storeKey = b.items.find((s) => s.item === 'key'),
    flask = b.items.find((s) => s.item === 'flask')
  if (storeKey) imprint(p, key, x - 0.247, y, top + 0.074, -0.14)
  if (flask) {
    const u = x + 0.526
    p.box(u, y, top + 0.074, 0.32, 0.29, 0.26, 0xaa5536)
    p.box(u, y, top + 0.267, 0.34, 0.31, 0.055, 0xdfa067)
    p.box(u, y, top + 0.331, 0.224, 0.218, 0.08, 0x733d28)
    p.box(u, y, top + 0.41, 0.138, 0.138, 0.067, 0xdab786)
  }
  return b.items.filter((s) => s !== storeKey && s !== flask)
}

// 一束目は薬棚の天板へ。左端の番号布は棺と対になった手掛かりとして残す。
// 洗った布は手前の麻布に紐を隠されないよう高い台に載せる。
function dispensary(p: Paint, b: Prop) {
  const { x, y } = b
  p.box(x + 0.24, y, top, 0.97, 0.69, 0.063, 0x324d4c)
  p.box(x, y - 0.18, top + 0.063, 0.41, 0.33, 0.265, 0x416e64)
  p.box(x, y - 0.18, top + 0.29, 0.43, 0.35, 0.055, 0x295952)
  const plain = b.items.find((s) => s.item === 'cloth')
  const fresh = b.items.find((s) => s.item === 'clean')
  const wrap = b.items.find((s) => s.item === 'bandage')
  for (const bundle of [plain, fresh, wrap]) {
    if (!bundle) continue
    const id = bundle.item
    for (let i = 0; i < bundle.count; i++) {
      if (id === 'bandage') {
        // 前後で赤い帯の位置をずらす。二巻を横から見ても赤い線一本に見せない。
        const front = i % 2 === 1
        imprint(
          p,
          roll,
          x + 0.47,
          y + (front ? 0.16 : -0.16),
          top + 0.063 + Math.floor(i / 2) * 0.25,
          front ? 0 : Math.PI,
        )
      } else {
        const clean = id === 'clean'
        imprint(
          p,
          clean ? washed : cloth,
          x,
          y + (clean ? -0.18 : 0.174),
          top + (clean ? 0.345 : 0.063) + i * 0.125,
          i % 2 ? 0.08 : 0,
        )
      }
    }
  }
  return b.items.filter((s) => s !== plain && s !== fresh && s !== wrap)
}

// 天板にある現物は中段にも重ねて描かない。二束目からは通常の棚板に戻す。
export function countertop(p: Paint, b: Prop) {
  if (b.name === '薬棚') return dispensary(p, b)
  if (b.name === '鍵番の棚') return keeperTray(p, b)
  return b.items
}

// 棚の隙間は最も狭い段で5層。四枚畳んだ場合も上段を突き抜けない。
export function foldedStack(p: Paint, x: number, y: number, z: number, s: Stack) {
  const wrapped = s.item === 'bandage',
    clean = s.item === 'clean'
  for (let i = 0; i < s.count; i++) {
    const h = z + i / 16
    p.box(x, y, h, 0.368, 0.34, 0.0625, wrapped || clean ? 0xf5f3dd : 0xe3c18c)
    if (wrapped || clean) p.box(x - 0.045, y, h, 0.105, 0.356, 0.067, wrapped ? 0xd52c24 : 0x268455)
    else p.box(x, y, h, 0.375, 0.35, 0.024, 0x935534)
  }
}
