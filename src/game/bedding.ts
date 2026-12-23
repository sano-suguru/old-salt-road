import { barrier, gap, intercept, nearby } from '../world/space'
import type { Game, House, Pos, Prop } from './model'

// 話し声と視線が通っても窓枠は越えられない。手前に箱などがあっても窓を探す。
export function throughWindow(g: Game, bed: Prop) {
  return nearby(g, bed, 1.5 + Math.hypot(bed.w, bed.h) / 2).some(
    (b) => b.kind === 'window' && b.hp > 0 && intercept(g.player, bed, b) < Infinity,
  )
}

// 寝姿・濡れ・暖・手元の灯を同じ寝具で判定する。操作点は起きる場所として保つ。
export function sleepingBed(g: Game) {
  const p = g.player
  if (!p.rest || p.ride) return undefined
  let nearest: Prop | undefined
  for (const b of nearby(g, p, 1.5)) {
    if (b.kind !== 'bed' || b.hp <= 0) continue
    if (p.restBed !== undefined) {
      if (p.restBed === b.id) return b
      continue
    }
    // 寝具から眠り始めたのでなければ、届く最寄りの寝具で横になっている。
    if (
      (!nearest || gap(p, b) < gap(p, nearest)) &&
      !barrier(g, p, b, 'sight') &&
      !throughWindow(g, b)
    )
      nearest = b
  }
  return nearest
}

// 枕の位置は奥の壁に寄せる。移設で縦横を入れ替えた場合も長い辺に沿って体を置く。
export function bedFrame(b: Prop, home?: House) {
  const { x, y } = b
  const across = b.w > b.h
  const right = home && x > home.x ? 1 : -1
  const back = home && y > home.y ? -1 : 1
  const a = across ? 0 : back
  const d = across ? right : 0
  const w = Math.min(b.w, b.h),
    h = Math.max(b.w, b.h)
  const point = (u: number, v: number) => [x + a * u - d * v, y + d * u + a * v] as const
  return {
    w,
    h,
    angle: Math.atan2(d, a),
    point,
    // 通路に近い足元の支柱。炎と雨による消火、消えた後の煙を同じ芯に合わせる。
    torch: (p: Pos) => {
      const side = (p.x - x) * a + (p.y - y) * d
      const [tx, ty] = point((side < 0 ? -1 : 1) * w * 0.44, h * 0.45)
      return { x: tx, y: ty, floor: b.floor, z: 1.26 }
    },
  }
}

export function sleepingTorch(g: Game) {
  const b = sleepingBed(g)
  if (b)
    return bedFrame(b, b.house ? g.houses.find((h) => h.id === b.house) : undefined).torch(g.player)
  return undefined
}
