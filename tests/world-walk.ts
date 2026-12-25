import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { Router } from '../src/world/route.ts'
import type { Pos, Site } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'

// 飛ぶ敵と水の中の敵は、歩いて行けない所にいてよい。
const aloft = new Set(['harpy', 'wyvern', 'gargoyle', 'crow', 'flies'])
const wet = new Set(['drowned', 'sunken', 'kelpie', 'leech'])
const lines = roads.map((r) => curved(r.path, 4))
type Aim = Pos & { id: string; near?: number }
// 置き場、使う所、出入口、敵のうち、歩いて行けない物の名を集める。
export function unreached(site: Site, flags: readonly string[], region?: string) {
  site.on = (w) => (w.startsWith('!') ? !flags.includes(w.slice(1)) : flags.includes(w))
  const space = new Space(site),
    router = new Router(space)
  const aims: Aim[] = [
    ...site.stores.map((s) => ({ ...s, near: s.reach ?? 1.5 })),
    ...site.posts.map((p) => ({ ...p, near: p.reach ?? 1.6 })),
    ...site.seats.filter((s) => !aloft.has(s.kind) && !wet.has(s.kind)),
    ...site.passages.flatMap((p) => [
      { ...p.a, id: `${p.id}/a`, when: p.when },
      { ...p.b, id: `${p.id}/b`, when: p.when },
    ]),
  ]
    // 舟だけで寄れる置き場は、地域の試験で別に確かめる。
    .filter(
      (a) =>
        !a.id.includes('/afloat/') && site.shown(a) && (!region || a.id.split('/')[1] === region),
    )
  const from = (a: Aim): Pos | undefined => {
    if (a.layer) {
      const ends = site.passages.flatMap((p) => (site.shown(p) ? [p.a, p.b] : []))
      return ends.find((e) => e.layer === a.layer)
    }
    let best = 1e9,
      pick = { x: 0, y: 0 }
    for (const line of lines)
      for (const p of line) {
        const d = Math.hypot(p.x - a.x, p.y - a.y)
        if (
          d < best &&
          site.survey.land.depth(p.x, p.y) < 0.5 &&
          space.stand(0, p.x, p.y, 99) < space.ground(0, p.x, p.y) + 0.3
        ) {
          best = d
          pick = p
        }
      }
    return { ...pick, layer: 0, z: space.ground(0, pick.x, pick.y) }
  }
  const lost: string[] = []
  for (const a of aims) {
    const start = from(a)
    if (start && Math.hypot(start.x - a.x, start.y - a.y) < 1.5) continue
    const path =
      start &&
      router.find(start, a, {
        r: 0.28,
        tall: 1.7,
        climb: true,
        vault: true,
        break: 2,
        drop: 1.5,
        most: 60000,
        within: 0.8,
      })
    const end = path?.at(-1)
    const d = end ? Math.hypot(end.x - a.x, end.y - a.y) : 99
    if (d > Math.max(1.5, a.near ?? 0) || Math.abs(end!.z - a.z) > 1.4)
      lost.push(`${a.id} (${a.x.toFixed(1)}, ${a.y.toFixed(1)}) 残り ${d.toFixed(1)}`)
  }
  return [...lost, ...sealed(site, space, region)]
}

// 周りの立てる所のどこからも、壁に遮られて手が届かない置き場と使う所を集める。
function sealed(site: Site, space: Space, region?: string) {
  const out: string[] = []
  for (const a of [
    ...site.stores.map((s) => ({ ...s, near: s.reach ?? 1.5 })),
    ...site.posts.map((p) => ({ ...p, near: p.reach ?? 1.6 })),
  ]) {
    if (!site.shown(a) || (region && a.id.split('/')[1] !== region)) continue
    let ok = false
    for (let r = 0; r < a.near && !ok; r += 0.12)
      for (let k = 0; k < 24 && !ok; k++) {
        const x = a.x + Math.cos((k * Math.PI) / 12) * r,
          y = a.y + Math.sin((k * Math.PI) / 12) * r,
          z = space.stand(a.layer, x, y, a.z + 0.3)
        ok =
          Math.abs(z - a.z) < 1.5 &&
          space.free(a.layer, x, y, z, 0.3) &&
          space.touch({ layer: a.layer, x, y, z }, a)
      }
    if (!ok) out.push(`${a.id} 手が届かない`)
  }
  return out
}
