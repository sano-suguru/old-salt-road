import { dist, toward, turnTo } from '../core/math.ts'
import type { Post } from '../world/site.ts'
import { foeOf } from './data/foes.ts'
import type { Game } from './game.ts'
import { folkIds, hourOf, isNight, nightOf, rate, type Folk, type FolkId } from './state.ts'

// 村の見張り。ひと晩を起きて過ごす人を出すには、残る家の世話をする人も要る。
export const watchFrom = 3
const watchThrough = 4
const able: readonly FolkId[] = ['jost', 'berta', 'mathis']
export const living = (g: Game) =>
  folkIds.filter((id) => {
    const f = g.state.folk[id]
    return f.alive && f.invited && f.place === 'home'
  })
// 今夜の当番。人数が少ない間は、夜半過ぎに下りて眠る。
export function onWatch(g: Game): { id: FolkId; through: boolean } | undefined {
  const all = living(g),
    list = able.filter((id) => all.includes(id))
  if (all.length < watchFrom || !list.length || g.state.after || g.flag('closed')) return undefined
  return {
    id: list[Math.max(0, nightOf(g.state)) % list.length]!,
    through: all.length >= watchThrough,
  }
}
export function watching(g: Game, id: FolkId) {
  const hour = hourOf(g.state),
    w = hour >= 18.4 || hour < 6.2 ? onWatch(g) : undefined
  return w?.id === id && (w.through || hour > 12 || hour < 1)
}
const seesTo = 75
export const winds = ['東', '南東', '南', '南西', '西', '北西', '北', '北東'] as const
export const wind = (a: number) => winds[(Math.round((a / Math.PI) * 4) + 16) % 8]!
const cries: Record<string, readonly [few: string, many: string]> = {
  jost: ['から来るぞ。戸を閉めろ', 'だ。数えるな、中へ入れ'],
  berta: ['に、何かいる。鎧を着て', 'から、たくさん来る。火を絶やさないで'],
  mathis: ['に影だ。水の者じゃない', 'が、人影で埋まってる。門から出るな'],
}
export const watchPost = (g: Game, id: FolkId): Post | undefined =>
  g.site.posts.find((p) => p.use === 'place' && p.data?.['watch'] && p.data['who'] === id)
// 当番が台の上にいれば、近づく者を鐘と声で知らせる。
export function watch(g: Game) {
  const { state } = g,
    { hero } = state
  const f = able.map((id) => state.folk[id]).find((v) => watching(g, v.id)),
    p = f && watchPost(g, f.id),
    up = !!f && !!p && dist(f, p) < 1.2 && Math.abs(f.z - p.z) < 0.6
  if (!!g.flag('watchLit') !== up) g.set('watchLit', up ? 1 : 0)
  if (up) state.flags[`watched/${f.id}`] ??= 1
  if (!f || !p || !up || f.scared > 0) return
  if (f.act?.name === 'work') {
    ring(g, f)
    return
  }
  if (state.tick % 10 || !isNight(state) || hero.layer || dist(hero, p) > 110) return
  const news = g.active.filter(
    (o) =>
      o.dead === undefined &&
      !o.hidden &&
      !o.layer &&
      !o.form['told'] &&
      (o.passing || o.mind === 'chase') &&
      foeOf(o.kind).size !== 'small' &&
      dist(o, p) < seesTo,
  )
  const first = news.toSorted((a, b) => dist(a, p) - dist(b, p))[0]
  if (!first) return
  // 同じ側から続けて来る者は、一度にまとめて知らせる。
  const band = news.filter((o) => dist(o, first) < 26)
  for (const o of band) o.form['told'] = 1
  const many = band.length > 3,
    way = toward(p, first)
  f.act = {
    name: 'work',
    t: 0,
    beat: [4, (many ? 6 : 2) * 14, 8],
    struck: [],
    form: { way },
  }
  g.say(`見張り台の声「${wind(way)}${cries[f.id]![many ? 1 : 0]}」`)
  if (hero.asleep) delete hero.asleep
}
function ring(g: Game, f: Folk) {
  const a = f.act!
  a.t++
  f.facing = turnTo(f.facing, a.form?.['way'] ?? f.facing, 0.2)
  // 少ない時は二度、群れの時は続けて六度鳴らす。
  if (a.t >= a.beat[0] && a.t < a.beat[0] + a.beat[1] && (a.t - a.beat[0]) % 14 === 0)
    g.sound('bell', { ...f, z: f.z + 1.6 }, 0, { far: 110 })
  if (a.t > a.beat[0] + a.beat[1] + a.beat[2]) delete f.act
}
// 梯子で台へ上り下りする。扱った時は true を返す。
export function scale(
  g: Game,
  f: Folk,
  p: Post,
  walk: (g: Game, f: Folk, to: Post, speed: number) => void,
) {
  const up = !!p.data?.['watch'],
    c = g.site.climbs.find(
      (v) =>
        v.layer === f.layer &&
        v.z1 - v.z0 > 4 &&
        (!v.when || g.space.on(v.when)) &&
        Math.hypot(v.x - (up ? p : f).x, v.y - (up ? p : f).y) < 3,
    )
  if (!c) return false
  const side = (s: number) => ({ x: c.x + Math.cos(c.turn) * s, y: c.y + Math.sin(c.turn) * s }),
    high = f.z > c.z0 + 0.6
  if (!up && !high) return false
  if (up && f.z >= c.z1 - 0.05) {
    step(f, p, p.z)
    return true
  }
  const foot = up ? side(-0.5) : side(0.55),
    on = f.act?.name === 'climb'
  if (!on && Math.hypot(foot.x - f.x, foot.y - f.y) > 0.6) {
    if (high) step(f, foot, c.z1)
    else walk(g, f, { ...p, ...foot, z: c.z0 }, 1.25)
    return true
  }
  f.act ??= { name: 'climb', t: 0, beat: [1, 99999, 1], struck: [] }
  f.act.t++
  delete f.path
  f.vx = f.vy = 0
  Object.assign(f, side(-0.36))
  f.facing = c.turn
  f.z += (up ? 1.1 : -1.1) / rate
  if (up ? f.z >= c.z1 : f.z <= c.z0) {
    Object.assign(f, side(up ? 0.55 : -0.5), { z: up ? c.z1 : c.z0 })
    delete f.act
  }
  return true
}
// 台の床の上は狭いので、まっすぐ歩く。
function step(f: Folk, to: { x: number; y: number }, z: number) {
  const a = toward(f, to),
    d = Math.min(1 / rate, dist(f, to))
  f.facing = turnTo(f.facing, a, 0.16)
  f.vx = Math.cos(a)
  f.vy = Math.sin(a)
  f.x += f.vx * d
  f.y += f.vy * d
  f.z = z
}
