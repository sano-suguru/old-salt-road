import { clamp, dist, ease, toward, turnTo } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { deeds, start, strikeHero, tryBlow } from './blow.ts'
import { age, mood } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 空の敵。地面からの高さ aloft を持ち、壁を越えて飛ぶ。屋根の下までは追えない。
const dt = 1 / rate
function wing(f: Foe, d: FoeDef, way: number, speed: number, high: number, k = 0.06) {
  f.facing = turnTo(f.facing, way, d.turn * dt)
  f.vx += (Math.cos(f.facing) * speed - f.vx) * k
  f.vy += (Math.sin(f.facing) * speed - f.vy) * k
  f.aloft = Math.max(0.01, (f.aloft ?? 0) + clamp((high - (f.aloft ?? 0)) * 0.06, -0.24, 0.16))
  f.running = true
}
const covered = (g: Game) =>
  !!g.site.room({ ...g.state.hero, z: g.state.hero.z + 0.2 }) || g.state.hero.layer > 0
function flap(g: Game, f: Foe, every: number, loud = 0) {
  if ((g.tick + f.seed) % every === 0) g.sound('wing', f, loud, { who: f.kind, far: 20, by: f.id })
}
// 爪で払う間は、主人公の高さまで降りてから上がる。
export function stoop(f: Foe) {
  const a = f.act!
  if (a.name !== 'dive' || !f.aloft) return
  const [wind, hit] = a.beat,
    to = a.t < wind + hit ? 0.7 : 2.6
  f.aloft += (to - f.aloft) * 0.16
}
deeds['shriek'] = (g, f) => {
  g.sound('shriek', { ...f, z: f.z + (f.aloft ?? 0) }, 44, { who: f.kind, by: f.id })
  const h = g.state.hero
  // 叫びを聞いた者は、主人公の居場所を知る。
  for (const o of g.active)
    if (
      o !== f &&
      o.dead === undefined &&
      o.layer === h.layer &&
      dist(o, h) < 38 &&
      o.kind !== 'harpy'
    ) {
      o.aware = Math.min(1, o.aware + 0.7)
      o.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
      o.target = 'hero'
    }
}
export function harpy(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  if (f.mind === 'chase') {
    flap(g, f, 11)
    if (covered(g) || (!v.sees && age(g, f) > 12) || v.d > 40) {
      mood(g, f, 'wander')
      f.aware = 0.2
      return
    }
    // 真上を回って叫び、時々爪で払う。
    const a = (g.tick / rate) * 1.1 + trait(f.seed, 2) * 6,
      to = { x: h.x + Math.cos(a) * 3.2, y: h.y + Math.sin(a) * 3.2 }
    if (g.tick > (f.cool['shriek'] ?? 0) && v.d < 9) {
      f.cool['shriek'] = g.tick + 150 + (f.seed % 60)
      f.act = { name: 'shriek', t: 0, beat: [12, 20, 10], struck: [] }
      return
    }
    if (f.hp < d.hp || age(g, f) > 7) {
      if (
        (f.aloft ?? 0) < 3.4 &&
        tryBlow(g, f, d, { ...v, target: { ...h, z: f.z, id: 'hero', r: 0.3, tall: 1.7 } })
      )
        return
      wing(f, d, toward(f, h), d.walk, 2.6)
      return
    }
    wing(f, d, toward(f, to), d.fast * 0.8, 4.2)
    return
  }
  if (f.aware >= 1 && v.target) {
    mood(g, f, 'chase')
    g.sound('wing', f, 14, { who: f.kind, by: f.id })
    return
  }
  // 屋根や柱の上の止まり木へ戻る。
  const s = dist(f, f.home)
  if (s > 0.7) {
    flap(g, f, 13)
    wing(f, d, toward(f, f.home), Math.min(d.walk, 0.6 + s), clamp(s * 0.7, 0.4, 7))
    f.z += (f.home.z - f.z) * 0.02
    return
  }
  f.aloft = 0
  f.x = f.home.x
  f.y = f.home.y
  f.z = f.home.z
  f.vx = f.vy = 0
  f.running = false
  mood(g, f, 'idle')
  if (v.sees) f.facing = turnTo(f.facing, toward(f, h), 0.04)
  if (g.random('harpy')() < 0.002) g.sound('mutter', f, 0, { who: f.kind, far: 22 })
}
// 急降下を始める距離と、その前に羽をたたんで狙う間。影も体も画面に入る近さで止まってから来る。
export const stoops = { near: 7, far: 14, wait: 1.1 * rate } as const
// 追うのは、巣からこの距離（m）まで。城塞の北の岩場から崖の割れ目までの道は、この外に置く。
const territory = 36
export function wyvern(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    s = f.form['swoop'] ?? 0
  const high = 15
  if (f.mind === 'chase' && !covered(g)) {
    const aims = f.form['aims'] ?? 0
    if ((f.aloft ?? 0) > 0 && !aims) flap(g, f, 16)
    if (aims) {
      f.vx *= 0.86
      f.vy *= 0.86
      f.facing = turnTo(f.facing, toward(f, h), 0.12)
      f.act!.t++
      if ((f.form['aims'] = aims - 1) > 0) return
      delete f.form['aims']
      // 距離に合わせて、主人公の所でいちばん低くなるように降りる。
      f.form['swoop'] = 1
      f.form['span'] = Math.max(20, Math.round((v.d / d.fast) * rate))
      f.form['way'] = toward(f, { x: h.x + h.vx * 0.6, y: h.y + h.vy * 0.6 })
      return
    }
    if (s) {
      // 急降下。叫びと、たたんだ羽の影の後に来る。
      f.form['swoop'] = s + 1
      const span = f.form['span']!,
        k = s / span
      // 降り始めだけ狙いを合わせる。後は向きを変えないので、横へ走るか避ければ外れる。
      if (k < 0.3) f.form['way'] = turnTo(f.form['way']!, toward(f, h), 0.03)
      const way = f.form['way']!
      f.vx = Math.cos(way) * d.fast
      f.vy = Math.sin(way) * d.fast
      f.facing = way
      f.aloft =
        k < 1 ? high * (1 - ease(k)) * 0.72 + 1.1 : Math.min(high, 1.1 + ((s - span) / 46) * 14)
      if (s === 1) g.sound('wing', f, 0, { who: f.kind, far: 46 })
      if (f.act) f.act.t++
      if (
        k > 0.8 &&
        s < span + 14 &&
        !f.form['hit'] &&
        dist(f, h) < 1.6 &&
        (f.aloft ?? 9) < 2.6 &&
        h.dead === undefined
      ) {
        f.form['hit'] = 1
        strikeHero(
          g,
          f,
          d,
          d.blows.find((o) => o.name === 'snatch')!,
        )
        // 掴んで放り投げる。
        h.vz = 3.4
        h.z += 0.1
        h.vx += Math.cos(way) * 7
        h.vy += Math.sin(way) * 7
      }
      if (s > span + 32) {
        delete f.form['swoop']
        delete f.form['hit']
        delete f.act
        f.cool['swoop'] = g.tick + 170 + (f.seed % 80)
        f.form['dives'] = (f.form['dives'] ?? 0) + 1
      }
      return
    }
    // 何度か降りた後は、地上で噛みつく。その間が反撃の時。
    if ((f.form['dives'] ?? 0) >= 3 && v.d < 16) {
      if ((f.aloft ?? 0) > 0.2) {
        f.aloft = Math.max(0, f.aloft! - 0.16)
        f.vx *= 0.94
        f.vy *= 0.94
        face(f, d, h)
        if (f.aloft < 0.2) {
          f.aloft = 0
          f.form['ground'] = g.tick
          g.sound('crash', f, 26, { who: f.kind, by: f.id, stuff: 'earth' })
        }
        return
      }
      if (g.tick - (f.form['ground'] ?? 0) > 13 * rate || f.hp < d.hp * 0.3) {
        f.form['dives'] = 0
        f.aloft = 0.3
        g.sound('wing', f, 24, { who: f.kind, by: f.id })
        return
      }
      if (tryBlow(g, f, d, v, ['bite', 'tail'])) return
      go(g, f, d, h, { speed: 1.7, stop: 1.6 })
      return
    }
    if (
      g.tick > (f.cool['swoop'] ?? 0) &&
      v.sees &&
      v.d > stoops.near &&
      v.d < stoops.far &&
      (f.aloft ?? 0) > high * 0.6
    ) {
      f.form['aims'] = stoops.wait
      const wind = stoops.wait + Math.round((v.d / d.fast) * rate * 0.9)
      f.act = { name: 'dive', t: 0, beat: [wind, 14, 10], struck: [], aim: toward(f, h) }
      g.sound('shriek', f, 0, { who: f.kind, far: 46 })
      return
    }
    // 見失ったまま時間がたつか、縄張りから離れれば、元の空へ帰る。
    if (f.aware <= 0 || dist(f.home, h) > territory) {
      mood(g, f, 'wander')
      f.aware = 0
    }
    const a = toward(h, f) + 0.75,
      to = { x: h.x + Math.cos(a) * 11, y: h.y + Math.sin(a) * 11 }
    wing(f, d, toward(f, to), d.walk, high)
    return
  }
  if (f.mind === 'chase') {
    if (age(g, f) > 6) {
      mood(g, f, 'wander')
      f.aware = 0
    }
    f.aloft ??= 0
    delete f.form['swoop']
    delete f.form['aims']
    delete f.act
  } else if (f.aware >= 1 && v.target && !covered(g) && dist(f.home, h) < territory - 6) {
    mood(g, f, 'chase')
    g.sound('roar', f, 60, { who: f.kind, by: f.id })
    if (g.once('wyvernSeen')) g.say('翼の主が、こちらへ向きを変えた。屋根の下までは追ってこない')
    // 吠えてから最初の急降下までに、物陰か屋根の下へ走れる間を置く。
    f.cool['swoop'] = g.tick + 5 * rate
    f.aloft = Math.max(0.3, f.aloft ?? 0)
    return
  }
  // 普段は城や古戦場の上を大きく回る。
  flap(g, f, 26)
  const a = (g.tick / rate) * 0.14 + trait(f.seed, 2) * 6
  wing(
    f,
    d,
    toward(f, { x: f.home.x + Math.cos(a) * 30, y: f.home.y + Math.sin(a) * 30 }),
    d.walk,
    high + 4,
  )
}
// 見られている間は動かない。目を離すと、近くの高い所へ移る。
export function gargoyle(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  if (f.mind === 'chase') {
    f.form['stone'] = Math.max(0, (f.form['stone'] ?? 0) - 0.05)
    if (f.form['stone'] > 0.1) {
      halt(f)
      return
    }
    if (tryBlow(g, f, d, v, ['claw'])) return
    if (v.d > 24 || (!v.sees && age(g, f) > 14)) {
      mood(g, f, 'idle')
      f.aware = 0
      return
    }
    go(g, f, d, v.target ?? h, { speed: d.fast * 0.8, stop: 0.9 })
    return
  }
  halt(f)
  f.form['stone'] = Math.min(1, (f.form['stone'] ?? 1) + 0.02)
  const watched =
    v.d < 24 &&
    Math.cos(toward(h, f) - h.facing) > 0.5 &&
    g.space.ray(f.layer, { x: h.x, y: h.y, z: h.z + 1.6 }, { x: f.x, y: f.y, z: f.z + 0.9 }) > 0.96
  if (watched || h.layer !== f.layer || v.d > 26) return
  // 真下を通った時に落ちる。
  const up = f.z - h.z
  if (up > 1.6 && v.d < 1.9 && g.tick > (f.cool['fall'] ?? 0)) {
    f.cool['fall'] = g.tick + 400
    g.sound('crack', f, 12, { who: f.kind, by: f.id, stuff: 'stone' })
    f.act = { name: 'plunge', t: 0, beat: [16, 1, 1], struck: [], form: { x: h.x, y: h.y } }
    return
  }
  if (up < 1.6 && v.d < 3 && v.d > 0) {
    mood(g, f, 'chase')
    f.aware = 1
    f.seen = { ...h, t: g.tick }
    f.target = 'hero'
    g.sound('crack', f, 14, { who: f.kind, by: f.id, stuff: 'stone' })
    return
  }
  if (g.tick < (f.cool['shift'] ?? 0)) return
  f.cool['shift'] = g.tick + 75 + (f.seed % 40)
  // 同じ高さの縁を探して寄る。
  const r = g.random('gargoyle')
  for (let i = 0; i < 6; i++) {
    const a = toward(f, h) + (r() - 0.5) * 2.2,
      s = 1.4 + r() * 2.6,
      x = f.x + Math.cos(a) * s,
      y = f.y + Math.sin(a) * s
    const z = g.space.stand(f.layer, x, y, f.z + 1, 0.5)
    if (z < f.z - 1.4 || !g.space.free(f.layer, x, y, z, 0.3)) continue
    f.x = x
    f.y = y
    f.z = z
    f.facing = toward(f, h)
    g.sound('grind', f, 0, { who: f.kind, stuff: 'stone', far: 12 })
    return
  }
}
deeds['plunge'] = (g, f, d) => {
  const h = g.state.hero,
    to = f.act!.form!
  f.x = to['x']!
  f.y = to['y']!
  f.z = g.space.stand(f.layer, f.x, f.y, h.z + 0.3)
  mood(g, f, 'chase')
  f.aware = 1
  f.seen = { ...h, t: g.tick }
  f.target = 'hero'
  f.form['stone'] = 0.4
  const b = d.blows.find((o) => o.name === 'drop')!
  delete f.act
  start(g, f, { ...b, beat: [1, 5, 30] })
  g.sound('crash', f, 26, { who: f.kind, by: f.id, stuff: 'stone' })
}
export function crow(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  if (f.mind === 'flee') {
    flap(g, f, 9)
    wing(f, d, f.form['way']! + Math.sin(g.tick * 0.05 + f.seed) * 0.3, d.fast, 11, 0.1)
    if (age(g, f) > 9 && v.d > 30) {
      f.hidden = true
      f.dead = g.tick
      f.still = 'eaten'
    }
    return
  }
  const scare = h.running ? 9 : h.crouch ? 2.6 : 5.5
  if ((v.d < scare && h.layer === f.layer) || v.heard) {
    // 一羽が飛ぶと、群れがいっせいに鳴く。
    for (const o of g.active)
      if (o.kind === 'crow' && o.dead === undefined && o.mind !== 'flee' && dist(o, f) < 7) {
        mood(g, o, 'flee')
        o.form['way'] = toward(h, o) + (trait(o.seed, 3) - 0.5)
        o.aloft = 0.1
      }
    g.sound('caw', f, 30, { who: 'crow', by: '' })
    return
  }
  halt(f)
  f.aloft = 0
  if (g.random('crow')() < 0.004) {
    f.facing += 1.2
    g.sound('caw', f, 0, { who: 'crow', far: 24 })
  }
}
