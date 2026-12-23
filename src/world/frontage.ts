import type { House, Pos, Prop } from '../game/model'

// 家の正面が向く方角。0 東、1 南、2 西、3 北。当たり判定が軸に沿うため四方位だけを使う。
export type Face = 0 | 1 | 2 | 3
type Lot = Pick<House, 'x' | 'y' | 'w' | 'h' | 'face' | 'reach'>

export const faceOf = (h: Pick<House, 'face'>): Face => h.face ?? 1
export const sideways = (h: Pick<House, 'face'>) => faceOf(h) % 2 === 0
export const forward = (h: Pick<House, 'face'>) => (faceOf(h) < 2 ? 1 : -1)
export const frontWidth = (h: Lot) => (sideways(h) ? h.h : h.w)
export const depthOf = (h: Lot) => (sideways(h) ? h.w : h.h)

// 間口の方向と奥行きの方向で測った位置を世界の座標に直す。奥行きは表が正。
// 東西を向く家は南を向く家を四分の一回した形にする。描画の回転と同じ対応を保つ。
export function lotPoint(h: Lot, across: number, depth: number, floor = 0): Pos {
  const d = forward(h) * depth
  return sideways(h)
    ? { x: h.x + d, y: h.y - across, floor }
    : { x: h.x + across, y: h.y + d, floor }
}
// 世界の座標を、家から見た間口と奥行きへ直す。
export function fromLot(h: Lot, p: Pick<Pos, 'x' | 'y'>) {
  const dx = p.x - h.x,
    dy = p.y - h.y
  return sideways(h)
    ? { across: -dy, depth: dx * forward(h) }
    : { across: dx, depth: dy * forward(h) }
}
export function lotAngle(h: Lot, across: number, depth: number) {
  const p = lotPoint({ ...h, x: 0, y: 0 }, across, depth)
  return Math.atan2(p.y, p.x)
}
// 戸口からまっすぐ出て、通りの中心に着く地点。
export const streetPoint = (h: Lot) => lotPoint(h, 0, h.reach ?? 8)

// 東西を向く家と家具を、南北を向いた同じ家として扱うための写し。
// 描画は写しの座標で組み立て、最後に Paint.turn が元の向きへ回す。耐久や中身は元の物を読む。
const homes = new WeakMap<House, House>()
export function upright(h: House): House {
  if (!sideways(h)) return h
  let copy = homes.get(h)
  if (!copy) {
    const made: House = Object.create(h, {
      w: { value: h.h, enumerable: true },
      h: { value: h.w, enumerable: true },
      face: { value: faceOf(h) === 0 ? 1 : 3, enumerable: true },
    })
    copy = made
    homes.set(h, copy)
  }
  return copy
}
const pieces = new WeakMap<Prop, Prop>()
export function uprightProp(h: House, b: Prop): Prop {
  if (!sideways(h)) return b
  let copy = pieces.get(b)
  if (!copy) {
    const made: Prop = Object.create(b, {
      x: { value: h.x - (b.y - h.y), enumerable: true },
      y: { value: h.y + (b.x - h.x), enumerable: true },
      w: { value: b.h, enumerable: true },
      h: { value: b.w, enumerable: true },
    })
    copy = made
    pieces.set(b, copy)
  }
  return copy
}
