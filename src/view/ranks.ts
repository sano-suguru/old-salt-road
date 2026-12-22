import type { Actor, Game } from '../game/model'
import { raiseFaces } from './elevation'
import { deadStep, distant, feet, figure } from './figures'
import type { Paint } from './paint'

type Pose = {
  x: number
  y: number
  angle: number
  name: string
  sin: number
  cos: number
  hills: boolean
  body: Float32Array
  count: number
  data: Float32Array<ArrayBuffer>
}

// 19C。足元を投影して揃えた後、位置・向き・姿が完全に等しい場合に限り
// 手・目・兜と接地影の面を斜面補正ごと再利用する。装備・予告・被弾・伏せは毎回組む。
export class Ranks {
  private poses = new WeakMap<Actor, Pose>()
  draw(p: Paint, g: Game, a: Actor, blood: boolean, at: { x: number; y: number } = a) {
    const common =
      a.hp > 0 &&
      !a.floor &&
      !a.z &&
      !a.hit &&
      !a.windup &&
      !a.combat?.prone &&
      !a.combat?.stare &&
      !a.combat?.dash &&
      (a.name === '歩く死者' ||
        a.name === '元衛兵' ||
        a.name === '走る死者' ||
        a.name === '這う死者') &&
      !a.items.some((s) => s.slot)
    const start = p.count
    if (!common) {
      figure(p, g, a, blood, at)
      if (p.hills) raiseFaces(p, start)
      return
    }
    const { x, y } = feet(p, at.x, at.y)
    const group = distant(a, Math.hypot(x - g.player.x, y - g.player.y)) ? p.distant : p.people
    const last = this.poses.get(a)
    if (
      last &&
      last.x === x &&
      last.y === y &&
      last.angle === a.angle &&
      last.name === a.name &&
      last.cos === p.cos &&
      last.sin === p.sin &&
      last.hills === p.hills
    ) {
      p.append(last)
      group.repeat(last.body, a.moving ? deadStep(Math.floor(p.seconds * 10)) : 0)
      return
    }
    figure(p, g, a, blood, at)
    if (p.hills) raiseFaces(p, start)
    const count = p.count - start
    const slot =
      last?.count === count
        ? last
        : {
            x,
            y,
            angle: a.angle,
            name: a.name,
            cos: p.cos,
            sin: p.sin,
            hills: p.hills,
            body: new Float32Array(16),
            count,
            data: new Float32Array(28 * count),
          }
    slot.x = x
    slot.y = y
    slot.angle = a.angle
    slot.name = a.name
    slot.cos = p.cos
    slot.sin = p.sin
    slot.hills = p.hills
    group.remember(slot.body)
    slot.data.set(p.data.subarray(start * 28, p.count * 28))
    if (last !== slot) this.poses.set(a, slot)
  }
}
