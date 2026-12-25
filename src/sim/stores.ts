import { rng } from '../core/rng.ts'
import type { Store } from '../world/site.ts'
import { give, stackOf } from './bag.ts'
import { foeOf } from './data/foes.ts'
import { itemOf } from './data/items.ts'
import { tables, type Loot } from './data/tables.ts'
import type { Game } from './game.ts'
import type { Foe, Stack } from './state.ts'

// 置き場の中身。種と置き場の名だけで決まるので、開ける順番で変わらない。
export function fill(
  g: Game,
  key: string,
  table: string | undefined,
  fixed: readonly string[] = [],
  rich = 1,
): Stack[] {
  const r = rng(g.state.seed, `loot/${key}`),
    out: Stack[] = []
  for (const f of fixed) {
    const [id, n] = f.split('*')
    give(out, made(g, id!, Number(n ?? 1), r))
  }
  const t: Loot | undefined = table ? tables[table] : undefined
  if (!t || r() < t.none) return out
  const n = t.rolls[0] + r.int(t.rolls[1] - t.rolls[0] + 1)
  const all = t.list.reduce((s, [, w]) => s + w, 0)
  for (let i = 0; i < Math.round(n * rich); i++) {
    let v = r() * all
    const [id, , a, b] = t.list.find(([, w]) => (v -= w) <= 0) ?? t.list[0]!
    give(out, made(g, id, a + r.int(b - a + 1), r))
  }
  return out
}
function made(g: Game, id: string, n: number, r: () => number): Stack {
  const d = itemOf(id)
  // 見つかる物は使い古されている。
  const used = d.weapon || d.shield || d.wear ? 0.3 + r() * 0.45 : undefined
  const keep = d.food?.keep
  return {
    ...stackOf(id, n, g.state.time, used),
    ...(keep ? { made: Math.max(0, 17 - keep * r() * 0.35) } : {}),
  }
}
export const storeOf = (g: Game, id: string): Store | undefined =>
  g.site.stores.find((s) => s.id === id)
export function open(g: Game, id: string): Stack[] | undefined {
  const had = g.state.stores[id]
  if (had) return had
  if (id.startsWith('body/')) {
    const f = g.foe(id.slice(5))
    return f ? search(g, f) : undefined
  }
  const s = storeOf(g, id)
  if (!s) return undefined
  return (g.state.stores[id] = fill(g, id, s.table, s.fixed))
}
export function search(g: Game, f: Foe): Stack[] {
  if (!f.searched) {
    f.searched = true
    const rich = g.state.hero.cls === 'robber' ? 1.6 : 1
    // 起き上がった者からは二度取れない。
    const own =
      f.risen > 0 && !f.who ? [] : fill(g, `body/${f.seat ?? f.id}`, foeOf(f.kind).loot, [], rich)
    f.stock = [...(f.stock ?? []), ...own]
  }
  return (f.stock ??= [])
}
