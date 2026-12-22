import design from '../../data/design.json'
import { stack } from '../game/catalog'
import { distance, pos, region, type Land, type Pos, type Prop } from '../game/model'
import { worldRoll } from './random'
import { cartRadius } from './space'
import { ridge } from './ridge'
import { at, water } from './terrain'
import { generatorVersion, roadsideVersion } from './version'

// 起点から数えて何番目の目印で脇道に入るか。二つ先の目印で本線へ戻る。
type Roadside = {
  fork: number
  trail: string
  trace: string
  woods: string
  density: number
  cover: string[]
  salvage: string[]
}
const profiles: Record<string, Roadside> = {
  DA: {
    fork: 1,
    trail: '獣道',
    trace: '鋸屑',
    woods: '樅',
    density: 14,
    cover: ['風倒木', '炭窯跡'],
    salvage: ['wood', 'plank'],
  },
  AB: {
    fork: 5,
    trail: '尾根道',
    trace: '猟犬の足跡',
    woods: '樅',
    density: 11,
    cover: ['尾根の柵', '風倒木'],
    salvage: ['arrow', 'leather'],
  },
  BC: {
    fork: 6,
    trail: '崖の小径',
    trace: '野ざらしの骨',
    woods: '樅',
    density: 2,
    cover: ['崩れた石垣', '旧坑口'],
    salvage: ['iron', 'rope'],
  },
  BE: {
    fork: 2,
    trail: '厩の裏道',
    trace: '蹄の跡',
    woods: '楡',
    density: 3,
    cover: ['厩の跡', '崩れた石垣'],
    salvage: ['straw', 'rope'],
  },
  DE: {
    fork: 5,
    trail: '税逃れの小径',
    trace: '外れた車輪',
    woods: '楡',
    density: 3,
    cover: ['放棄された荷車', '税小屋跡'],
    salvage: ['wheel', 'cloth'],
  },
  EF: {
    fork: 1,
    trail: '土手の小径',
    trace: '舟を引いた跡',
    woods: '柳',
    density: 4,
    cover: ['橋脚', '風倒木'],
    salvage: ['rope', 'plank'],
  },
  CF: {
    fork: 2,
    trail: '赤錆の浅瀬',
    trace: '銅滓の跡',
    woods: '柳',
    density: 3,
    cover: ['赤錆の岩', '放棄された荷車'],
    salvage: ['iron', 'nail'],
  },
}

function line(points: Pos[]) {
  const segments = points.slice(1).map((b, i) => {
    const a = points[i]!,
      d = distance(a, b)
    return { a, d, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d }
  })
  const length = segments.reduce((m, s) => m + s.d, 0)
  function station(m: number) {
    let offset = m
    for (const { a, d, dx, dy } of segments) {
      if (offset > d) {
        offset -= d
        continue
      }
      const side = (lateral = 0, along = 0) =>
        at(a.x + dx * (offset + along) - dy * lateral, a.y + dy * (offset + along) + dx * lateral)
      return { m, side, angle: Math.atan2(dy, dx), vertical: Math.abs(dy) > Math.abs(dx) }
    }
    throw new RangeError('街道の終点を超過')
  }
  function near(p: Pos, radius: number) {
    return segments.some(({ a, d, dx, dy }) => {
      const x = p.x - a.x,
        y = p.y - a.y
      const t = Math.max(0, Math.min(d, x * dx + y * dy))
      return (x - dx * t) ** 2 + (y - dy * t) ** 2 < radius ** 2
    })
  }
  return { length, station, near }
}

type Station = ReturnType<ReturnType<typeof line>['station']>

function bearing(radians: number) {
  return ['東', '南東', '南', '南西', '西', '北西', '北', '北東'][
    (Math.round((4 * radians) / Math.PI) + 8) % 8
  ]!
}
function arrow(name: string, angle: number, metres: number) {
  return bearing(angle) + '・' + name + 'まで' + Math.round(metres) + 'm'
}

// 真ん中を通る人と死者には余裕がある。両輪を通すには狭い。
function squeeze(g: Land, id: string, name: string, s: Pick<Station, 'side' | 'angle'>) {
  for (const side of [-1, 1])
    g.props.push({
      ...s.side(side * 1.25),
      id: id + '-edge' + side,
      kind: 'stone',
      name,
      angle: s.angle + Math.PI / 2,
      w: 1.1,
      h: 1.1,
      hp: 1,
      items: [],
    })
}

export function roadside(g: Land, seed: number) {
  const dead = new Map(design.regions.map((r) => [r.id, r.undead]))
  const actors = new Map(g.actors.map((a) => [a.id, a]))
  for (const [i, { ends }] of design.roads.entries()) {
    const id = ends.join(''),
      plan = profiles[id]!
    const route = g.roads[i]!
    const path = line(route.points)
    const count = Math.round(path.length / 140)
    const draw = (placeId: string, purpose: string, index = 0) =>
      worldRoll(seed, { version: roadsideVersion, regionId: id, placeId, purpose, index })
    const fork = plan.fork,
      join = fork + 2
    const stops = Array.from({ length: count }, (_, n) => {
      const jitter =
        n === 0 || n === fork || n === join || (!route.cart && n === 4)
          ? 0
          : 14 * draw('marker', 'jitter', n) - 7
      return path.station((path.length * n) / count + jitter)
    })
    const points = [stops[fork]!.side(), stops[join]!.side()]
    const cut = line(points)
    g.roads.push({ cart: false, points })
    const [from, to] = ends.map((key) => design.regions.find((r) => r.id === key)!.name)
    const middle = cut.station(cut.length / 2)
    const clearings = [...stops.map((s) => s.side()), middle.side()]
    const offset = Math.floor(draw('ruins', 'abandoned') * 2)
    for (let n = 1; n < count; n++) {
      const stop = stops[n]!,
        key = 'road-' + id + '-' + n
      const { angle, side, vertical, m } = stop
      function put(
        role: string,
        kind: Prop['kind'],
        name: string,
        where: Pos,
        w: number,
        h: number,
        turn = angle,
      ) {
        const p: Prop = {
          ...where,
          id: key + '-' + role,
          kind,
          name,
          w,
          h,
          hp: 1,
          items: [],
          angle: turn,
        }
        g.props.push(p)
        return p
      }
      // 分岐の内側には遮蔽物を置かず、小径を往復できるようにする。
      const end = n === fork || n === join
      let flank = draw('ruins', 'side', n) < 0.5 ? -1 : 1
      if (end) flank = distance(side(1), middle.side()) > distance(side(-1), middle.side()) ? 1 : -1
      if (id === 'EF') flank = -1
      // 曲がり角では進行方向の法線が隣の区間を横切り得る。箱と石垣の
      // 半対角に通行幅を足して調べ、目印を動かさず一組だけ外側へ寄せる。
      const cache = n === 2 || n === count - 2
      const lane = route.cart ? cartRadius : 0.3
      const clear = (s: number) =>
        !path.near(side(s * 4.8), 1.8 + lane) &&
        (!cache || !path.near(side(s * 5.9, -2.5), 0.57 + lane))
      if (!end && !clear(flank) && clear(-flank)) flank = -flank
      clearings.push(side(flank * 6))
      const notice = [arrow(from!, angle + Math.PI, m), arrow(to!, angle, path.length - m)]
      if (end) {
        const turn = middle.angle + (n === join ? Math.PI : 0)
        notice.push(bearing(turn) + 'の' + plan.trail + 'は徒歩')
      }
      if (!route.cart && (n === 1 || n === 4 || n === count - 1))
        notice.push(id === 'AB' ? '尾根は徒歩　荷車は町へ' : '崖は徒歩　荷車は葦原へ')
      put('sign', 'sign', notice.join('　'), side(flank * 2.3), 0.45, 0.45)
      put('trace', 'sign', plan.trace, side(), 0.6, 0.6)
      const cover = plan.cover[(n + offset) % 2]!
      put('cover', 'stone', cover, side(flank * 4.8), vertical ? 0.8 : 3.5, vertical ? 3.5 : 0.8)
      if (['厩の跡', '税小屋跡', '旧坑口', '炭窯跡'].includes(cover) || id === 'DA')
        put('roof', 'roof', '街道の庇', side(flank * 6), vertical ? 2.6 : 3.5, vertical ? 3.5 : 2.6)
      if (id === 'DA' && cover === '風倒木')
        put('rack', 'hearth', '干し場', side(flank * 6, 1.2), 0.8, 0.8)
      if (n === fork) {
        put('cut-trace', 'sign', plan.trace, middle.side(), 0.6, 0.6, middle.angle)
        if (id !== 'CF') squeeze(g, key + '-cut', plan.cover[0]!, middle)
      }
      if (!route.cart && n === 4) ridge(g, id, side(0, 8))
      // 残された荷を囲む死者は両端の地域の街道枠から移す。総数や初動の群れは変えない。
      if (cache) {
        const box = put('chest', 'crate', '旅人の木箱', side(flank * 5.9, -2.5), 0.8, 0.8)
        box.items.push(
          stack(
            box.id + '-i0',
            plan.salvage[Math.floor(draw(key, 'cargo') * plan.salvage.length)]!,
          ),
        )
        const area = region(box)
        for (const along of [-4.3, 3.9]) {
          const index = dead.get(area)! - 1
          dead.set(area, index)
          const a = actors.get(area + '-dead' + index)!
          const p = side(flank * (2 + draw(a.id, 'shoulder')), along)
          Object.assign(a, p, { home: pos(p), angle: angle - (flank * Math.PI) / 2 })
        }
      }
    }
    // 林縁の疎な列と奥の木立。一区画の樹種・密度を共有し、近道と退避場所は空ける。
    const pass = route.cart ? undefined : stops[4]!.side(0, 8)
    const grove = new Map<number, Pos[]>()
    const forest = id === 'DA' || id === 'AB'
    function free(p: Pos) {
      const cell = Math.floor(p.x / 3) + Math.floor(p.y / 3) * 2048
      for (const row of [-2048, 0, 2048]) {
        for (let x = -1; x <= 1; x++) {
          if (
            grove.get(cell + row + x)?.some((t) => (p.x - t.x) ** 2 + (p.y - t.y) ** 2 < 2.4 ** 2)
          )
            return false
        }
      }
      const filled = grove.get(cell)
      if (filled) filled.push(p)
      else grove.set(cell, [p])
      return true
    }
    function plant(metres: number, trail: boolean) {
      const road = trail ? cut : path
      const origin = road.station(metres)
      const k = (trail ? 'path' : 'grove') + metres
      const saplings = Math.ceil(plan.density * (0.6 + draw(k, 'size')))
      const species = draw(k, 'species') < 0.76 ? plan.woods : '楡'
      const side = draw(k, 'side') < 0.5 ? 1 : -1
      for (let j = 0; j < saplings; j++) {
        const rank = j % 3
        const p = origin.side(
          (j % 4 === 3 ? -side : side) * (4.1 + rank * 3.7 + draw(k, 'edge', j) * 3.7),
          draw(k, 'along', j) * 14 - 7,
        )
        if (pass && Math.abs(p.x - pass.x) < 6 && Math.abs(p.y - pass.y) < 17) continue
        if (path.near(p, 3.5) || cut.near(p, 2.5) || water(p.x, p.y, g.template, generatorVersion))
          continue
        if (clearings.some((c) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < 5.7 ** 2) || !free(p))
          continue
        g.props.push({
          ...p,
          id: 'road-' + id + '-' + k + '-' + j,
          kind: 'tree',
          name: species,
          w: 0.45,
          h: 0.45,
          hp: 1,
          items: [],
        })
      }
    }
    for (let m = 122; m < path.length - 115; m += forest ? 8 : 18) plant(m, false)
    for (let m = 22; m < cut.length - 18; m += forest ? 9 : 18) plant(m, true)
  }
  // 軍馬が肩を入れられない一メートルの逃げ場。道路の両側へ音を誘える。
  for (const side of [-1, 1]) {
    const x = 1459 + side * 7,
      y = 1530 + side * 2.5
    for (const flank of [-1, 1]) {
      g.props.push({
        ...at(x + flank * 1.75, y),
        kind: 'stone',
        id: 'road-DE-refuge-' + side + '-' + flank,
        name: '崩れた石垣',
        w: 2.5,
        h: 0.6,
        hp: 1,
        items: [],
      })
    }
    g.props.push({
      ...at(1458 + side * 1.5, 1530 + side * 4),
      kind: 'tree',
      id: 'road-DE-lure-' + side,
      name: '楡',
      w: 0.4,
      h: 0.4,
      hp: 1,
      items: [],
    })
    g.props.push({
      ...at(1480 + side * 9, 400),
      kind: 'stone',
      id: 'road-BE-gap-' + side,
      name: '崩れた石垣',
      w: 1.3,
      h: 0.6,
      hp: 1,
      items: [],
    })
  }
  // 番所の東側。城門の横木を外す前から通れる歩行路。
  g.roads.push({
    cart: false,
    points: [at(1480, 390), at(1487.8, 390), at(1487.8, 410), at(1480, 410)],
  })
}
