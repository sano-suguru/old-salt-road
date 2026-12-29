import type { Site } from './site.ts'

// 壊れた物が、落ちて残骸になるまでの動き。始まった tick から位置が決まるので、途中で保存しても続きになる。
// 始まると `drop/名`(値は tick)、地面に着くと `fell/名` の印が立つ。
// 着いてから置く物は、`fell/名` を when に書いて置く。
export type Collapse = {
  id: string
  // この印が立つと始まる。省いた物は、壊した側が始める。
  on?: string
  // 洞窟の名。省くと地上。
  cave?: string
  layer?: number
  x: number
  y: number
  // 高さの基準。省くと地面。
  z?: number
  turn: number
  // 大きな物が地面に着くまでの秒数。この時に土煙が上がる。
  lands: number
  chunks: readonly Chunk[]
  // 土煙の広がる半径と色。long は、turn の向きに沿って上がる長さ。
  dust: {
    readonly r: number
    readonly long?: number
    readonly tint: readonly [number, number, number]
  }
  // 着いてから置く物。先に読み込んでおく。
  rest?: readonly string[]
  // 高い物は、始まった時に、この高さまで土煙に包まれる。
  bursts?: number
  // 家の中。見えている所だけに出す。
  inside?: boolean
}
// u は turn の向き、v はその左右。角度は turn からの差、傾き、横倒し。
type Way = readonly [turn: number, tilt: number, roll: number]
export type Chunk = {
  part: string
  size?: number
  // 落ちる前の位置。h は基準からの高さ。
  from: readonly [u: number, v: number, h: number]
  was?: Way
  // 落ちて止まる所。lift は床から浮かせる高さ。
  to: readonly [u: number, v: number, lift: number]
  way?: Way
  wait?: number
  // 落ちるのに掛かる秒数。省くと高さから決まる。
  time?: number
  // 落ちずに、根元を軸に倒れる。
  hinge?: boolean
  // 着いたら消す。後に置く物と入れ替わる。
  fades?: boolean
}
const rate = 30,
  level: Way = [0, 0, 0]
export const layerIn = (site: Site, c: Collapse) =>
  c.cave ? site.survey.caves.findIndex((v) => v.plan.id === c.cave) + 1 : 0
export const dropping = (c: Pick<Collapse, 'id'>) => `drop/${c.id}`
export const landed = (c: Pick<Collapse, 'id'>) => `fell/${c.id}`
export const landing = (c: Collapse) => Math.round(c.lands * rate)
// 落ち始める高さと、そこから u、v だけ離れた所の床。抜けた床の物は、縁に残さず下の階へ落とす。
type Ground = {
  ground(layer: number, x: number, y: number): number
  stand(layer: number, x: number, y: number, z: number, up: number): number
}
export const start = (space: Ground, c: Collapse) => c.z ?? space.ground(c.layer ?? 0, c.x, c.y)
export function under(space: Ground, c: Collapse, u: number, v: number) {
  const layer = c.layer ?? 0,
    x = c.x + Math.cos(c.turn) * u - Math.sin(c.turn) * v,
    y = c.y + Math.sin(c.turn) * u + Math.cos(c.turn) * v
  return { layer, x, y, z: space.stand(layer, x, y, start(space, c) - (c.inside ? 0.5 : 0), 0) }
}
// 落ちる高さ drop の物が、地面に着くまでの秒数。
export const airborne = (c: Chunk, drop: number) =>
  c.time ?? Math.max(0.22, Math.sqrt((2 * Math.max(0, drop)) / 9.8))
// 始まってから t 秒後の位置と向き。h は止まる所の床からの高さ。
export function falling(c: Chunk, drop: number, t: number) {
  const time = airborne(c, drop),
    q = Math.min(1, Math.max(0, (t - (c.wait ?? 0)) / time)),
    after = t - (c.wait ?? 0) - time,
    a = c.was ?? level,
    b = c.way ?? level,
    // 倒れる物は、初めはゆっくり傾く。落ちる物は、離れた時から回り続ける。
    k = c.hinge ? q ** 2.4 : q,
    // 着いた勢いで一度だけ小さく跳ね、揺れて止まる。
    hop = after > 0 && after < 0.26 ? 4 * (after / 0.26) * (1 - after / 0.26) : 0,
    sway = after > 0 && after < 0.7 ? 0.1 * Math.sin(after * 26) * (1 - after / 0.7) ** 3 : 0,
    mix = (i: 0 | 1 | 2) => a[i] + (b[i] - a[i]) * k
  return {
    u: c.from[0] + (c.to[0] - c.from[0]) * k,
    v: c.from[1] + (c.to[1] - c.from[1]) * k,
    h: c.hinge
      ? c.to[2] + (drop - c.to[2]) * (1 - k)
      : c.to[2] + (drop - c.to[2]) * (1 - q * q) + hop * Math.min(0.14, 0.05 * drop),
    turn: mix(0),
    tilt: mix(1) + sway,
    roll: mix(2) + sway * 0.6,
    gone: !!c.fades && after >= 0,
  }
}
