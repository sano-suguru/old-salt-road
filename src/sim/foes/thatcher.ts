import { clamp, dist, toward, turnTo, type Spot } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import type { Pos } from '../../world/site.ts'
import { harmHero } from '../hurt.ts'
import { hourOf, isNight, rate, type Foe } from '../state.ts'
import { print } from '../tracks.ts'
import { settleSeat } from './spawn.ts'
import type { View } from './sense.ts'

// 屋根葺き。日が暮れると村の外で起き、街道の脇から都の屋根へ渡り、夜明け前に戻る。
// 体は屋根より高い所にあり、地面にいる者の刃は届かない。倒せないので、隠れて通り過ぎるのを待つ。
// 足音と灯りと動く姿に気づくと、立ち止まって体を起こし、顔を見せてから針を突き下ろす。
const pts = (...v: number[]): Spot[] =>
  Array.from({ length: v.length / 2 }, (_, i) => ({ x: v[i * 2]!, y: v[i * 2 + 1]! }))
// oxfmt-ignore
export const round = pts(
  604, 206, 655, 205, 731, 194, 806, 211, 872, 245, 905, 284, 933, 322, 948, 331, 962, 330,
  978, 341, 962, 345, 947, 343, 931, 334, 895, 298, 859, 266, 798, 235, 728, 218, 655, 230,
  612, 224, 604, 206,
)
const legs = round.slice(1).map((q, i) => dist(q, round[i]!))
export const whole = legs.reduce((a, b) => a + b, 0)
const speed = { walk: 1.6, hunt: 3 } as const
// 立ち始める時刻。
const dusk = 19.2
export function along(far: number): Spot & { turn: number } {
  let s = clamp(far, 0, whole - 0.01),
    i = 0
  while (s > legs[i]!) s -= legs[i++]!
  const a = round[i]!,
    b = round[i + 1]!,
    u = s / legs[i]!
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, turn: toward(a, b) }
}
// 今の時刻に着いているはずの、道のりの長さ。
export const due = (g: Game) => {
  const h = hourOf(g.state)
  return isNight(g.state)
    ? clamp(((h + 24 - dusk) % 24) * 80 * speed.walk * Number(h >= dusk || h < 6), 0, whole)
    : 0
}
const limbs = [
  [-0.6, -2.5],
  [-1.2, 2.5],
  [6, -3],
  [5.4, 2.9],
] as const
const high = 14
const roof = (g: Game, x: number, y: number) =>
  g.space.stand(0, x, y, g.space.ground(0, x, y) + high)
export const wanderer = (g: Game) => g.state.foes.find((f) => f.kind === 'thatcher')
// 遠くにいる間と、主人公が眠っている間は、時刻だけで居場所を決める。
export function wend(g: Game) {
  if (g.tick % 15) return
  let f = wanderer(g)
  if (!f) {
    const s = g.site.seats.find((o) => o.kind === 'thatcher')
    if (!s || g.state.spent[s.id]) return
    f = settleSeat(g, s)
    f.aloft = 0
  }
  if (f.dead !== undefined || (g.active.includes(f) && !g.state.hero.asleep)) return
  const far = due(g),
    p = along(far),
    up = far > 0 && far < whole
  Object.assign(f, { x: p.x, y: p.y, z: g.space.ground(0, p.x, p.y), facing: p.turn })
  Object.assign(f.home, { x: f.x, y: f.y, z: f.z, turn: f.facing })
  f.form['far'] = far
  f.form['awake'] = up ? 1 : 0
  f.aloft = up ? high - 4 : 0
  calm(g, f, 0)
  // 足の置き場は、姿が見える近さになってから探す。
  if (up && dist(f, g.state.hero) < 160) for (let i = 0; i < limbs.length; i++) plant(g, f, i, 0)
  else for (let i = 0; i < limbs.length; i++) for (const k of ['x', 'y', 'z']) delete f.form[k + i]
}
function calm(g: Game, f: Foe, long: number) {
  f.mind = 'wander'
  f.since = g.tick
  f.aware = 0
  delete f.act
  delete f.seen
  for (const k of ['aims', 'felt', 'lost', 'inside']) delete f.form[k]
  f.form['deaf'] = g.tick + long * rate
}
// 次の置き場。近くに屋根があれば棟を選び、人の真上は避ける。
function plant(g: Game, f: Foe, i: number, lead: number) {
  const [a, b] = limbs[i]!,
    c = Math.cos(f.facing),
    s = Math.sin(f.facing),
    x = f.x + (a + lead) * c - b * s,
    y = f.y + (a + lead) * s + b * c,
    h = g.state.hero
  let best = -99
  const { form } = f
  for (let j = 0; j < 17; j++) {
    const r = j ? (j > 8 ? 1.9 : 1) : 0,
      p = { x: x + Math.cos(j * 0.785) * r, y: y + Math.sin(j * 0.785) * r },
      z = roof(g, p.x, p.y),
      rise = z - g.space.ground(0, p.x, p.y)
    const near = !h.layer && dist(p, h) < 2.2 && h.z < z + 2,
      v = Math.min(rise, 6) - r * 0.7 - (near ? 50 : 0)
    if (v <= best) continue
    best = v
    form[`x${i}`] = p.x
    form[`y${i}`] = p.y
    form[`z${i}`] = z
  }
}
const spot = (f: Foe, i: number) => ({
  layer: 0,
  x: f.form[`x${i}`] ?? f.x,
  y: f.form[`y${i}`] ?? f.y,
  z: f.form[`z${i}`] ?? f.z,
})
const quake = (g: Game, p: Spot, force: number, far: number) => {
  const d = dist(p, g.state.hero)
  if (!g.state.hero.layer && d < far)
    g.news.push({ kind: 'shake', force: force * (1 - d / far), long: 9 })
}
// 左足、針を持つ左手、右足、右手の順に、一つずつ運ぶ。
const order = [0, 2, 1, 3] as const
const stride = 1.7
function walk(g: Game, f: Foe, turn: number, v: number, d: FoeDef) {
  const { form } = f
  f.facing = turnTo(f.facing, turn, d.turn / rate)
  f.vx = Math.cos(turn) * v
  f.vy = Math.sin(turn) * v
  f.x += f.vx / rate
  f.y += f.vy / rate
  f.z += (g.space.ground(0, f.x, f.y) - f.z) * 0.06
  Object.assign(f.home, { x: f.x, y: f.y, z: f.z, turn: f.facing })
  form['gone'] = (form['gone'] ?? stride) + v / rate
  if (form['gone'] < stride) return
  form['gone'] -= stride
  form['beat'] = ((form['beat'] ?? 0) + 1) % order.length
  form['pace'] = v > 2 ? 0.7 : 1
  plant(g, f, order[form['beat']]!, v * form['pace'] + stride)
  form['land'] = g.tick + Math.round(form['pace'] * rate)
}
// 足が着いた音。屋根では瓦と垂木が鳴る。
function footfall(g: Game, f: Foe) {
  if (f.form['land'] !== g.tick) return
  const p = spot(f, order[f.form['beat'] ?? 0]!),
    tiles = p.z - g.space.ground(0, p.x, p.y) > 1.5
  g.sound('step', p, 0, {
    who: f.kind,
    far: 58,
    stuff: tiles ? 'wood' : g.space.footing(p).stuff,
  })
  const i = order[f.form['beat'] ?? 0]!
  if (i < 2) print(g, p, 'giant', f.facing, i === 0, 2.4)
  quake(g, p, tiles ? 0.32 : 0.45, 30)
}
// 立っている足には、突き当たる。
function posts(g: Game, f: Foe) {
  const h = g.state.hero
  if (h.layer || h.dead !== undefined) return
  for (let i = 0; i < 2; i++) {
    const p = spot(f, i),
      d = dist(p, h)
    if (d > 0.75 || Math.abs(p.z - h.z) > 1.4 || f.form['x0'] === undefined) continue
    const a = d > 0.01 ? toward(p, h) : 0
    h.x = p.x + Math.cos(a) * 0.75
    h.y = p.y + Math.sin(a) * 0.75
    g.space.push(h, 0.27, 1.7)
  }
}
const tip = 1.1
// 針を突き下ろす。予備動作の後半は狙いを変えないので、走れば外へ出られる。
// 屋根の下も貫くが、先に天井から埃が落ちる。
function press(g: Game, f: Foe, d: FoeDef) {
  const a = f.act!,
    { form } = f,
    h = g.state.hero,
    [wind, hit, rest] = a.beat
  a.t++
  if (a.name === 'press' && f.seen && a.t < wind * 0.62) {
    form['hx']! += (f.seen.x - form['hx']!) * 0.3
    form['hy']! += (f.seen.y - form['hy']!) * 0.3
    form['hz'] = f.seen.z
  }
  const p = { layer: 0, x: form['hx']!, y: form['hy']!, z: form['hz']! },
    room = g.site.room({ ...p, z: p.z + 0.2 }),
    top = roof(g, p.x, p.y),
    covered = top > p.z + 1.4
  // 床が二つ以上ある家では、下の階まで届かない。
  if (top > p.z + 5.5) p.z = top - 3
  // 部屋の中からは、貫いて来る針だけが見える。
  form['inside'] = Number(!!g.site.room({ ...h, z: h.z + 0.2 }))
  f.facing = turnTo(f.facing, toward(f, p), d.turn / rate)
  if (covered && [0.3, 0.55, 0.8].some((u) => a.t === Math.round(wind * u)))
    g.sound('creak', { ...p, z: room ? room.z + room.tall : top }, 0, { who: f.kind, far: 30 })
  if (a.t === wind + 2) {
    g.sound(covered ? 'splinter' : 'crash', p, 22, {
      by: f.id,
      far: 46,
      stuff: covered ? 'wood' : 'stone',
    })
    quake(g, p, 1, 26)
    const far = dist(p, h)
    if (h.layer || h.dead !== undefined || Math.abs(h.z - p.z) > 2) return
    if (far < tip)
      harmHero(g, {
        harm: 40,
        how: 'pierce',
        by: f.id,
        from: toward(f, h),
        heavy: true,
        push: 1.6,
      })
    else if (far < tip + 1.1) h.stagger = Math.max(h.stagger, 9)
  }
  if (a.t < wind + hit + rest) return
  delete f.act
  delete form['aims']
  delete form['inside']
}
function lower(g: Game, f: Foe, name: 'press' | 'feel', at: Pos) {
  f.act = {
    name,
    t: 0,
    beat: name === 'press' ? [38, 6, 46] : [56, 6, 60],
    struck: [],
  }
  Object.assign(f.form, { aims: 1, hx: at.x, hy: at.y, hz: at.z })
  f.cool['press'] = g.tick + 130
  g.sound('heave', { ...f, z: f.z + high }, 0, { who: f.kind, far: 50 })
}
export function thatcher(g: Game, f: Foe, d: FoeDef, v: View) {
  const { state } = g,
    { form } = f,
    h = state.hero
  f.hp = d.hp
  delete f.burning
  f.vx = f.vy = 0
  form['awake'] ??= 0
  form['far'] ??= 0
  const night = isNight(state) && due(g) > 0
  if (form['far'] <= 0 || form['far'] >= whole) {
    // 村の外でうずくまり、夜を待つ。
    if (!night || due(g) >= whole) {
      form['awake'] = Math.max(0, form['awake'] - 1 / (7 * rate))
      form['far'] = 0
      f.aloft = form['awake'] * (high - 4)
      f.mind = 'rest'
      f.aware = 0
      for (let i = 0; i < limbs.length; i++) for (const k of ['x', 'y', 'z']) delete form[k + i]
      return
    }
    form['awake'] = Math.min(1, form['awake'] + 1 / (7 * rate))
    f.aloft = form['awake'] * (high - 4)
    if (g.tick % 34 === 0) {
      g.sound(form['awake'] < 0.2 ? 'drag' : 'heave', f, 0, { who: f.kind, far: 60 })
      quake(g, f, 0.4, 40)
    }
    if (form['awake'] < 1) return
    form['far'] = 0.01
    calm(g, f, 4)
  }
  f.aloft = high - 4
  posts(g, f)
  footfall(g, f)
  if (f.act) {
    press(g, f, d)
    return
  }
  const age = g.tick - f.since
  if (f.mind === 'notice') {
    if (f.seen) f.facing = turnTo(f.facing, toward(f, f.seen), (d.turn * 0.7) / rate)
    if (v.sees && f.aware >= 0.8 && age > 1.6 * rate) {
      f.mind = 'chase'
      f.since = g.tick
      form['lost'] = 0
      g.sound('moan', { ...f, z: f.z + high }, 0, { who: f.kind, far: 80 })
    } else if (age > 5 * rate) calm(g, f, 5)
    return
  }
  if (f.mind === 'chase') {
    form['lost'] = v.sees ? 0 : (form['lost'] ?? 0) + 1
    const t = f.seen,
      way = along(form['far'])
    if (!t || !night || h.dead !== undefined || dist(f, way) > 46) {
      calm(g, f, 8)
      return
    }
    // 見失うと、最後に見た所へ針を一度突き、道へ戻る。
    if (form['lost'] > 3 * rate) {
      if (form['felt'] || dist(f, t) > 12) calm(g, f, 12)
      else {
        form['felt'] = 1
        lower(g, f, 'feel', t)
      }
      return
    }
    f.facing = turnTo(f.facing, toward(f, t), d.turn / rate)
    if (v.sees && v.d < 9.5 && g.tick >= (f.cool['press'] ?? 0)) lower(g, f, 'press', t)
    else if (dist(f, t) > 6) walk(g, f, toward(f, t), speed.hunt, d)
    return
  }
  if ((v.sees || v.heard) && f.aware > 0.3 && g.tick > (form['deaf'] ?? 0) && night) {
    f.mind = 'notice'
    f.since = g.tick
    // 続いていた引きずる音が、ここで止む。
    g.sound('hush', { ...f, z: f.z + high }, 0, { who: f.kind, far: 60 })
    g.hint('thatcher')
    return
  }
  // 道から離れた後は、まっすぐ道へ戻る。
  const at = along(form['far']),
    off = dist(f, at)
  if (off < 3) form['far'] = Math.min(whole, form['far'] + speed.walk / rate)
  const next = along(form['far'] + 3)
  if (off < 0.4) walk(g, f, next.turn, speed.walk, d)
  else walk(g, f, toward(f, off < 3 ? next : at), speed.walk * (off < 3 ? 1.04 : 1.3), d)
  if (g.tick % 46 === 0)
    g.sound('drag', { ...f, z: roof(g, f.x, f.y) }, 0, {
      who: f.kind,
      far: 62,
      vary: (g.tick % 5) / 5,
    })
}
