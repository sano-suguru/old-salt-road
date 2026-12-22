import { scarp } from '../world/elevation'
import type { Game, Prop } from '../game/model'
import { inside, intercept, nearby } from '../world/space'
import { limit } from './pixels'

// 19時と6時を中心に、1時間かけて環境光と集落の灯りを切り替える。
export function sun(time: number) {
  const hour = (time / 3600) % 24
  return Math.max(0, Math.min(1, hour - 5.5, 19.5 - hour))
}

// 一灯の四方に256本ずつ。主軸距離を2 cm刻みで記録し、方位を求める三角関数を省く。
export const rays = 256
const width = rays * 4
const slopes = Float32Array.from({ length: rays }, (_, i) => 1 / (((i + 0.5) * 2) / rays - 1))

function blocks(b: Prop) {
  return (
    b.hp > 0 &&
    (b.kind === 'wall' ||
      (b.kind === 'stone' &&
        (scarp(b) || b.name === '石壁' || b.name === '補修壁' || b.name === '坑道の岩盤')) ||
      (b.kind === 'window' && b.barred) ||
      (b.kind === 'door' && !b.open))
  )
}

// 各軸に平行な部材の手前の面まで。切り取った腰壁も物理壁のまま遮る。
function cast(data: Uint8Array, row: number, x: number, y: number, b: Prop) {
  const dx = b.x - x,
    dy = b.y - y
  const ax = dx - b.w / 2,
    bx = dx + b.w / 2,
    ay = dy - b.h / 2,
    by = dy + b.h / 2
  if (ax <= 0 && bx >= 0 && ay <= 0 && by >= 0) return
  for (let side = 0; side < 4; side++) {
    const start = row + side * rays
    const front = side === 0 ? ax : side === 1 ? -bx : side === 2 ? ay : -by
    const back = side === 0 ? bx : side === 1 ? -ax : side === 2 ? by : -ay
    const left = side < 2 ? ay : ax,
      right = side < 2 ? by : bx
    if (back <= 0 || back < left || back < -right) continue
    for (let j = 0; j < rays; j++) {
      const t = slopes[j]!
      const near = Math.max(front, (t > 0 ? left : right) * t)
      if (near > back || near > (t > 0 ? right : left) * t) continue
      // 壁面に届く1画素程度は残す。向こう側の面まで照らさない。
      const end = Math.min(255, Math.ceil(near * 50) + 2)
      if (end < data[start + j]!) data[start + j] = end
    }
  }
}

export class Occlusion {
  readonly reach = new Uint8Array(width * limit.normal.lights)
  private last = new Float32Array(2 * limit.normal.lights).fill(NaN)
  dirty = false
  update(g: Game, lights: Float32Array, count: number, rebuild: boolean) {
    if (rebuild) this.last.fill(NaN)
    this.dirty = false
    for (let i = 0; i < count; i++) {
      const x = lights[i * 4]!,
        y = lights[i * 4 + 1]!
      if (this.last[i * 2] === x && this.last[i * 2 + 1] === y) continue
      this.last[i * 2] = x
      this.last[i * 2 + 1] = y
      this.dirty = true
      this.reach.fill(255, i * width, (i + 1) * width)
      for (const b of nearby(g, { x, y, floor: g.player.floor }, 4.6)) {
        if (blocks(b)) cast(this.reach, i * width, x, y, b)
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
    if (blocks(b)) fraction = Math.min(fraction, intercept(p, hand, b) - 0.15)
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
