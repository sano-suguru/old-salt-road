import { gap, shrine } from '../../world/regions/flower/land.ts'
import { runner, scene } from '../events.ts'
import type { Game } from '../game.ts'
import { rate } from '../state.ts'

// 花の丘の出来事。襲う者はいない。岩の奥で、何かが握り直す音だけがする。
const hold = { x: 1111.4, y: 784.6 }
runner((g) => {
  const h = g.state.hero
  if (g.state.region !== 'flower' || h.asleep || h.dead !== undefined) return
  if (g.tick < g.flag('gripNext')) return
  const inside = h.layer > 0,
    at = inside ? { ...h, ...hold } : { ...h, ...shrine },
    d = Math.hypot(at.x - h.x, at.y - h.y)
  g.set(
    'gripNext',
    g.tick +
      Math.round((inside ? 8 + g.random('grip')() * 6 : 22 + g.random('grip')() * 16) * rate),
  )
  if (!inside && d > 20) return
  grip(g, at, inside ? 34 : 16, d)
})
function grip(
  g: Game,
  at: { layer: number; x: number; y: number; z: number },
  far: number,
  d: number,
) {
  g.sound('fingers', at, 0, { far, vary: 0.2 + g.random('grip')() * 0.3, by: '' })
  if (at.layer && d < 12) g.news.push({ kind: 'shake', force: 0.12, long: 26 })
}
scene({
  id: 'hush',
  layer: 0,
  x: 1141,
  y: 826,
  r: 33,
  beats: [
    { at: 0.2, run: (g) => g.sound('hush', g.state.hero, 0, { far: 20, by: '' }) },
    { at: 1.4, run: (g) => g.say('うめき声が、いつの間にか聞こえなくなっている') },
  ],
})
const inner = (g: Game) => g.site.survey.caves.findIndex((c) => c.plan.id === 'flower-cleft') + 1
runner((g) => {
  // 隙間のいちばん奥に初めて立った時。灯りの届く所には、何も現れない。
  const h = g.state.hero
  if (!h.layer || h.layer !== inner(g) || h.dead !== undefined) return
  const t = g.flag('cleft')
  if (!t && Math.hypot(h.x - hold.x, h.y - hold.y) > 5.4) return
  if (t > 9 * rate) return
  g.set('cleft', t + 1)
  const at = { ...h, ...hold }
  if (t === 1) g.sound('grind', at, 0, { far: 40, stuff: 'stone', by: '' })
  if (t === 2 * rate) {
    g.sound('fingers', at, 0, { far: 40, vary: 0.8, by: '' })
    g.news.push({ kind: 'shake', force: 0.4, long: 60 })
  }
  if (t === 4 * rate) g.say('岩が、ゆっくり握り直した。砂が落ち、それきり静かになる')
  if (t === 7 * rate) g.sound('breath', at, 0, { far: 30, by: '' })
})
// 裏の裂け目。出た所から、沼の側の道へ下りられる。
scene({
  id: 'gap',
  layer: 0,
  x: gap.x,
  y: gap.y,
  r: 4,
  beats: [{ at: 0.3, run: (g, p) => g.sound('grind', p, 0, { far: 14, stuff: 'stone', by: '' }) }],
})
