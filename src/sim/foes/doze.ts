import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { halt } from './move.ts'
import { due } from './outing.ts'

// 眠っている者。姿では気づかず、足音だけを聞いている。起きる前に、一度大きく身じろぎする。
export function doze(g: Game, f: Foe) {
  const deep = f.form['doze']!
  halt(f)
  if (due(g, f)) {
    delete f.form['doze']
    f.form['bed'] = 1
    f.mind = 'wander'
    g.sound(f.kind === 'armored' ? 'mail' : 'cloth', f, 0, { who: f.kind, far: 14 })
    return
  }
  f.mind = 'rest'
  // 音に気づいた分だけ、眠りが浅くなる。
  const stir = Math.max(0, deep - 1 + Math.max(0, f.aware - 0.12) - 0.003)
  const hit = f.hurt >= g.tick - 1 || f.stagger > 0
  if (stir > 0.12 && deep - 1 <= 0.12)
    g.sound(f.kind === 'armored' ? 'mail' : 'cloth', f, 0, { who: f.kind, far: 14 })
  if ((g.tick + f.seed) % (4 * rate) === 0) g.sound('breath', f, 0, { who: f.kind, far: 7 })
  if (stir < 0.42 && !hit) {
    f.form['doze'] = 1 + stir
    f.aware = 0
    return
  }
  rouse(g, f)
}
export function rouse(g: Game, f: Foe) {
  const { layer, x, y, z } = g.state.hero
  delete f.form['doze']
  f.seen = { layer, x, y, z, t: g.tick }
  f.aware = 0.7
  f.mind = 'wary'
  f.since = g.tick
  g.sound('moan', f, 9, { who: f.kind, by: f.id })
}
