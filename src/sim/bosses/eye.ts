import { clamp, dist, toward, turnTo, wrap } from '../../core/math.ts'
import { socket } from '../../world/regions/fortress/land.ts'
import { glasses } from '../../world/regions/fortress/ward.ts'
import { isDead, type FoeDef } from '../data/foes.ts'
import { during } from '../foes/blow.ts'
import { mood } from '../foes/dead.ts'
import { rouse } from '../foes/doze.ts'
import { halt } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { hurtFoe } from '../strike.ts'

// 城塞の眼。動かずに光で城内を掃き、照らした者の居場所を城中の敵へ知らせる。
// 光は床から一定の高さを進むので、衝立や壁の裏、横の楔、階の上には届かない。
export const beam = {
  // 光の半分の角度、眼を左右へ向けられる角度、届く距離。
  half: 0.15,
  most: 0.95,
  far: 64,
  // 遮りを調べる高さと、光の届く高さの上限。
  level: 1.9,
  high: 2.6,
} as const
export const watcher = (g: Game) =>
  g.state.foes.find((f) => f.kind === 'eye' && f.dead === undefined && !f.hidden)
export const shut = (g: Game) => !!g.flag('fortressShut') || !!g.flag('stake/fortress')
export const dazzled = (g: Game, f: Foe) => g.tick < (f.form['dark'] ?? 0)
export const shining = (g: Game, f: Foe) => !shut(g) && !dazzled(g, f) && (f.form['lid'] ?? 1) > 0.5
// 誰も捕らえていない間の向き。東と西の端で一度ずつ止まる。傷つくと速く、途中で向きを返す。
export function sweep(tick: number, wild: boolean) {
  const t = tick / rate
  const s = wild
    ? Math.sin((t / 17) * Math.PI * 2) + 0.42 * Math.sin((t / 5.3) * Math.PI * 2)
    : Math.sin((t / 28) * Math.PI * 2)
  return clamp(s * 1.22, -1, 1) * beam.most
}
type Spot = { layer: number; x: number; y: number; z: number }
// 光がその体に当たっているか。画面の影と同じ高さで一度、眼から頭へもう一度確かめる。
export function lights(g: Game, f: Foe, p: Spot, tall: number) {
  if (p.layer !== f.layer || p.z - f.z > beam.high || p.z - f.z < -1.6) return false
  if (dist(f, p) > beam.far) return false
  if (Math.abs(wrap(toward(f, p) - f.facing - (f.form['yaw'] ?? 0))) > beam.half) return false
  return clearTo(g, f, p, tall)
}
function clearTo(g: Game, f: Foe, p: Spot, tall: number) {
  const { x, y, layer } = f,
    z = f.z + beam.level
  return (
    g.space.ray(layer, { x, y, z }, { x: p.x, y: p.y, z }, 'fly') > 0.97 &&
    g.space.ray(layer, { x, y, z: f.z + 3.2 }, { x: p.x, y: p.y, z: p.z + tall }) > 0.97
  )
}
export function eye(g: Game, f: Foe, d: FoeDef, _v: View) {
  const h = g.state.hero
  halt(f)
  f.form['open'] = 0
  f.form['was'] = f.form['yaw'] ?? 0
  if (shut(g)) {
    f.form['lid'] = 0
    delete f.form['held']
    mood(g, f, 'rest')
    if (g.tick % (7 * rate) === 0 && dist(f, h) < 20)
      g.sound('breath', f, 0, { who: f.kind, far: 20 })
    return
  }
  // 閉じかけたまぶたの隙から、充血した白目が覗く。叩けば深く入る。
  if (dazzled(g, f)) {
    f.form['open'] = 1
    f.form['lid'] = 0.22
    delete f.form['held']
    if (f.form['dark']! - g.tick === 3 * rate) {
      g.sound('gurgle', f, 0, { who: f.kind, far: 60 })
      g.say('まぶたが震えている。眼がまた開く')
    }
    return
  }
  f.form['lid'] = 1
  const share = f.hp / d.hp,
    hurt = share < 0.32 ? 3 : share < 0.64 || cracks(g) > 1 ? 2 : 1
  if (hurt > (f.form['phase'] ?? 1)) {
    f.form['phase'] = hurt
    g.sound('awaken', f, 0, { who: f.kind, far: 80 })
    g.news.push({ kind: 'shake', force: 0.7, long: 24 })
    g.say(
      hurt === 2
        ? '眼が充血した。光が速くなり、途中で向きを変える'
        : '眼の血管が膨れている。近くにいると、破れた血を浴びる',
    )
  }
  const wild = (f.form['phase'] ?? 1) > 1
  if (h.dead !== undefined) delete f.form['held']
  turn(g, f, wild)
  reflect(g, f)
  if (dazzled(g, f)) return
  notice(g, f)
  close(g, f, d, share)
}
// 楔を打つ音のする間は、見えない横を見ようとして、端まで向く。
function turn(g: Game, f: Foe, wild: boolean) {
  const h = g.state.hero,
    held = f.form['held'] !== undefined
  const side = (g.flag('stroke/fortress') && !held) || f.form['strain'] ? -beam.most : undefined
  const want = held ? wrap(toward(f, f.seen ?? h) - f.facing) : (side ?? sweep(g.tick, wild))
  const yaw = f.form['yaw'] ?? sweep(g.tick, wild)
  f.form['yaw'] = clamp(turnTo(yaw, want, (held ? 1.15 : 0.9) / rate), -beam.most, beam.most)
}
const cracks = (g: Game) => glasses.filter((p) => g.flag(`fortressCrack${p.id}`)).length
// 鏡に当たった光は眼へ返る。鏡は一度で割れる。
function reflect(g: Game, f: Foe) {
  for (const p of glasses) {
    if (!g.flag(`fortressGlass${p.id}`) || g.flag(`fortressCrack${p.id}`)) continue
    const off = Math.abs(wrap(Math.atan2(p.y - f.y, p.x - f.x) - f.facing - f.form['yaw']!))
    if (off > beam.half * 0.5) continue
    const way = toward(f, p),
      to = {
        layer: f.layer,
        x: p.x - Math.cos(way) * 0.9,
        y: p.y - Math.sin(way) * 0.9,
        z: g.space.ground(f.layer, p.x, p.y),
      }
    if (!clearTo(g, f, to, beam.level)) continue
    g.set(`fortressCrack${p.id}`, 1)
    f.form['flash'] = g.tick + flash
    f.form['glass'] = p.id
    g.sound('break', { ...to, z: to.z + 1.5 }, 22, { stuff: 'glass' })
    g.sound('roar', f, 0, { who: f.kind, far: 90 })
    g.news.push({ kind: 'shake', force: 0.8, long: 20 })
    delete f.act
    const n = cracks(g)
    if (n >= glasses.length) {
      g.set('fortressShut', 1)
      g.sound('awaken', f, 0, { who: f.kind, far: 90 })
      g.say('自分の光を三度見て、眼は固くまぶたを閉じた。もう開かない')
      return
    }
    f.form['dark'] = g.tick + (n > 1 ? 24 : 18) * rate
    g.say(
      n > 1
        ? '光が返り、眼がまた閉じた。血の涙が床へ落ちている。次で、開かなくなる'
        : '鏡が光を返し、眼が閉じた。城から光が消えた。長くは続かない',
    )
    hurtFoe(g, f, { harm: 90, how: 'burn', weight: 0, from: way + Math.PI, by: '' })
    return
  }
}
const grace = 13
// 光の中に少しの間いると捕まる。捕まると光が後を追い、城中の敵が集まる。
function notice(g: Game, f: Foe) {
  const h = g.state.hero,
    hit = h.dead === undefined && !h.hidden && lights(g, f, h, h.crouch ? 1 : 1.6)
  f.form['caught'] = clamp((f.form['caught'] ?? 0) + (hit ? 1 : -0.5), 0, grace)
  if (hit) {
    f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    f.target = 'hero'
  }
  if (f.form['held'] === undefined) {
    if (hit && f.form['caught'] < 2) g.sound('gaze', f, 0, { who: f.kind, far: 80 })
    if (f.form['caught'] < grace) {
      if (f.mind !== 'idle') mood(g, f, 'idle')
      return
    }
    f.form['held'] = g.tick
    mood(g, f, 'chase')
    g.sound('shriek', f, 0, { who: f.kind, far: 90 })
    if (g.once('fortressFound')) g.say('光が止まった。城中の足音が、こちらへ向きを変えた')
    else g.say('光に捕まった。物陰へ入るまで、追ってくる')
  }
  const since = g.tick - f.seen!.t
  if (since > 4 * rate) {
    delete f.form['held']
    f.form['caught'] = 0
    f.aware = 0
    mood(g, f, 'idle')
    g.say('光が、また城内を探し始めた')
    return
  }
  if (hit && g.tick % 15 === 0) call(g, f, (g.tick - f.form['held']) / rate)
}
// 照らされた所を、近い者から順に知る。眠っている者も起きる。
function call(g: Game, f: Foe, long: number) {
  const h = g.state.hero,
    within = 24 + long * 12
  for (const o of g.active) {
    if (o === f || o.dead !== undefined || o.layer !== h.layer || o.rise !== undefined) continue
    if (!isDead(o.kind) && o.kind !== 'harpy' && o.kind !== 'wyvern') continue
    if (dist(o, h) > within || o.form['fixed']) continue
    if (o.form['doze']) {
      if (dist(o, h) < within * 0.7) rouse(g, o)
      continue
    }
    if (o.mind === 'chase') {
      if (o.seen && g.tick - o.seen.t > 20) o.seen = { ...f.seen! }
      continue
    }
    o.seen = { ...f.seen! }
    o.target = 'hero'
    o.aware = Math.max(o.aware, 0.8)
    if (o.mind !== 'wary' && o.mind !== 'notice') mood(g, o, 'wary')
  }
}
// 広間の中での攻撃。前はにらみ、すぐ近くは破れる血管。どちらも長い予備動作がある。
function close(g: Game, f: Foe, d: FoeDef, share: number) {
  const h = g.state.hero
  if (f.act || h.dead !== undefined || h.layer !== f.layer || Math.abs(h.z - f.z) > beam.high)
    return
  const s = dist(f, h)
  if (Math.hypot(h.x - socket.x, h.y - socket.y) > 11.4) return
  // 近くで打たれ続けると、血管が膨れて破れる。
  const sore = (f.form['sore'] ?? d.hp) - f.hp
  f.form['sore'] ??= f.hp
  if (g.tick >= (f.cool['burst'] ?? 0) && s < spray && (sore > 60 || share < 0.32)) {
    f.form['sore'] = f.hp
    f.cool['burst'] = g.tick + 9 * rate
    f.act = { name: 'burst', t: 0, beat: [36, 6, 78], struck: [], aim: f.facing }
    g.sound('gurgle', f, 0, { who: f.kind, far: 40 })
    return
  }
  const off = Math.abs(wrap(toward(f, h) - f.facing))
  if (g.tick < (f.cool['glare'] ?? 0) || off > beam.most + 0.2 || !clearTo(g, f, h, 1)) return
  f.cool['glare'] = g.tick + (share < 0.64 ? 5 : 7.5) * rate
  f.act = { name: 'glare', t: 0, beat: [38, 14, 34], struck: [], aim: toward(f, h) }
  g.sound('gaze', f, 0, { who: f.kind, far: 60 })
}
// 攻撃の間も続く動き。にらむ前の溜めは相手を追い、最後の一息だけ止まるので、横へ避けられる。
// 血を噴いた後は、しぼんだ所へ深く打ち込める。
export function strain(g: Game) {
  const f = watcher(g),
    a = f?.act
  if (!f || !a) return
  if (a.name === 'burst') f.form['open'] = a.t > a.beat[0] + a.beat[1] ? 1 : 0
  if (a.name !== 'glare') return
  const yaw = f.form['yaw'] ?? 0
  f.form['was'] = yaw
  if (a.t > a.beat[0] * 0.74) return
  const want = clamp(wrap(toward(f, g.state.hero) - f.facing), -beam.most, beam.most)
  f.form['yaw'] = turnTo(yaw, want, 1.7 / rate)
}
// 溜めの間は光が細く絞られ、最後の一息だけ向きが止まる。
const glareHalf = 0.24
during['glare'] = (g, f) => {
  const a = f.act!,
    h = g.state.hero
  if (f.kind !== 'eye' || a.struck.length || h.dead !== undefined || h.layer !== f.layer) return
  if (h.act?.name === 'dodge' || h.z - f.z > beam.high) return
  if (Math.abs(wrap(toward(f, h) - f.facing - f.form['yaw']!)) > glareHalf) return
  if (dist(f, h) > 18 || !clearTo(g, f, h, h.crouch ? 1 : 1.6)) return
  a.struck.push('hero')
  harmHero(g, { harm: 30, how: 'burn', from: toward(f, h), by: f.kind, heavy: true, push: 2.4 })
}
export const spray = 5.2
during['burst'] = (g, f) => {
  const a = f.act!,
    h = g.state.hero
  if (f.kind !== 'eye') return
  if (a.t === a.beat[0]) {
    g.sound('burst', f, 26, { who: f.kind, by: f.id })
    g.news.push({ kind: 'shake', force: 0.7, long: 14 })
  }
  if (a.struck.length || h.dead !== undefined || h.layer !== f.layer) return
  if (h.act?.name === 'dodge' || dist(f, h) > spray || h.z - f.z > beam.high) return
  a.struck.push('hero')
  h.vein = Math.min(100, h.vein + 2)
  harmHero(g, { harm: 26, how: 'crush', from: toward(f, h), by: f.kind, heavy: true, push: 4.5 })
}
// 画面へ渡す光。溜めの間は細く、にらむ瞬間は広く強い。鏡が割れる時は、返った光も一瞬だけ見せる。
export const flash = 26
export function rays(g: Game, k: number) {
  const f = watcher(g)
  if (!f || f.layer !== g.state.hero.layer) return []
  const yaw = f.form['yaw'] ?? 0,
    was = f.form['was'] ?? yaw,
    left = ((f.form['flash'] ?? 0) - g.tick - k) / flash,
    red = ((f.form['phase'] ?? 1) - 1) / 2
  const own = { layer: f.layer, x: f.x, y: f.y, z: f.z, red, key: 'glare' }
  if (left > 0) {
    const p = glasses.find((o) => o.id === f.form['glass'])!,
      back = toward(p, f)
    return [
      { ...own, turn: f.facing + yaw, half: beam.half, power: 1.4 * left },
      {
        ...own,
        x: p.x + Math.cos(back),
        y: p.y + Math.sin(back),
        turn: back,
        half: 0.09,
        power: 3.4 * left,
        key: `glass${p.id}`,
      },
    ]
  }
  if (!shining(g, f)) return []
  const a = f.act?.name === 'glare' ? f.act : undefined,
    wind = a ? clamp(a.t / a.beat[0]) : 0,
    fired = a ? a.t >= a.beat[0] && a.t < a.beat[0] + a.beat[1] : false
  return [
    {
      ...own,
      turn: f.facing + was + (yaw - was) * k,
      half: fired ? glareHalf : beam.half * (1 - 0.6 * wind),
      power: (fired ? 3.4 : 1 + wind * 0.5) * (f.form['held'] === undefined ? 1 : 1.25),
    },
  ]
}
