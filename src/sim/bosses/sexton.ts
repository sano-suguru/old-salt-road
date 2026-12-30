import { clamp, dist, toward, turnTo } from '../../core/math.ts'
import { core } from '../../world/regions/heart/mains.ts'
import type { Pos } from '../../world/site.ts'
import type { FoeDef } from '../data/foes.ts'
import { deeds, tryBlow } from '../foes/blow.ts'
import { mood } from '../foes/dead.ts'
import { go, halt } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { hourTicks, rate, stageOf, type Foe } from '../state.ts'

// 墓守。鼓動と同時に床を打ち、その直後だけ胸の骨が開く。
// 主人公の体に神の血が多いほど、同じ血のものと見て手を出しにくくなり、代わりに鼓動が深く響く。
const wind = 24
// 心臓に両手を当てる所。
export const hold = 'act/heart/behind'
export const ring = 10
export function sexton(g: Game, f: Foe, d: FoeDef, v: View) {
  const { state } = g,
    h = state.hero,
    stage = stageOf(h.vein)
  f.form['vein'] = stage / 4
  if (g.flag('calmed')) {
    // 心臓が静まれば、もう戦わない。
    f.form['open'] = 0
    f.act ??= { name: 'kneel', t: 0, beat: [20, 9999, 1], struck: [] }
    f.vx = f.vy = 0
    halt(f)
    return
  }
  const before = f.form['phase'] ?? 1,
    share = f.hp / d.hp,
    phase = share < 0.32 ? 3 : share < 0.66 ? 2 : 1
  f.form['phase'] = phase
  if (phase > before) {
    delete f.act
    f.stagger = 0
    g.set('sextonPhase', phase)
    g.sound('awaken', f, 0, { who: f.kind, far: 60 })
    g.news.push({ kind: 'shake', force: 0.8, long: 30 })
    // 傷から落ちた血が、這い回り始める。
    for (let i = 0; i < phase; i++) {
      const a = f.facing + Math.PI + (i - 0.5) * 1.1,
        x = f.x + Math.cos(a) * 4,
        y = f.y + Math.sin(a) * 4
      spawn(g, 'leech', { layer: f.layer, x, y, z: g.space.ground(f.layer, x, y) }).form['count'] =
        5 + phase
    }
  }
  const open = g.tick < (f.form['bare'] ?? 0)
  f.form['open'] = open ? 1 : 0
  if (f.mind !== 'chase' && h.task?.target === hold && h.layer === f.layer) {
    // 心臓に触れられれば必ず気づき、囲いの外から歩いてくる。気づかれずに触れた者だけが間に合う。
    if (!f.form['felt']) {
      f.form['felt'] = 1
      g.sound('awaken', f, 0, { who: f.kind, far: 60, vary: 0.3 })
      g.say('背後で、骨の擦れる音がした。墓守が、こちらへ歩いてくる')
    }
    go(g, f, d, h, { speed: d.walk * 1.3, stop: 3.8 })
    if (v.d < 5.5) mood(g, f, 'chase')
    return
  }
  if (f.mind !== 'chase') {
    halt(f)
    // 血の濃い相手には、傷つけられるまで道を空ける。
    const kin = stage >= 3 && f.hp >= d.hp
    // 横や背後の足音にも振り向く。しゃがんで近づけば、裏の道から心臓に届く。
    const at = v.sees ? h : v.target
    if (at && dist(f, at) < 14) {
      f.facing = turnTo(f.facing, toward(f, at), 1.1 / rate)
      if (f.mind !== 'notice') {
        mood(g, f, 'notice')
        g.sound('awaken', f, 0, { who: f.kind, far: 60, vary: 0.3 })
        if (kin) g.say('墓守は、血の匂いを嗅いで、動かない')
      }
    }
    const angry = f.hp < d.hp || (!kin && f.mind === 'notice' && g.tick - f.since > 1.6 * rate)
    if (angry) mood(g, f, 'chase')
    return
  }
  if (h.dead !== undefined || h.layer !== f.layer) {
    halt(f)
    return
  }
  // 次の鼓動に合わせて振りかぶる。
  const left = (state.beat.next - state.time) * hourTicks
  if (left <= wind && left > wind - 4) {
    f.act = { name: 'pulse', t: 0, beat: [wind, 6, 70 - phase * 8], struck: [] }
    // 振りかぶったまま、歩いていた勢いで床を滑らせない。
    f.vx = f.vy = 0
    f.running = false
    return
  }
  const bared = reaches(g, f, h)
  // 鼓動が近ければ、間に合わない攻撃を始めない。骨の柱に腕を遮られる所からも打たず、回り込む。
  if (left > 70 && !open && bared) {
    const names = stage >= 2 ? ['reach', 'slam'] : ['slam', 'sweep', 'reach']
    if (tryBlow(g, f, d, { ...v, sees: v.sees || v.d < 8 }, names)) return
  }
  if (open) {
    // 打ち終えると膝をつく。胸が剣の届く高さまで下りる。
    halt(f)
    return
  }
  const slow = stage >= 2 ? 0.75 : 1
  go(g, f, d, h, {
    speed: (v.d > 7 || phase === 3 ? d.fast : d.walk) * slow,
    stop: bared ? 3.8 : 1,
  })
}
// 腕を振るう高さで、間に骨や心臓がないか。
const reaches = (g: Game, f: Foe, h: Pos) =>
  g.space.ray(f.layer, { x: f.x, y: f.y, z: f.z + 1.2 }, { x: h.x, y: h.y, z: h.z + 0.93 }, 'fly') >
  0.97
// 二人の間に、心臓の塊が挟まっているか。
const mass = 3.6
const screened = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const [dx, dy] = [b.x - a.x, b.y - a.y],
    u = clamp(((core.x - a.x) * dx + (core.y - a.y) * dy) / (dx * dx + dy * dy || 1))
  return Math.hypot(a.x + dx * u - core.x, a.y + dy * u - core.y) < mass
}
// 床を伝わる鼓動。輪が足元に届いた時に当たる。心臓と骨の囲いの陰までは届かず、避けていれば越せる。
export const crossing = 0.8
deeds['pulse'] = (g, f) => {
  // 打ち終えて動けない間も、胸は開いている。
  f.form['open'] = 1
  f.form['bare'] = g.tick + Math.round((4 + 0.35 * stageOf(g.state.hero.vein)) * rate)
  f.form['wave'] = g.tick
  g.sound('quake', f, 30, { who: f.kind, by: f.id })
  g.news.push({ kind: 'shake', force: 0.7, long: 12 })
}
export function ripple(g: Game, f: Foe) {
  const start = f.form['wave'] ?? 0,
    h = g.state.hero
  if (!start) return
  const u = (g.tick - start) / (crossing * rate),
    s = dist(f, h)
  if (u > 1) f.form['wave'] = 0
  if (s > ring || s > ring * Math.sqrt(u)) return
  f.form['wave'] = 0
  if (h.dead !== undefined || h.layer !== f.layer || h.act?.name === 'dodge') return
  if (screened(f, h)) return
  const from = { x: f.x, y: f.y, z: f.z + 1.6 }
  if (g.space.ray(f.layer, from, { x: h.x, y: h.y, z: h.z + 0.8 }, 'fly') < 0.97) return
  harmHero(g, {
    harm: 30 * clamp(1.25 - s / (ring * 1.4), 0.4, 1) * (1 + 0.1 * stageOf(h.vein)),
    how: 'crush',
    from: toward(f, h),
    push: 2.2,
    heavy: true,
    by: f.id,
  })
}
