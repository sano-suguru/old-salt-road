import { clamp, dist, smooth, toward, turnTo } from '../core/math.ts'
import { textOf, type Pos } from '../world/site.ts'
import type { Game } from './game.ts'
import { firstNight } from './foes/vigil.ts'
import { hourOf, rate } from './state.ts'

// 夜の道の先で、蝋燭を灯して休むエルゼ。近づくと灯りを消し、道を外れて去る。
// 誰からも襲われず、話すこともできない。
export type Passer = Pos & {
  // 休んでいる所の名。
  id: string
  facing: number
  // 去っていく向き。
  way: number
  // 主人公に気づいた tick と、そこから歩いた距離。
  left?: number
  gone: number
  dark?: boolean
}
// 三度目は、蝋燭を消さずに残していく。
export const most = 3
// 顔を上げてから、灯りを消すまでと、歩き出すまで。
const snuff = 0.8 * rate,
  set = 1.1 * rate
// 追いつかれそうな時だけ、主人公と同じ速さで走る。
const walk = 1.9,
  run = 4.9
export const trail = 15
// 会ってから次に会うまで（時間）。同じ夜に二度は会わない。
const apart = 11
// 芯が赤く、煙の立つ間（時間）。
export const warmth = 0.4
const dim = (g: Game) => {
  const h = hourOf(g.state)
  return h >= 18.6 || h < 5.4
}
// 蝋燭の部品は、彼女が来ている夜から置かれる。
export const candle = (g: Game, id: string) =>
  g.site.items.find((v) => v.part === 'candles' && v.when === `elsa/${id}`)
const near = (g: Game) => {
  const { crouch, speed } = g.state.hero
  return crouch ? 7 : speed > 3 ? 13 : 10
}
export function elsa(g: Game) {
  const { state } = g,
    e = state.elsa
  if (g.flag('elsaWarm') && state.time > g.flag('elsaWarm')) g.set('elsaWarm', 0)
  if (!e) {
    if (g.tick % rate === 0) arrive(g)
  } else if (e.left === undefined) rest(g, e)
  else depart(g, e, g.tick - e.left)
}
function arrive(g: Game) {
  const { state } = g,
    h = state.hero,
    { kind } = state.weather
  if (
    h.layer ||
    h.dead !== undefined ||
    h.asleep ||
    state.ending ||
    !dim(g) ||
    firstNight(g) ||
    kind === 'rain' ||
    kind === 'storm' ||
    g.flag('elsaSeen') >= most ||
    state.time < g.flag('elsaNext')
  )
    return
  for (const p of g.site.posts) {
    const id = p.use === 'elsa' ? textOf(p, 'at') : undefined
    if (!id || g.flag(`elsa/${id}`)) continue
    const d = dist(p, h)
    // 画面の外にいるうちに着かせる。
    if (d < 32 || d > 60) continue
    g.set(`elsa/${id}`)
    g.set('elsaHere')
    state.fires[candle(g, id)!.id] = state.time + 14
    const way = p.turn ?? 0
    state.elsa = {
      id,
      layer: p.layer,
      x: p.x + Math.cos(way) * 0.9,
      y: p.y + Math.sin(way) * 0.9,
      z: p.z,
      facing: way + Math.PI + 0.5,
      way,
      gone: 0,
    }
    return
  }
}
function rest(g: Game, e: Passer) {
  const { state } = g,
    h = state.hero,
    d = h.layer ? 99 : dist(e, h)
  // 会わないまま離れるか夜が明けたら、いなかったことにして、また別の夜に現れる。
  if (d > 70 || (d > 32 && !dim(g)) || h.asleep) {
    delete state.elsa
    delete state.fires[candle(g, e.id)!.id]
    g.set(`elsa/${e.id}`, 0)
    g.set('elsaHere', 0)
    return
  }
  if (d > near(g) && dim(g)) return
  e.left = g.tick
  g.set('elsaSeen', g.flag('elsaSeen') + 1)
  g.set('elsaNext', state.time + apart)
}
function depart(g: Game, e: Passer, t: number) {
  const { state } = g
  if (t < snuff) return
  if (!e.dark) {
    e.dark = true
    if (g.flag('elsaSeen') < most) {
      state.fires[candle(g, e.id)!.id] = 0
      g.set('elsaWarm', state.time + warmth)
    } else g.set(`elsaKept/${e.id}`)
    g.sound('douse', e, 0, { far: 30 })
  }
  if (t < set) return
  const d = dist(e, state.hero),
    fast = smooth(8, 5.5, d),
    pace = (walk + (run - walk) * fast) * clamp((t - set) / (0.5 * rate))
  // 灯りと主人公に背を向けるように、少しだけ道を逸れる。
  const away = toward(state.hero, e)
  e.facing = turnTo(e.facing, e.way + clamp(Math.sin(away - e.way), -0.3, 0.3), 0.2)
  e.x += (Math.cos(e.facing) * pace) / rate
  e.y += (Math.sin(e.facing) * pace) / rate
  g.space.push(e, 0.26, 1.7)
  e.z = g.space.stand(e.layer, e.x, e.y, e.z)
  e.gone += pace / rate
  if (e.gone < trail) return
  delete state.elsa
  g.set('elsaHere', 0)
}
// 灯りの届かない所まで歩くと、暗がりに紛れる。
export const presence = (e: Passer) => 1 - smooth(4.5, 8.5, e.gone)
