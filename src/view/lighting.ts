import { monument } from '../world/monuments'
import { scarp } from '../world/elevation'
import type { Game, Prop } from '../game/model'
import { inside, intercept, nearby } from '../world/space'
import { alcoved } from './arch'
import { lampLimit, rays } from './shaders'

// 19時と6時を中心に、1時間かけて環境光と集落の灯りを切り替える。
export function sun(time: number) {
  const hour = (time / 3600) % 24
  return Math.max(0, Math.min(1, hour - 5.5, 19.5 - hour))
}
// 光源の側へ高さ1 mにつき何 m ずれるか。煤の低い日差しは朝夕ほど影を長くする。
// 影を組み直す回数を抑えるため、12分ごとに段階で動かす。
export function slant(time: number): [number, number] {
  const hour = Math.floor(((time / 3600) % 24) * 5) / 5
  const day = hour >= 5.4 && hour < 19.4
  const phase = day ? (hour - 5.4) / 14 : ((hour + 4.6) % 24) / 10
  const azimuth = ((day ? 18 + phase * 144 : 40 + phase * 100) * Math.PI) / 180
  const length = day ? 1.35 + 1.05 * Math.abs(phase * 2 - 1) ** 2 : 1.5
  return [Math.cos(azimuth) * length, Math.sin(azimuth) * length]
}

const width = rays * 4
const slopes = Float32Array.from({ length: rays }, (_, i) => ((i + 0.5) * 2) / rays - 1)

export function opaque(b: Prop) {
  return (
    b.hp > 0 &&
    (b.kind === 'wall' ||
      (b.kind === 'stone' &&
        (scarp(b) ||
          monument(b) ||
          /^(石壁|補修壁|坑道の岩盤|城壁|焼けた壁|焼け残った煙突|岩壁|棺の壁)$/.test(b.name) ||
          (b.floor < 0 &&
            b.w * b.h > 0.6 &&
            !b.name.includes('格子') &&
            // 奥の設備は形の全体を見せるため、視界を切るのは壁に任せる。
            b.name !== '点検水路' &&
            !b.id.startsWith('under-')))) ||
      (b.kind === 'window' && b.barred) ||
      (b.kind === 'door' && !b.open))
  )
}

// 四方それぞれ256本の光線について、主軸の距離（m）を部材の手前の面までに縮める。
export function cast(
  data: Float32Array,
  row: number,
  ax: number,
  bx: number,
  ay: number,
  by: number,
) {
  if (ax <= 0 && bx >= 0 && ay <= 0 && by >= 0) return
  for (let side = 0; side < 4; side++) {
    const front = side === 0 ? ax : side === 1 ? -bx : side === 2 ? ay : -by
    const back = side === 0 ? bx : side === 1 ? -ax : side === 2 ? by : -ay
    const left = side < 2 ? ay : ax,
      right = side < 2 ? by : bx
    if (back <= 0 || back < left || back < -right) continue
    // 矩形にかかり得る傾きだけを調べる。
    const near = Math.max(front, 1e-3)
    const low = left < 0 ? left / near : left / back,
      high = right > 0 ? right / near : right / back
    const from = Math.max(0, Math.floor(((low + 1) * rays) / 2) - 1),
      to = Math.min(rays - 1, Math.ceil(((high + 1) * rays) / 2) + 1)
    const start = row * width + side * rays
    for (let j = from; j <= to; j++) {
      const t = slopes[j]!
      const inv = 1 / t
      const enter = Math.max(front, (t > 0 ? left : right) * inv)
      if (enter > back || enter > (t > 0 ? right : left) * inv || enter < 0) continue
      const k = start + j
      if (enter < data[k]!) data[k] = enter
    }
  }
}

export class Occlusion {
  // 灯りごとの一行と、主人公の視線の一行。
  readonly reach = new Float32Array(width * (lampLimit + 1)).fill(99)
  private last = new Float32Array(4 * lampLimit).fill(NaN)
  dirty = false
  update(g: Game, lights: Float32Array, hues: Float32Array, count: number, rebuild: boolean) {
    if (rebuild) this.last.fill(NaN)
    this.dirty = false
    for (let i = 0; i < count; i++) {
      const x = lights[i * 4]!,
        y = lights[i * 4 + 1]!,
        r = hues[i * 4 + 3]!
      if (this.last[i * 4] === x && this.last[i * 4 + 1] === y && this.last[i * 4 + 2] === r)
        continue
      this.last[i * 4] = x
      this.last[i * 4 + 1] = y
      this.last[i * 4 + 2] = r
      this.dirty = true
      this.reach.fill(99, i * width, (i + 1) * width)
      for (const b of nearby(g, { x, y, floor: g.player.floor }, r))
        if (opaque(b)) {
          let near = b.y - y - b.h / 2,
            far = b.y - y + b.h / 2
          // 壁龕の奥まで照らすよう、壁の裏の縁で光を切る。
          if (alcoved(b)) {
            if (far < 0) far = near + 0.1
            else near = far - 0.1
          }
          cast(this.reach, i, b.x - x - b.w / 2, b.x - x + b.w / 2, near, far)
        }
    }
  }
}

// 手が閉戸や壁面に食い込んでも、炎の中心を反対側に置かない。
export function heldSource(g: Game, x: number, y: number) {
  const p = g.player,
    hand = { x, y, floor: p.floor }
  let fraction = 1
  for (const b of nearby(g, hand, 0.65)) {
    if (opaque(b)) fraction = Math.min(fraction, intercept(p, hand, b) - 0.15)
  }
  if (fraction >= 0 && fraction < 1) {
    hand.x = p.x + (x - p.x) * fraction
    hand.y = p.y + (y - p.y) * fraction
  }
  return hand
}

export function score(g: Game | undefined, cx: number, cy: number, x: number, y: number) {
  const distance = (cx - x) ** 2 + (cy - y) ** 2
  if (!g) return distance
  const room = inside(g, g.player)
  return room && room !== inside(g, { x, y, floor: g.player.floor }) ? distance + 36 : distance
}
