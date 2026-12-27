import { dist } from '../../core/math.ts'
import type { Pos } from '../../world/site.ts'
import { cage, props } from '../../world/regions/mine/deep.ts'
import { digger, lull, pin } from '../bosses/golm.ts'
import { runner } from '../events.ts'
import { mood } from '../foes/dead.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate } from '../state.ts'
import { hurtFoe } from '../strike.ts'

// 血の鉱山の出来事と仕掛け。
const layerOf = (g: Game, id: string) => g.site.survey.caves.findIndex((c) => c.plan.id === id) + 1
const at = (g: Game, layer: number, x: number, y: number): Pos => ({
  layer,
  x,
  y,
  z: g.space.ground(layer, x, y),
})
runner((g) => {
  const h = g.state.hero
  if (g.flag('mineBell')) bell(g)
  const deep = layerOf(g, 'mine-deep'),
    upper = layerOf(g, 'mine-upper')
  if (!h.layer || h.dead !== undefined) return
  if (h.layer === upper) {
    rotten(g, upper)
    glow(g)
  } else if (h.layer === deep) {
    falls(g, deep)
    pump(g, deep)
    roar(g)
    song(g, deep)
    hush(g, deep)
    after(g)
    glow(g)
  }
})
// 交代の鐘。地上の死者は、主人公ではなく鐘のある所へ集まる。
function bell(g: Game) {
  g.set('mineBell', 0)
  const p = g.site.posts.find((o) => o.id.endsWith('mine/bell'))
  if (!p) return
  g.sound('bell', p, 90, { stuff: 'metal' })
  if (g.once('mineBellSaid')) g.say('作業場の死者が、交代の鐘へ顔を向けた')
}
// 三枚目の橋板。急いで渡ると割れ、しゃがんで渡れば持つ。
const span = { x: 1019.1, y: 461 } as const
function rotten(g: Game, layer: number) {
  const h = g.state.hero
  if (g.flag('mineFall')) return
  const over = (p: { x: number; y: number; z: number }) =>
    Math.abs(p.x - span.x) < 2.3 && Math.abs(p.y - span.y) < 1.4 && p.z > -1
  if (!over(h)) {
    if (Math.abs(h.x - span.x) > 6) g.set('mineCreak', 0)
    return
  }
  // 追って来る者の重さも、同じ板に掛かる。
  let by = h.crouch || h.speed < 0.3 ? 0 : h.running ? 2 : 1
  for (const f of g.active)
    if (
      f.layer === layer &&
      f.dead === undefined &&
      !f.aloft &&
      over(f) &&
      Math.hypot(f.vx, f.vy) > 0.4
    )
      by++
  if (!by) return
  const n = g.flag('mineCreak') + by
  g.state.flags['mineCreak'] = n
  if (n <= by) {
    g.sound('creak', h, 6, { by: 'hero', stuff: 'wood' })
    g.say('橋板が沈む。急ぐと割れる')
  } else if (n % 9 < by) g.sound('crack', h, 7, { by: 'hero', stuff: 'wood' })
  if (n < 34) return
  g.set('mineFall', 1)
  // 音は橋の下で鳴る。眠っていた交代の者は、落ちた所へ集まる。
  g.sound('collapse', at(g, layer, span.x, span.y), 34, { stuff: 'wood' })
  g.news.push({ kind: 'shake', force: 0.8, long: 16 })
  g.say('橋が割れた。下で、眠っていた坑夫たちが顔を上げた')
}
function falls(g: Game, layer: number) {
  const giant = digger(g)
  // 突進が支柱に当たっても倒れる。
  if (giant?.act?.name === 'crash' && giant.act.t < 4)
    for (const p of props)
      if (!g.flag(p.id) && Math.hypot(p.x - giant.x, p.y - giant.y) < 2.4) g.set(p.id, 1)
  for (const p of props)
    if (g.flag(p.id) && g.once(`mineFell/${p.id}`)) crush(g, at(g, layer, p.x, p.y), 2.9, 46, 220)
  if (g.flag('mineCage') && g.once('mineFell/cage'))
    crush(g, at(g, layer, cage.x, cage.y), 2.6, 90, 300)
}
// 天井の石が落ちる。範囲にいる者は、主人公も巨人も下敷きになる。
function crush(g: Game, p: Pos, r: number, long: number, harm: number) {
  const h = g.state.hero
  g.sound('collapse', p, 30, { stuff: 'stone' })
  g.news.push({ kind: 'shake', force: 1, long: 22 })
  for (const f of g.active) {
    if (f.dead !== undefined || f.layer !== p.layer || dist(f, p) > r) continue
    const from = Math.atan2(f.y - p.y, f.x - p.x)
    if (f.kind !== 'golm') {
      hurtFoe(g, f, { harm: 120, how: 'crush', weight: 120, from, by: '' })
      continue
    }
    const again = f.form['pinnedBefore'] ? 0.6 : 1
    f.form['pinnedBefore'] = 1
    if (hurtFoe(g, f, { harm, how: 'crush', weight: 0, from, by: '' })) continue
    pin(g, f, long * again)
    g.sound('roar', f, 0, { who: f.kind, far: 60 })
    g.say('巨人が瓦礫の下敷きになった。すぐに起き上がる')
  }
  if (h.layer === p.layer && dist(h, p) < 1.9)
    harmHero(g, {
      harm: 38,
      how: 'crush',
      from: Math.atan2(h.y - p.y, h.x - p.x),
      by: '',
      heavy: true,
      push: 3,
    })
}
// 汲み上げ機は、回し始めてから100秒のあいだ鳴り続ける。
function pump(g: Game, layer: number) {
  const from = g.flag('mineRev')
  if (!from) return
  if (from === 1) g.state.flags['mineRev'] = Math.max(2, g.tick)
  const t = g.tick - g.flag('mineRev')
  if (t > 100 * rate) {
    g.set('mineRev', 0)
    return
  }
  if (t % 24 === 0) g.sound('winch', at(g, layer, 1037.4, 479), 42, { stuff: 'wood' })
}
// 血で機械を動かした時の音は、坑道の底で寝ていた巨人まで届く。下りると、向かってくる所に出会う。
function roar(g: Game) {
  const giant = digger(g)
  if (!g.flag('mineRoar') || !giant) return
  g.set('mineRoar', 0)
  if (g.flag('stake/mine') || giant.form['pinned'] || giant.mind === 'chase') return
  const { layer, x, y, z } = g.state.hero
  giant.seen = { layer, x, y, z, t: g.tick }
  delete giant.path
  mood(g, giant, 'wary')
  g.sound('roar', giant, 0, { who: giant.kind, far: 80 })
}
function song(g: Game, layer: number) {
  if (!g.flag('mineSing')) return
  g.set('mineSing', 0)
  g.sound('mutter', at(g, layer, 1084, 517), 0, { who: 'walker', far: 30 })
  const giant = digger(g)
  if (!giant || giant.form['pinned'] || giant.mind === 'chase' || dist(giant, g.state.hero) > 60)
    return
  lull(g, giant, 90)
  g.say('足音が、歌の方へゆっくり向きを変えた')
}
// 暗い坑道へ初めて入ると、巨人が向こうから来る。横穴で息を殺せば、通り過ぎる。
function hush(g: Game, layer: number) {
  const h = g.state.hero
  if (g.flag('mineHush') || h.layer !== layer || g.flag('stake/mine')) return
  if (Math.hypot(h.x - 1031, h.y - 517.6) > 6) return
  const giant = digger(g)
  g.set('mineHush', 1)
  if (!giant || giant.form['pinned'] || giant.mind === 'chase') return
  giant.form['leg'] = 1
  giant.form['back'] = 0
  delete giant.act
  delete giant.path
  g.sound('moan', giant, 0, { who: giant.kind, far: 90 })
  g.say('重い足音が、奥から近づいてくる。横穴に入って、動くな')
}
function after(g: Game) {
  if (!g.flag('stake/mine') || !g.once('mineStill')) return
  g.set('mineRev', 0)
  g.say('壁の脈が止まった。つるはしを置く音が、一度だけ響いた')
}
// 血の光る所にいると、体の変化が進む。
function glow(g: Game) {
  const h = g.state.hero
  if (g.tick % 30) return
  const near = g.lamps.some((l) => l.layer === h.layer && l.kind === 'blood' && dist(l, h) < 2.6)
  if (!near) return
  h.vein = Math.min(100, h.vein + 0.06)
  if (g.once('mineGlow')) g.say('血の光に近づくと、腕の筋が熱を持つ')
}
