import { dist } from '../../core/math.ts'
import { hoist, wheel } from '../../world/regions/village/mill.ts'
import { runner } from '../events.ts'
import type { Game } from '../game.ts'
import { park } from '../works.ts'

// 村の仕掛け。
runner((g) => {
  mill(g)
  haul(g)
})
// 神の血で回せる時間。
export const bloodHours = 24
// 水車を回し続ける。村が閉じると、輪も音も止まる。
function mill(g: Game) {
  const { time } = g.state,
    blood = g.flag('millBlood')
  if (blood === 1) g.state.flags['millBlood'] = time + bloodHours
  else if (blood && blood < time) g.set('millBlood', 0)
  const red = !!g.flag('millBlood')
  const on = (red || g.flag('millFixed')) && !g.flag('closed') ? 1 : 0
  g.set('millOn', on)
  if (!on || g.tick % (red ? 34 : 54)) return
  g.sound('wheel', { ...wheel, layer: 0 }, red ? 44 : 15, { stuff: 'wood' })
}
// 綱に掛けた荷車を、反対の端へ送る。引く人がいなくても動く。
function haul(g: Game) {
  const from = g.flag('hoist')
  if (!from) return
  g.set('hoist', 0)
  const ends = hoist.map((id) => g.site.posts.find((p) => p.id === `act/village/hoist/${id}`)!),
    here = ends[from - 1]!,
    to = ends[2 - from]!,
    { hero, vehicles } = g.state
  const cart = vehicles
    .filter((v) => v.kind === 'cart' && !v.layer && dist(v, here) < 6)
    .toSorted((a, b) => dist(a, here) - dist(b, here))[0]
  if (!cart) {
    g.say('綱の近くに、荷車がない')
    return
  }
  // 前に送った荷車が残っていても重ならない所へ下ろす。
  const x = to.x + 2.4 + 1.8 * vehicles.filter((v) => v !== cart && dist(v, to) < 7).length,
    y = to.y + 1.6
  if (hero.cart === cart.id) delete hero.cart
  g.sound('winch', here, 24, { by: 'hero' })
  g.sound('cart', cart, 12, { by: 'hero' })
  Object.assign(cart, { x, y, z: g.space.stand(0, x, y, to.z + 0.6), turn: 0, v: 0 })
  park(g, cart)
  g.say(from === 1 ? '荷車が、綱に引かれて南へ出ていった' : '荷車が、綱に引かれて村へ向かった')
}
