import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { foeOf, foes, type FoeKind, type Harm } from '../src/sim/data/foes.ts'
import { items, itemOf, type ItemId } from '../src/sim/data/items.ts'
import { arena, dummy, put, run, wall } from './sim-arena.ts'

// すべての近接武器とすべての敵の組み合わせ。向き、遮る物、高さ、息切れで結果が変わる理由を確かめる。
const arms = keysOf(items).filter((id) => itemOf(id).weapon)
const kinds = keysOf(foes)
type Case = { side?: number; wall?: boolean; up?: number; tired?: boolean }
function hit(id: ItemId, kind: FoeKind, o: Case = {}) {
  const d = foeOf(kind),
    move = itemOf(id).weapon!.heavy,
    away = d.r + Math.min(0.75, move.reach * 0.7)
  const g = arena(
    o.wall ? { lay: (s) => s.wall(wall(Math.min(0.4, away / 2), 0, 0.05, 14, { z1: 9 })) } : {},
  )
  g.state.hero.right = { id, n: 1, wear: 1 }
  delete g.state.hero.left
  if (o.tired) g.state.hero.breath = 0
  const f = put(g, kind, away, 0, {
    ...dummy(),
    hp: 1e5,
    // よろめいている間は、自分から動かない。
    stagger: 2,
    aware: 0.9,
    guard: false,
    facing: Math.PI - (o.side ?? 0),
    form: { fixed: 1, hidden: 0 },
  })
  const hold = { x: f.x, y: f.y, z: f.z + (o.up ?? 0), facing: f.facing, aloft: 0, guard: false }
  Object.assign(f, hold)
  let harm = 0,
    { hp } = f
  const log = run(
    g,
    70,
    (t) => (t ? {} : { heavy: true, aimed: true, aim: 0 }),
    () => {
      harm += Math.max(0, hp - f.hp)
      f.hp = hp = 1e5
      f.poise = 0
      f.stagger = 2
      Object.assign(f, hold, { mind: 'idle', aware: 0.9, form: { ...f.form, hidden: 0, proof: 0 } })
      return false
    },
  )
  return { harm, gasp: log.cues.some((c) => c.name === 'gasp') }
}

// 向きと武器の比較で同じ正面攻撃を使う。ゲームの状態は残さず、傷の深さだけを覚える。
const damage = new Map<string, number>()
function frontHit(id: ItemId, kind: FoeKind) {
  const key = `${id}/${kind}`
  let harm = damage.get(key)
  if (harm === undefined) {
    harm = hit(id, kind).harm
    damage.set(key, harm)
  }
  return harm
}

describe('武器と敵の組み合わせ', () => {
  it.each(arms)(
    '%sは、どの敵にも正面と横と背中から当たり、背中の弱い敵には背中が深く入る',
    (id) => {
      for (const kind of kinds) {
        const front = frontHit(id, kind),
          side = hit(id, kind, { side: Math.PI / 2 }).harm,
          back = hit(id, kind, { side: Math.PI }).harm
        // 虫の群れは、突いても隙間を抜ける。
        if (foeOf(kind).armour?.[itemOf(id).weapon!.heavy.how as Harm] === 0) {
          expect([front, side, back], kind).toEqual([0, 0, 0])
          continue
        }
        expect(front, `${kind} 正面`).toBeGreaterThan(0)
        expect(side, `${kind} 横`).toBeGreaterThan(0)
        const { weak } = foeOf(kind)
        if ((weak && 'back' in weak ? weak.back : 1) > 1)
          expect(back, `${kind} 背中`).toBeGreaterThan(front * 1.05)
        else expect(back, `${kind} 背中`).toBeGreaterThanOrEqual(front * 0.95)
      }
    },
  )
  it.each(arms)('%sは、壁の向こうと上の階の敵に当たらず、息が切れていれば振れない', (id) => {
    for (const kind of kinds) {
      expect(hit(id, kind, { wall: true }).harm, `${kind} 壁`).toBe(0)
      expect(hit(id, kind, { up: 3.2 }).harm, `${kind} 上の階`).toBe(0)
      expect(hit(id, kind, { tired: true }), `${kind} 息切れ`).toEqual({ harm: 0, gasp: true })
    }
  })
  it.each(kinds)('%sには、武器の種類によって傷の深さに差が出る', (kind) => {
    const all = arms.map((id) => frontHit(id, kind))
    expect(Math.max(...all) / Math.min(...all)).toBeGreaterThan(1.5)
  })
})
