import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { Router } from '../src/world/route.ts'
import { landing, meets, type Pos, Site } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import { survey } from '../src/world/survey.ts'
import { villageSite } from './village.ts'

// 種 1 の配置を読むだけのテスト用。水位、地形の計算結果、旗の判定は毎回分ける。
let layout: Site | undefined
export function fixedSite(seed = 1) {
  if (seed !== 1) return build(seed)
  layout ??= villageSite()
  const terrain = survey(1)
  return Object.assign(new Site(1, terrain), layout, { survey: terrain })
}

// 飛ぶ敵と水の中の敵は、歩いて行けない所にいてよい。
const aloft = new Set(['harpy', 'wyvern', 'gargoyle', 'crow', 'flies'])
const wet = new Set(['drowned', 'congregation', 'kelpie', 'leech'])
const points = roads.flatMap((r) => curved(r.path, 4))
type Aim = Pos & { id: string; near?: number }
const far = (p: Pos, a: Pos) => Math.hypot(p.x - a.x, p.y - a.y, (p.z - a.z) * 4)
// 歩いて行く道のり。着けなければ undefined。
export function stroll(router: Router, from: Pos, to: Pos, within = 1.5) {
  const path = router.find(from, to, {
    r: 0.28,
    tall: 1.7,
    climb: true,
    vault: true,
    most: 200000,
    within,
  })
  const end = path?.at(-1)
  if (!path || !end || Math.hypot(end.x - to.x, end.y - to.y) > within + 0.8) return undefined
  return path.reduce(
    (sum, p, i) => sum + Math.hypot(p.x - (path[i - 1] ?? from).x, p.y - (path[i - 1] ?? from).y),
    0,
  )
}
// 最初に着く場所の条件のうち、満たしていない物を集める。
export function barren(site: Site) {
  const router = new Router(new Space(site)),
    start = landing(site)
  const holds = (item: string) =>
    site.stores.filter((s) => s.fixed?.some((f) => f.split('*')[0] === item))
  const posts = (use: string) => site.posts.filter((p) => p.use === use)
  const out = site.seats
    .filter((s) => Math.hypot(s.x - start.x, s.y - start.y) < 20)
    .map((s) => `着いた所の近くに ${s.id}`)
  for (const [name, list, most] of [
    ['井戸', posts('well'), 90],
    ['食べ物', holds('bread'), 120],
    ['布', holds('cloth'), 120],
    ['武器', holds('hatchet'), 120],
    ['寝床', posts('bed'), 150],
  ] as const) {
    const ways = list
      .filter((v) => !v.layer && Math.hypot(v.x - start.x, v.y - start.y) < most)
      .flatMap((v) => stroll(router, start, v) ?? [])
    if (Math.min(...ways) >= most) out.push(`着いた所から ${name}まで遠い`)
  }
  return out
}
// 置き場、使う所、出入口、敵のうち、歩いて行けない物の名を集める。
export function unreached(site: Site, flags: readonly string[], region?: string) {
  site.on = (w) => meets(w, (k) => flags.includes(k))
  const space = new Space(site),
    router = new Router(space)
  const aims: Aim[] = [
    ...reachable(site),
    ...site.seats.filter((s) => !aloft.has(s.kind) && !wet.has(s.kind)),
    ...site.passages.flatMap((p) => [
      { ...p.a, id: `${p.id}/a`, when: p.when },
      { ...p.b, id: `${p.id}/b`, when: p.when },
    ]),
  ]
    // 舟だけで寄れる置き場は、地域の試験で別に確かめる。
    .filter(
      (a) =>
        !a.id.includes('/afloat/') &&
        // 囲いの死者は、柵の外から見せる。
        a.id !== 'foe/village/pen' &&
        site.shown(a) &&
        (!region || a.id.split('/')[1] === region),
    )
  // 歩いて着けた所。次の行き先は、道かこの中の近い所から探す。
  const been: Pos[] = site.passages
    .flatMap((p) => (site.shown(p) ? [p.a, p.b] : []))
    .filter((e) => e.layer)
  // 水位と通行条件が同じ今回の探索中だけ、出発できる道の点を共有する。
  let starts: Pos[] | undefined
  const road = (a: Aim): Pos => {
    starts ??= points.flatMap(({ x, y }) => {
      if (site.survey.land.depth(x, y) >= 0.5) return []
      const z = space.ground(0, x, y)
      return space.stand(0, x, y, 99) < z + 0.3 && space.free(0, x, y, z, 0.3)
        ? [{ layer: 0, x, y, z }]
        : []
    })
    let best = 1e9,
      pick: Pos | undefined
    for (const p of starts) {
      if (Math.abs(p.x - a.x) >= best || Math.abs(p.y - a.y) >= best) continue
      const d = Math.hypot(p.x - a.x, p.y - a.y)
      if (d < best) {
        best = d
        pick = p
      }
    }
    return pick ?? { layer: 0, x: 0, y: 0, z: space.ground(0, 0, 0) }
  }
  // 着けなかった時の残りの距離。着けたら 0。
  const left = (start: Pos, a: Aim, most: number) => {
    if (far(start, a) < 1.5 && space.touch(start, a)) return 0
    const end = router
      .find(start, a, {
        r: 0.28,
        tall: 1.7,
        climb: true,
        vault: true,
        break: 2,
        drop: 1.5,
        most,
        within: 0.8,
      })
      ?.at(-1)
    const d = end ? Math.hypot(end.x - a.x, end.y - a.y) : 99
    if (d > Math.max(1.5, a.near ?? 0) || Math.abs(end!.z - a.z) > 1.4) return Math.max(d, 0.1)
    been.push({ layer: a.layer, x: end!.x, y: end!.y, z: end!.z })
    return 0
  }
  const lost: string[] = []
  // 地下の口から入ると、同じ地下の別の口へ歩いて出られる。
  const mouths = site.passages
    .filter((p) => site.shown(p))
    .flatMap(({ id, a, b }) => [a, b].filter((e) => e.layer).map((at) => ({ id, at })))
  for (const { id, at } of mouths) {
    if (region && id.split('/')[1] !== region) continue
    const rest = mouths
      .filter((o) => o.at.layer === at.layer && o.at !== at)
      .toSorted((p, q) => far(p.at, at) - far(q.at, at))
    const joined = ({ id: other, at: to }: (typeof mouths)[number]) =>
      !left(at, { ...to, id: other }, 60000)
    if (rest.length && !rest.some(joined)) lost.push(`${id} の地下側から、ほかの口へ出られない`)
  }
  for (const a of aims) {
    const near: { p: Pos; d: number }[] = []
    let last: Pos | undefined,
      best = Infinity
    for (const p of been) {
      if (p.layer !== a.layer) continue
      // 半径内にも最寄りの候補にも入らない点は、距離を求めずに除く。
      const limit = Math.max(30, best)
      if (Math.abs(p.x - a.x) >= limit || Math.abs(p.y - a.y) >= limit) continue
      const d = far(p, a)
      if (d < 30) near.push({ p, d })
      if (d < best) {
        best = d
        last = p
      }
    }
    // 近くても城壁の内と外に分かれていることがあるので、近い順に試す。
    near.sort((p, q) => p.d - q.d)
    if (near.some(({ p }) => !left(p, a, 6000))) continue
    // 道から遠い所は、着けた所のうち、いちばん近い所からも探す。
    const first = a.layer ? been.find((p) => p.layer === a.layer) : road(a)
    let d = first ? left(first, a, 60000) : 99
    if (d && last) d = Math.min(d, left(last, a, 60000))
    if (d) lost.push(`${a.id} (${a.x.toFixed(1)}, ${a.y.toFixed(1)}) 残り ${d.toFixed(1)}`)
  }
  return [...lost, ...sealed(site, space, region)]
}

// 手を伸ばす物と、届く距離。沖の舟を描く所は、歩いて行く所ではない。
const reachable = (site: Site) => [
  ...site.stores.map((s) => ({ ...s, near: s.reach ?? 1.5 })),
  ...site.posts
    .map((p) => ({ ...p, near: (p.girth ?? 0) + (p.reach ?? 1.6) }))
    .filter((p) => p.use !== 'parade'),
]
// 周りの立てる所のどこからも、壁に遮られて手が届かない置き場と使う所を集める。
function sealed(site: Site, space: Space, region?: string) {
  const out: string[] = []
  for (const a of reachable(site)) {
    if (!site.shown(a) || (region && a.id.split('/')[1] !== region)) continue
    let ok = false
    for (let r = 0; r < a.near && !ok; r += 0.12)
      // 中心ではどの向きも同じ点になる。
      for (let k = 0; k < (r === 0 ? 1 : 24) && !ok; k++) {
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
