import { dist } from '../../core/math.ts'
import { hush, hushed } from '../../world/regions/flower/land.ts'
import { foeOf, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe } from '../state.ts'
import { mood } from './dead.ts'
import { face, go, halt } from './move.ts'

// 花の丘へ踏み込んだ者は、立ち止まってから、来た方へ帰る。主人公を追っていても襲わない。
const pause = 2.6 * rate
const meek = new Set(['prey', 'crow', 'dog', 'boss', 'thatcher'])
export function balk(g: Game, f: Foe, d: FoeDef) {
  const inside = hushed(f)
  if (!inside && !f.form['shy']) return false
  if (meek.has(d.brain)) return false
  // 花が枯れた丘では、夜の間、止める物がない。
  if (g.flag('flowerSpoilt') && isNight(g.state)) {
    delete f.form['shy']
    return false
  }
  if (!f.form['shy']) {
    const chased = f.mind === 'chase' || f.mind === 'notice'
    f.form['shy'] = g.tick
    mood(g, f, 'wary')
    // 帰る先も丘の中か、持ち場がなければ、丘の外まで離れる。
    if (f.passing || hushed(f.home)) f.home = away(g, f)
    f.passing = false
    if (chased) {
      g.sound(d.brain === 'hound' || d.brain === 'wolf' ? 'growl' : 'sniff', f, 0, {
        who: f.kind,
        far: 22,
      })
      if (g.tick > g.flag('balked') && dist(f, g.state.hero) < 24) {
        g.say('追ってきたものが、花を前に足を止めた')
        g.set('balked', g.tick + 60 * rate)
      }
    }
  }
  f.aware = 0
  delete f.seen
  delete f.target
  if (d.size === 'air') {
    // 飛ぶ者は、そのまま持ち場の空へ戻る。
    if (!inside) delete f.form['shy']
    mood(g, f, 'wander')
    return false
  }
  if (g.tick - f.form['shy'] < pause) {
    halt(f)
    face(f, d, g.state.hero, 0.6)
    return true
  }
  mood(g, f, 'wander')
  const quick = d.brain === 'hound' || d.brain === 'wolf' || d.brain === 'stag'
  const back = go(g, f, d, f.home, {
    speed: quick ? Math.min(d.fast, d.walk * 2) : d.walk,
    run: quick,
    stop: 1,
  })
  if (!inside && (back || g.tick - f.form['shy'] > 14 * rate)) delete f.form['shy']
  return true
}
function away(g: Game, f: Foe) {
  const from = hush[0]!,
    a = Math.atan2(f.y - from.y, f.x - from.x),
    { r } = foeOf(f.kind)
  for (let s = 58; s < 90; s += 4)
    for (const t of [0, 0.25, -0.25, 0.5, -0.5]) {
      const x = from.x + Math.cos(a + t) * s,
        y = from.y + Math.sin(a + t) * s
      const z = g.space.ground(0, x, y)
      if (!hushed({ layer: 0, x, y }) && g.space.free(0, x, y, z, r))
        return { layer: 0, x, y, z, turn: a + t }
    }
  return f.home
}
