import { dist } from '../core/math.ts'
import { foeOf } from './data/foes.ts'
import type { Box } from '../world/site.ts'
import { batter, barrier } from './doors.ts'
import type { Game } from './game.ts'
import { harmHero } from './hurt.ts'
import { hurtFoe, ignite, slay, unaware } from './strike.ts'
import { rate, type Foe, type Shot } from './state.ts'
import { bared } from './foes/body.ts'

// 飛んでいる物。1 tick の間に通る線を調べ、最初に触れた物で止める。
const dt = 1 / rate
const thrown = new Set(['stone', 'pot', 'firepot', 'lure', 'rock', 'body', 'head'])
export function fly(g: Game, spawn: (s: Shot) => void) {
  const { state, space } = g
  for (let i = state.shots.length - 1; i >= 0; i--) {
    const s = state.shots[i]!
    s.t++
    const a = { x: s.x, y: s.y, z: s.z }
    s.vz -= (thrown.has(s.kind) ? 9.8 : 1.5) * dt
    const b = { x: s.x + s.vx * dt, y: s.y + s.vy * dt, z: s.z + s.vz * dt }
    const found: { box?: Box } = {}
    let t = space.ray(s.layer, a, b, 'fly', found)
    // 床に落ちる。
    const floor = space.stand(s.layer, b.x, b.y, a.z, 0.02)
    let ground = false
    if (t >= 1 && b.z <= floor + 0.02) {
      t = 0.99
      ground = true
    }
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6
    let hit: Foe | 'hero' | undefined
    const test = (x: number, y: number, r: number, z0: number, z1: number, who: Foe | 'hero') => {
      const u = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (long * long)
      const k = Math.max(0, Math.min(1, u))
      const d = Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y)
      const z = a.z + (b.z - a.z) * k
      if (d > r || z < z0 || z > z1) return
      const at = Math.max(0, k - Math.sqrt(Math.max(0, r * r - d * d)) / long)
      if (at < t) {
        t = at
        hit = who
        ground = false
      }
    }
    for (const f of g.active)
      if (f.layer === s.layer && f.dead === undefined && f.id !== s.by) {
        const d = foeOf(f.kind),
          z = f.z + (f.aloft ?? 0)
        for (const p of bared(space, f)) test(p.x, p.y, d.r + 0.08, z, z + d.tall, f)
      }
    const h = state.hero
    if (s.by !== 'hero' && h.dead === undefined && h.layer === s.layer)
      test(
        h.x,
        h.y,
        0.34 + (s.kind === 'rock' ? 0.25 : 0),
        h.z,
        h.z + (h.crouch ? 1.1 : 1.75),
        'hero',
      )
    s.x = a.x + (b.x - a.x) * t
    s.y = a.y + (b.y - a.y) * t
    s.z = Math.max(a.z + (b.z - a.z) * t, ground ? floor : -99)
    if (t >= 1 && s.t < 240) continue
    // 天井に当たった物は、その下に落ちる。
    if (!hit && b.z > a.z && (!found.box || found.box.z0 >= a.z)) s.z -= 0.65
    state.shots.splice(i, 1)
    end(g, s, hit, found.box, spawn)
  }
}
function end(
  g: Game,
  s: Shot,
  hit: Foe | 'hero' | undefined,
  box: Box | undefined,
  spawn: (s: Shot) => void,
) {
  const p = { layer: s.layer, x: s.x, y: s.y, z: s.z },
    from = Math.atan2(s.vy, s.vx)
  if (hit === 'hero')
    harmHero(g, {
      harm: s.harm,
      how: s.kind === 'rock' ? 'crush' : s.kind === 'bolt' ? 'pierce' : 'blunt',
      from,
      push: s.kind === 'bolt' ? 0.5 : 1.4,
      by: s.by,
      heavy: s.kind !== 'bolt',
    })
  else if (hit) {
    const h = g.state.hero
    const zone =
      s.z - hit.z - (hit.aloft ?? 0) > foeOf(hit.kind).tall * 0.76
        ? 'head'
        : s.z - hit.z < foeOf(hit.kind).tall * 0.35
          ? 'legs'
          : 'body'
    const fresh = s.by === 'hero' && hit.aware < 0.5 && hit.mind !== 'chase'
    // 屈んで背後の近くから射た矢は、忍び寄った一撃になる。
    if (s.by === 'hero' && s.kind !== 'stone' && unaware(g, hit) && dist(h, hit) < 7)
      slay(g, hit, from)
    else
      hurtFoe(g, hit, {
        harm: s.harm * (fresh ? 1.7 : 1),
        how: s.kind === 'arrow' || s.kind === 'bolt' ? 'pierce' : 'blunt',
        weight: s.weight,
        from,
        by: s.by,
        zone,
      })
    if (
      s.by === 'hero' &&
      fresh &&
      hit.dead === undefined &&
      Math.hypot(h.x - hit.x, h.y - hit.y) > 14
    ) {
      // 遠くから射られた敵は、飛んで来た向きだけを知る。
      hit.seen = {
        layer: s.layer,
        x: hit.x - Math.cos(from) * 8,
        y: hit.y - Math.sin(from) * 8,
        z: hit.z,
        t: g.tick,
      }
    }
  }
  const stuff = hit ? 'flesh' : (box?.stuff ?? g.space.footing(p).stuff)
  switch (s.kind) {
    case 'arrow':
    case 'bolt': {
      g.sound('arrow', p, 7, { by: s.by, stuff })
      if (s.by === 'hero' && box && barrier(g, box)) g.say('矢は刺さるだけで、戸は破れない')
      const r = g.random('arrow')()
      if (r < (hit ? 0.5 : stuff === 'stone' || stuff === 'metal' ? 0.35 : 0.8))
        g.state.drops.push({
          id: g.nextId(),
          ...p,
          z: g.space.stand(p.layer, p.x, p.y, p.z),
          stack: { id: s.kind, n: 1 },
          since: g.state.time,
        })
      break
    }
    case 'stone':
      g.sound('hit', p, 13, { by: '', stuff })
      g.state.drops.push({
        id: g.nextId(),
        ...p,
        z: g.space.stand(p.layer, p.x, p.y, p.z),
        stack: { id: 'stone', n: 1 },
        since: g.state.time,
      })
      break
    case 'pot':
      g.sound('pot', p, 24, { by: '' })
      break
    case 'firepot':
      g.sound('pot', p, 18, { by: '' })
      blaze(g, p, 1.5, 0.16)
      if (hit && hit !== 'hero') ignite(g, hit, 220)
      break
    case 'lure':
      g.sound('land', p, 4, { by: '', stuff: 'soft' })
      g.state.drops.push({
        id: g.nextId(),
        ...p,
        z: g.space.stand(p.layer, p.x, p.y, p.z),
        stack: { id: 'lure', n: 1 },
        since: g.state.time,
        lit: true,
      })
      break
    case 'rock': {
      g.sound('crash', p, 26, { by: s.by, stuff: 'stone' })
      const d = box && barrier(g, box)
      if (d) batter(g, d, 80, s.by)
      break
    }
    case 'body':
    case 'head':
      g.sound('fall', p, 16, { by: s.by, stuff: 'flesh' })
      spawn(s)
      break
    case 'hook':
      break
  }
}
export function blaze(
  g: Game,
  p: { layer: number; x: number; y: number; z: number },
  r: number,
  hours: number,
) {
  const z = g.space.stand(p.layer, p.x, p.y, p.z)
  if (g.space.depth({ ...p, z }) > 0.1) {
    g.sound('sizzle', p, 8)
    return
  }
  g.state.blazes.push({
    id: g.nextId(),
    layer: p.layer,
    x: p.x,
    y: p.y,
    z,
    r,
    until: g.state.time + hours,
  })
  g.sound('ignite', p, 12)
}
