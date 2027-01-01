import { dist } from '../../core/math.ts'
import { hoist, wheel } from '../../world/regions/village/mill.ts'
import type { Door, Pos } from '../../world/site.ts'
import { doorState, middle, outward } from '../doors.ts'
import { runner } from '../events.ts'
import type { Game } from '../game.ts'
import { nightOf } from '../state.ts'
import { park } from '../works.ts'

const sign = { layer: 0, x: 439.5, y: 229, z: 12.6 }

// 村の仕掛け。
runner((g) => {
  mill(g)
  haul(g)
  haven(g)
  shopSounds(g)
})
// 足音を聞き分けられるよう、軒先の音は間を空ける。敵を呼ぶ物音には数えない。
function shopSounds(g: Game) {
  const { hero, folk, weather } = g.state
  if (hero.layer || g.flag('closed') || hero.dead !== undefined) return
  const phase = g.tick % 330
  if (phase === 90 && weather.wind > 0.2 && dist(hero, sign) < 12)
    g.sound('chain', sign, 0, { far: 12 })
  const f = folk.liese
  if (
    phase === 255 &&
    f.alive &&
    !f.layer &&
    !f.scared &&
    dist(hero, f) < 15 &&
    g.site.room({ ...f, z: f.z + 0.2 })?.house.item.part === 'physic'
  )
    g.sound('vials', f, 0, { far: 15 })
}
// 追われてリーゼの家へ逃げ込んだ人に、本人が声を掛ける。家は時間を稼げるだけで、安全な所ではない。
function haven(g: Game) {
  if (g.tick % 6) return
  const { hero, folk, flags } = g.state,
    { liese } = folk
  if (!liese.alive || hero.dead !== undefined || hero.layer || liese.layer) return
  const roomAt = (p: Pos) => g.site.room({ ...p, z: p.z + 0.2 }),
    house = roomAt(hero)?.house
  if (!house || roomAt(liese)?.house !== house) return
  const beside = (d: Door, side: number) => {
    const m = middle(d),
      a = outward(d)
    return roomAt({ ...d, x: m.x + Math.cos(a) * side, y: m.y + Math.sin(a) * side })
  }
  const outer = house.doors.filter(
      (d) => d.kind === 'door' && !(beside(d, 0.6) && beside(d, -0.6)),
    ),
    back = outer.find((d) => (beside(d, 0.6) ?? beside(d, -0.6))?.name === '店')
  if (!back) return
  const after = g.active.filter(
    (f) =>
      f.dead === undefined &&
      f.mind === 'chase' &&
      f.target === 'hero' &&
      !f.layer &&
      dist(f, hero) < 14,
  )
  if (!after.length) return
  const once = (id: string, text: string) => {
    // 最初の夜の番号が、未設定のフラグの0と重ならないようにする。
    const night = nightOf(g.state) + 2
    if (flags[`haven/${id}`] === night) return
    flags[`haven/${id}`] = night
    // 姿の見えない階から話す時は、捜す所が分かるようにする。
    const from =
      liese.z > hero.z + 1.5 ? '上の階から、' : liese.z < hero.z - 1.5 ? '下の階から、' : ''
    g.say(`${from}${liese.met ? 'リーゼ' : '薬師'}「${text}」`)
  }
  const inside = after.some((f) => roomAt(f)?.house === house),
    pounded = after.some(
      (f) => f.act?.struck[0] === '#door' && outer.some((d) => dist(middle(d), f) < 2),
    )
  if (inside || pounded) {
    // 裏口にも来ている時は、そこへ行かせない。
    if (!after.some((f) => dist(middle(back), f) < 2.5))
      once('out', `${inside ? '入ってきた' : 'もたないわ'}。奥の裏口から出て`)
  } else if (outer.some((d) => doorState(g, d).open)) once('shut', '戸を閉めて。早く')
}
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
