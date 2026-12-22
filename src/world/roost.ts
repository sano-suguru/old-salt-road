import { checkTavern, tavernSteps } from './tavern'
import { distance, type Land, type Pos, type Prop } from '../game/model'
import { obstruction, openGround } from '../game/airspace'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { worldRoll } from './random'
import { addProp, barrier, blocked, gap, relocate, nearby } from './space'
import { at } from './terrain'
import { habitatVersion } from './version'

const sides = [-1, 1]
function part(
  id: string,
  name: string,
  kind: Prop['kind'],
  x: number,
  y: number,
  w: number,
  h: number,
): Prop {
  return {
    ...at(x, y),
    id: 'roost-' + id,
    name,
    kind,
    w,
    h,
    hp: kind === 'post' ? 60 : kind === 'roof' ? 60 : 1,
    items: [],
  }
}
function mark(id: string, name: string, x: number, y: number) {
  return part(id, name, 'sign', x, y, 0.25, 0.25)
}
// 木柱ごとに場所を振らず、左右の柱・屋根・降りる面をひと組にしてから選ぶ。
function choose<T extends { id: string; weight: number }>(seed: number, key: string, choices: T[]) {
  if (!choices.length) throw new InvalidLayout(key + 'の止まり場を確保できない')
  const sorted = choices.toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  let r =
    worldRoll(seed, {
      version: habitatVersion,
      regionId: key[0]!,
      placeId: key,
      purpose: 'roost',
      index: 0,
    }) * sorted.reduce((s, b) => s + b.weight, 0)
  for (const b of sorted) {
    r -= b.weight
    if (r < 0) return b
  }
  return sorted.at(-1)!
}

function free(g: Land, b: Prop) {
  return !nearby(g, b, Math.hypot(b.w, b.h) / 2).some(
    (p) =>
      p.hp &&
      !['branch', 'rock', 'torch', 'sign'].includes(p.kind) &&
      Math.abs(b.x - p.x) < (b.w + p.w) / 2 &&
      Math.abs(b.y - p.y) < (b.h + p.h) / 2,
  )
}

function porch(id: string, name: string, x: number, y: number, w: number, h: number) {
  const parts = [part(id, name, 'roof', x, y, w, h)]
  for (const i of sides)
    for (const j of sides)
      parts.push(
        part(
          id + '-' + i + '-' + j,
          name === '厩' ? '厩の梁柱' : '庇の柱',
          'post',
          x + i * (w / 2 - 0.18),
          y + j * (h / 2 - 0.18),
          0.3,
          0.3,
        ),
      )
  return parts
}

// 門の両側には荷車道に沿って14×4mの帯を予約。馬をつないだ跡と同じ側に外の庇が残る。
function fort(g: Land, seed: number) {
  const tower = g.houses.find((h) => h.id === 'B-h1')!
  const plans = sides.flatMap((side) =>
    [0, 1].map((n) => {
      const x = 1480 + side * (4.7 + n * 0.4)
      const roofs = [
        ...porch('B-stable', '厩', x, 420 + n * 2, 5.2, 4.4),
        ...porch('B-yard', '門内の石庇', 1480 - side * 5, 387 + 0.3 * n, 4.2, 3.6),
        ...porch('B-road', '門外の石庇', 1480 + side * 4.2, 404 + n, 3.5, 3.4),
      ]
      const weight =
        (tower.history === 'raid' ? (side > 0 ? 2 : 1) : side < 0 ? 2 : 1) /
        (1 + distance(roofs[0]!, at(1480, 420)))
      return { id: side + '-' + n, weight, roofs }
    }),
  )
  const valid = (p: (typeof plans)[number]) => p.roofs.every((b) => free(g, b))
  let candidates = plans.filter(valid)
  if (!candidates.length) {
    // 厩だけを同じ街路の南へ寄せ直す。門と二つの逃げ場を再抽選しない。
    for (const plan of plans)
      for (const b of plan.roofs) if (b.id.startsWith('roost-B-stable')) b.y += 6
    candidates = plans.filter(valid)
    if (candidates.length) g.repairs?.push('厩を南の空き地へ移した')
  }
  const chosen = choose(seed, 'B-fort', candidates)
  for (const b of [
    ...chosen.roofs,
    mark('B-threshold', '踏み石', 1480, 396),
    mark('B-in', '鉤爪の溝', 1480, 394),
    mark('B-out', '鉤爪の溝', 1480, 416),
  ])
    addProp(g, b)
}

// 既存の門楼と倉庫に支柱を寄せ、壁と柱の間を1.5m以上空ける。
// 休息点を軒先に載せることで、垂直な射線と屋根下からの退避を両立させる。
function town(g: Land, seed: number, west: boolean) {
  const id = west ? 'E-gate' : 'E-wharf'
  const h = g.houses.find((b) => b.id === (west ? 'E-h1' : 'E-h2'))!
  const actor = g.actors.find((a) => a.name === 'ガーゴイル' && distance(a.home, h) < 7)!
  const posts = g.props
    .filter((p) => p.name === '軒柱' && distance(p, h) < 7)
    .toSorted((a, b) => a.x - b.x)
  const y = h.y + 5.33
  if (!actor || posts.length !== 2) throw new InvalidLayout(id + 'の軒柱か石像がない')
  const food = nearby(g, h, 9).filter((p) => p.kind === 'fish' || p.kind === 'crate')
  const options = sides.flatMap((s) =>
    [0, 1].map((i) => {
      const x = h.x + s * (0.13 + 0.17 * i)
      const roof = part(id, west ? '西門の軒' : '荷揚げ場の軒', 'roof', x, y - 0.88, 5.9, 1.8)
      const feet = sides.map((side) => at(x + side * (2.4 + 0.2 * i), y))
      const land = sides.map((side, j) =>
        mark(
          id + '-' + j,
          '石粉の爪跡',
          x + side * 0.7 + (west ? 0.85 : 0),
          west ? 1530.6 + i * 0.25 : 1613.47,
        ),
      )
      const provisions = food.reduce((sum, b) => sum + 1 / (1 + distance(roof, b)), 1)
      const weight = provisions * (h.history === 'raid' ? 1 + i : 2 - i)
      return { id: s + '-' + i, roof, feet, land, weight }
    }),
  )
  const valid = ({ feet, land, roof }: (typeof options)[number]) =>
    feet.every((p) => !nearby(g, p, 0.3).some((b) => b.hp && !posts.includes(b))) &&
    land.every(
      (p, i) =>
        openGround(g, p, 0.5) &&
        obstruction(g, at(roof.x + (i ? 0.7 : -0.7), y), p, 3.5, 0, 0.5) === Infinity,
    )
  let choices = options.filter(valid)
  if (!choices.length) {
    for (const b of options) b.feet = sides.map((s) => at(b.roof.x + s * 2.05, y))
    choices = options.filter(valid)
    if (choices.length) g.repairs?.push(h.name + 'の軒柱を内側へ寄せた')
  }
  const chosen = choose(seed, id, choices)
  for (const [i, p] of posts.entries()) relocate(g, p, chosen.feet[i]!)
  for (const b of [chosen.roof, ...chosen.land]) addProp(g, b)
  const home = at(chosen.roof.x + 0.7, y)
  Object.assign(actor, home)
  actor.home = home
}

export function roost(g: Land, seed: number) {
  fort(g, seed)
  town(g, seed, true)
  town(g, seed, false)
}

// 08E。南西の崩れた縁の下。すべての抽選を済ませてから、道端に落ちた一つを足す。
export function towerRemains(g: Land) {
  const h = g.houses.find((b) => b.id === 'B-h1')!
  addProp(g, part('B-plate', '裂けた胸当て', 'sign', h.x - 4.55, h.y + 6.46, 0.5, 0.36))
}

function requireSpace(ok: boolean, text: string) {
  if (!ok) throw new InvalidLayout(text)
}

// 直線の幅は中心だけでなく左右の端まで矩形で調べる。
function clear(g: Land, p: Pos, width: number, depth: number) {
  return !nearby(g, p, Math.hypot(width, depth) / 2).some(
    (b) =>
      b.hp &&
      [
        'roof',
        'tree',
        'apple',
        'door',
        'wall',
        'stone',
        'window',
        'post',
        'well',
        'crate',
        'cart',
      ].includes(b.kind) &&
      Math.abs(p.x - b.x) < (width + b.w) / 2 &&
      Math.abs(p.y - b.y) < (depth + b.h) / 2,
  )
}
// 地上から下りた同じ踊り場に戻れる階段だけを、裏口として採用する。
function stairs(g: Land, p: Pos) {
  const end = nearby(g, p, 0).find((b) => b.kind === 'stairs' && b.hp)?.to
  if (
    !end ||
    end.floor !== -1 ||
    !nearby(g, end, 0).some((b) => b.kind === 'stairs' && b.hp && b.to && distance(b.to, p) < 0.01)
  )
    throw new InvalidLayout('地下の退路がない')
  return end
}
export function checkRoost(g: Land) {
  const props = new Map(
    g.props.filter((b) => b.id.startsWith('roost-')).map((b) => [b.id.slice(6), b]),
  )
  function find(id: string) {
    const b = props.get(id)
    if (!b?.hp) throw new InvalidLayout('止まり場に不足 ' + id)
    return b
  }
  const gate = nearby(g, at(1480, 400), 1).find((b) => b.name === '城門' && b.kind === 'door')
  const guard = g.actors.find((a) => a.name === '黒騎士')!
  const tower = g.actors.find((a) => a.name === 'ワイバーン')!
  const stable = find('B-stable')
  // 縁から1.5mの操作域はすべて巣の6m圏外。南の道に立ったまま調べられる。
  const plate = find('B-plate')
  const lane = at(plate.x, tower.home.y + 8)
  requireSpace(
    plate.x < tower.home.x &&
      distance(tower.home, plate) < 9 &&
      gap(tower.home, plate) > 6 + 1.5 &&
      gap(lane, plate) <= 1.5 &&
      !barrier(g, lane, plate, 'sight') &&
      // 胸当ての西の革紐から、塔の南壁際の弩の破片まで。
      clear(g, at(plate.x + 1.1, plate.y - 1.04), 4.6, 3.45),
    '北塔の下の胸当てを道から調べられない',
  )
  path(g, '北塔の南', [at(lane.x - 2, lane.y), lane, at(lane.x + 2, lane.y)])

  requireSpace(
    !!gate && !gate.open && !!gate.barred && distance(guard.home, find('B-threshold')) < 0.1,
    '城門と踏み石',
  )
  for (const inside of [true, false]) {
    const end = find(inside ? 'B-in' : 'B-out')
    const from = at(end.x, end.y - 14)
    const shelter = find(inside ? 'B-yard' : 'B-road')
    requireSpace(
      tower.home.y < from.y &&
        end.y < stable.y - stable.h / 2 &&
        (inside ? end.y < guard.y : end.y > gate!.y) &&
        clear(g, at(end.x, end.y - 7), 4, 14) &&
        openGround(g, end, 1) &&
        obstruction(g, from, end, 6, 0, 1) === Infinity &&
        !blocked(g, shelter) &&
        distance(shelter, end) < 14,
      '砦の降下帯・退避先 ' + end.id,
    )
  }
  path(g, '地下牢の番所', [at(1480, 383), at(1466, 383)])
  path(g, '地下牢の排水路', [at(1473, 406), at(1480, 406)])
  path(g, '地下牢', [
    stairs(g, at(1466, 383)),
    at(1460, 384.5, -1),
    at(1465, 384.5, -1),
    at(1467, 381.5, -1),
    at(1474, 381.5, -1),
    stairs(g, at(1473, 406)),
  ])
  const horse = g.actors.find((a) => a.name === '首のない軍馬')!
  requireSpace(clear(g, at(1454.5, 1530), 14, 3), '軍馬の直線')
  for (const key of ['E-gate', 'E-wharf']) {
    const roof = find(key)
    const a = g.actors.find((b) => b.name === 'ガーゴイル' && distance(b.home, roof) < 2)
    if (!a) throw new InvalidLayout(key + 'の石像')
    const posts = nearby(g, roof, 3.15).filter((p) => p.kind === 'post' && p.hp)
    requireSpace(posts.length === 2 && clearWalk(g, roof), '軒の歩道と柱 ' + key)
    for (const i of [0, 1]) {
      const landing = find(key + '-' + i)
      const rest = at(roof.x + (i ? 0.7 : -0.7), a.y)
      requireSpace(
        distance(rest, landing) <= 8 &&
          openGround(g, landing, 0.5) &&
          obstruction(g, rest, landing, 3.5, 0, 0.5) === Infinity,
        '軒先から石畳への滑空 ' + key,
      )
      if (key === 'E-gate') {
        const d = distance(landing, at(1461.5, 1530))
        requireSpace(d >= 4 && d <= 10 && distance(landing, horse.home) <= 12, '西門と軍馬')
      }
    }
  }
  checkTavern(g)
  const door = nearby(g, at(1555, 1598, -1), 0).find((b) => b.kind === 'door')
  const lever = nearby(g, at(1553.2, 1598, -1), 0).find((b) => b.name === '地下倉の横木')
  if (!door || !lever || !door.barred) throw new InvalidLayout('地下倉の横木')
  const start = stairs(g, tavernSteps),
    end = stairs(g, at(1550, 1611))
  path(g, '地下倉の横木', [start, lever])
  // 横木を外して通り抜けられるか確かめ、生成時の閉じた状態へ戻す。
  const open = door.open
  try {
    door.open = true
    path(g, '地下倉の抜け道', [lever, end])
  } finally {
    if (open === undefined) delete door.open
    else door.open = open
  }
  path(g, '荷揚げ場の抜け道', [at(1550, 1611), at(1550, 1610.4), at(1564, 1610.4)])
}

function clearWalk(g: Land, roof: Prop) {
  for (let i = -5; i <= 5; i++)
    if (blocked(g, at(roof.x + i * 0.6, roof.y - 0.08), 0.75)) return false
  return true
}
