import { dist, least, toward, wrap } from '../../core/math.ts'
import { mark } from '../body.ts'
import { runner } from '../events.ts'
import { foeOf, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { begunNight, hourOf, isNight, nightOf, rate, type Foe } from '../state.ts'
import { during, tryBlow } from './blow.ts'
import { idle, moan, mood, rouse, search } from './dead.ts'
import { face, go, halt, push } from './move.ts'
import { spawn } from './spawn.ts'
import type { View } from './sense.ts'

// 仕立屋。夜に店を出て、放置された遺体を背へ縫い足していく。三人分たまるか、近くに遺体が
// 無くなると、一つに縫い上げて置いていく。縫い上がった体は、次の夜に起きる。
const most = 3,
  range = 30
const spare = (f: Foe, o: Foe) =>
  o.dead !== undefined &&
  !!foeOf(o.kind).rises &&
  foeOf(o.kind).size === 'human' &&
  !o.still &&
  !o.hidden &&
  !o.burning &&
  !o.form['sham'] &&
  !o.who &&
  !o.stock?.length &&
  o.layer === f.layer &&
  o !== f
export function tailor(g: Game, f: Foe, d: FoeDef, v: View) {
  const { form } = f
  form['sew'] = 0
  if (rouse(g, f, v, { pause: 0.9, lose: 7 })) {
    delete form['stitch']
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t) return
    // 刺した後は間合いを空け、糸の届く所で構え直す。
    if (v.sees && v.d < 3.8 && g.tick < (f.cool['needle'] ?? 0))
      push(g, f, d, toward(t, f), { speed: d.fast * 0.8, face: toward(f, t) })
    else go(g, f, d, t, { speed: d.fast, stop: 1.3 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  if (!isNight(g.state)) {
    idle(g, f, d)
    return
  }
  const load = form['load'] ?? 0,
    body =
      g.tick < (form['skip'] ?? 0)
        ? undefined
        : least(
            g.active.filter((o) => spare(f, o) && dist(o, f) < range && Math.abs(o.z - f.z) < 3),
            (o) => dist(o, f),
          )
  if (load >= most || (load > 1 && !body)) {
    if (!stitch(g, f, 7)) return
    // 自分の足元に重ねず、前へ下ろす。狭ければその場に置く。
    const x = f.x + Math.cos(f.facing) * 1.6,
      y = f.y + Math.sin(f.facing) * 1.6,
      z = g.space.stand(f.layer, x, y, f.z, 1)
    const open = Math.abs(z - f.z) < 0.8 && g.space.free(f.layer, x, y, z, 0.6)
    lay(g, f, form['load']!, open ? { ...f, x, y, z } : f)
    form['load'] = 0
  } else if (body) gatherUp(g, f, d, body)
  else {
    delete form['stitch']
    moan(g, f, 16)
    idle(g, f, d)
  }
}
function gatherUp(g: Game, f: Foe, d: FoeDef, body: Foe) {
  const { form } = f
  if (dist(f, body) > 1.1) {
    mood(g, f, 'wander')
    delete form['stitch']
    form['walk'] = (form['walk'] ?? 0) + 1
    go(g, f, d, body, { speed: d.walk * (form['load'] ? 0.8 : 1), stop: 0.9 })
    // 屋根の上や閉じた部屋の遺体は、しばらく諦める。
    if (form['walk'] > 45 * rate) {
      delete form['walk']
      form['skip'] = g.tick + 40 * rate
    }
    return
  }
  delete form['walk']
  face(f, d, body)
  if (!stitch(g, f, 5)) return
  body.hidden = true
  form['load'] = (form['load'] ?? 0) + 1
  mark(g, 'blood', body, 0.5)
  g.sound('drag', f, 9, { who: f.kind, by: f.id })
}
// 膝をついて縫う。決めた秒数を縫い終えた時に true。
function stitch(g: Game, f: Foe, seconds: number) {
  const { form } = f
  mood(g, f, 'work')
  halt(f)
  form['sew'] = 1
  form['stitch'] = (form['stitch'] ?? 0) + 1
  if (form['stitch'] % 54 === 20) g.sound('tendon', f, 8, { who: f.kind, by: f.id })
  if (dist(f, g.state.hero) < 13) g.hint('tailor')
  if (form['stitch'] < seconds * rate) return false
  delete form['stitch']
  return true
}
// 縫い上げた体を地面に置く。遺体と同じ扱いなので、焼くか釘を打てば起きない。
function lay(g: Game, f: Foe, n: number, at: Foe) {
  const o = spawn(g, 'sewn', { layer: at.layer, x: at.x, y: at.y, z: at.z, turn: f.facing })
  o.dead = g.tick - 9999
  o.fell = f.facing
  o.hp = 0
  o.form['nights'] = begunNight(g.state)
  o.form['parts'] = n
  mark(g, 'blood', o, 0.6)
}
// 主人公が離れていた夜の分は、明け方にまとめて縫う。目の前の遺体は消さない。
runner((g) => {
  const { state } = g,
    hour = hourOf(state),
    night = nightOf(state) + 1
  if (g.tick % 30 || hour < 5.6 || hour >= 11 || g.flag('stitched') === night) return
  g.set('stitched', night)
  for (const f of state.foes.filter((o) => o.kind === 'tailor' && o.dead === undefined)) {
    const near = state.foes
      .filter(
        (o) =>
          spare(f, o) &&
          (o.form['nights'] ?? 0) >= begunNight(state) &&
          Math.hypot(o.x - f.home.x, o.y - f.home.y) < range * 1.5 &&
          (o.layer !== state.hero.layer || dist(o, state.hero) > 26),
      )
      .toSorted((a, b) => dist(a, f.home) - dist(b, f.home))
      .slice(0, most - (f.form['load'] ?? 0))
    const n = near.length + (f.form['load'] ?? 0)
    if (!near.length || n < 2) continue
    lay(g, f, n, near[0]!)
    for (const o of near) o.hidden = true
    f.form['load'] = 0
  }
})
// 糸は細く、横へ一歩出れば外れる。掛かると引き寄せられる。盾で受ければ掛からない。
during['cast'] = (g, f, d) => {
  const a = f.act!,
    h = g.state.hero,
    b = d.blows.find((o) => o.name === 'cast')!
  if (a.t === a.beat[0]) g.sound('swing', f, 9, { by: f.id })
  if (a.struck.includes('hero') || h.dead !== undefined || h.layer !== f.layer) return
  const s = dist(f, h),
    far = (b.reach * (a.t - a.beat[0] + 1)) / a.beat[1]
  if (s > far || Math.abs(h.z - f.z) > 1.6) return
  if (Math.abs(wrap(toward(f, h) - a.aim!)) > b.arc / 2 + Math.atan2(0.25, s)) return
  if (g.space.ray(f.layer, { ...f, z: f.z + 1.2 }, { ...h, z: h.z + 1 }, 'fly') < 0.97) return
  a.struck.push('hero')
  if (harmHero(g, { harm: 8, how: b.how, from: toward(f, h), by: f.id }) !== 'hit') return
  const back = toward(h, f),
    pull = Math.max(0, s - 1.5) * 8
  h.vx += Math.cos(back) * pull
  h.vy += Math.sin(back) * pull
  g.sound('tendon', h, 9, { by: f.id })
  g.say('針の付いた糸が掛かり、引き寄せられた')
}
// 縫い合わせた遺体。体は重く、向きを変えるのが遅い。
export function sewn(g: Game, f: Foe, d: FoeDef, v: View) {
  const { form } = f,
    s = (form['stride'] = (form['stride'] ?? 0) + Math.hypot(f.vx, f.vy) / rate)
  if (s > 0.8) {
    form['stride'] = 0
    g.sound('step', f, 13, { who: f.kind, by: f.id, stuff: g.space.footing(f).stuff })
  }
  moan(g, f, 11)
  if (rouse(g, f, v, { pause: 1.1, lose: 9 })) {
    if (tryBlow(g, f, d, v, form['torn'] ? ['slam'] : undefined)) return
    const t = v.target ?? f.seen
    if (t) go(g, f, d, t, { speed: d.fast, stop: 1.6 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') search(g, f, d, d.walk)
  else idle(g, f, d)
}
