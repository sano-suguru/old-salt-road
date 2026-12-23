import { distance, pos, type Land, type Prop, type Pos } from '../game/model'
import { vent } from '../game/heat'
import { InvalidLayout } from './alternative'
import { worldRoll } from './random'
import { barrier, blocked, intercept, move, nearby, solid } from './space'
import { at, centre } from './terrain'
import { habitatVersion } from './version'

const base = centre('C')
const site = (x: number, y: number, floor = 0) => at(base.x + x, base.y + y, floor)
const pit = site(14, -15)
const stairs = site(19.5, -12.35)
const drill = site(7, -11, -1)

function board(id: string, p: Pos, w: number, h: number): Prop {
  return { ...p, id: 'C-screen-' + id, kind: 'post', name: '坑道の遮蔽板', hp: 60, w, h, items: [] }
}

// 二つの寝床とその手前の厚板をまとめて選ぶ。炉屋が荒らされた場合は坑口の奥に寄る。
function sites(g: Land) {
  const house = g.houses.find((h) => h.id === 'C-h0')!
  return [
    {
      id: 'ash',
      rock: site(16.22, -14.58),
      stone: site(20.55, -10.65),
      weight: house.history === 'intact' ? 6 : 2,
    },
    {
      id: 'dust',
      rock: site(16.8, -15),
      stone: site(20.8, -10.65),
      weight: house.history === 'moved' ? 6 : 3,
    },
    {
      id: 'slag',
      rock: site(17.29, -14.65),
      stone: site(21.05, -10.65),
      weight: house.history === 'raid' ? 7 : 2,
    },
  ]
}
function screens(rock: Pos, stone: Pos) {
  return [
    board('portal', site(15.15, -15), 0.33, 1.41),
    board('rock', at(rock.x, base.y - 13.22), 1.32, 0.33),
    board('stone', at(stone.x - 0.17, base.y - 9.55), 0.92, 0.32),
    board('west', site(7, -12, -1), 1.76, 0.31),
    board('east', site(21, -18, -1), 1.76, 0.31),
  ]
}
function clear(g: Land, start: Pos, end: Pos) {
  const p = pos(start)
  move(g, p, end.x - p.x, end.y - p.y)
  return distance(p, end) < 1e-6
}
export function furnace(g: Land, seed: number) {
  const snake = g.actors.find((a) => a.name === 'バジリスク')!
  const fallen = g.actors.find((a) => a.id === 'C-dead22')!
  // 候補はID順。関係のない集落を再抽選せず、この組だけ最大二度選び直す。
  const pool = sites(g)
  const area = {
    ...g,
    props: g.props.filter((b) => Math.abs(b.x - pit.x) < 16 && Math.abs(b.y - pit.y) < 12),
  }
  for (let index = 0; pool.length; index++) {
    let draw =
      worldRoll(seed, {
        version: habitatVersion,
        regionId: 'C',
        placeId: 'foundry',
        purpose: 'nest',
        index,
      }) * pool.reduce((sum, b) => sum + b.weight, 0)
    const candidate = pool.splice(
      pool.findIndex((b) => (draw -= b.weight) < 0),
      1,
    )[0]!
    const { rock, stone } = candidate
    const boards = screens(rock, stone)
    const test = { ...area, props: [...area.props, ...boards] }
    if (
      boards.some((b) =>
        // 地下は低い梁と平行に並ぶ。長辺の半分を半径にすると離れた梁にも当たる。
        b.floor < 0
          ? nearby(area, b, Math.hypot(b.w, b.h) / 2).some(
              (v) =>
                solid(v, 'walk') &&
                Math.abs(v.x - b.x) < (v.w + b.w) / 2 &&
                Math.abs(v.y - b.y) < (v.h + b.h) / 2,
            )
          : blocked(area, b, Math.max(b.w, b.h) / 2),
      ) ||
      blocked(test, rock) ||
      blocked(test, stone) ||
      !clear(test, rock, stone) ||
      !clear(test, stone, rock)
    ) {
      g.repairs?.push('クプファー鉱山の岩と石床を再選定 ' + candidate.id)
      continue
    }
    g.props.push(...boards)
    Object.assign(snake, rock, { home: pos(rock), work: stone })
    // 地下の既存枠を一本の折れた梁の下へ回す。街道の死者には触れない。
    Object.assign(fallen, drill, { home: pos(drill), name: '這う死者', hp: 32 })
    return
  }
  throw new InvalidLayout('クプファー鉱山で石床まで腹を引ける坑口がない')
}

export function checkFurnace(g: Land) {
  const snake = g.actors.find((a) => a.name === 'バジリスク')
  const forge = nearby(g, stairs, 10).find((b) => b.name === 'ふいご')
  if (
    !snake?.work ||
    !forge ||
    !nearby(g, pit, 0).some((b) => b.kind === 'stairs' && b.to?.floor === -1)
  )
    throw new InvalidLayout('クプファー鉱山の巣か入口がない')
  const { home: rock, work: stone } = snake
  if (
    distance(snake, rock) > 0 ||
    distance(pit, rock) > 4 ||
    distance(stone, forge) > 3 ||
    !clear(g, rock, stone) ||
    !clear(g, stone, rock)
  )
    throw new InvalidLayout('坑口と石床を行き来できない')
  const rockCover = at(rock.x, stairs.y)
  const stoneCover = at(stone.x, base.y - 8.65)
  for (const [from, to, id] of [
    [rock, pit, 'portal'],
    [rock, rockCover, 'rock'],
    [stone, stoneCover, 'stone'],
  ] as const) {
    if (blocked(g, to) || barrier(g, from, to, 'sight')?.id !== 'C-screen-' + id)
      throw new InvalidLayout('クプファー鉱山の遮蔽が欠損 ' + id)
  }
  const fallen = g.actors.find((a) => a.id === 'C-dead22')
  if (fallen?.name !== '這う死者' || distance(fallen, drill) > 0)
    throw new InvalidLayout('折れた梁の下に這う死者がいない')
  for (const side of [-1, 1]) {
    const x = 14 + 7 * side
    const screen = barrier(g, site(x, -15, -1), site(x, -15 - side * 4, -1), 'sight')
    if (screen?.name !== '坑道の遮蔽板') throw new InvalidLayout('横穴の遮蔽板がない')
  }
  // 運転中を最悪ケースとし、外階段と二つの退避点を経て斜坑まで歩く。
  const danger = {
    ...forge,
    y: forge.y + vent.offset + vent.length / 2,
    w: vent.half * 2,
    h: vent.length,
  }
  const landing = at(stairs.x, stoneCover.y)
  let prev = site(19.5, 0)
  for (const p of [landing, stoneCover, landing, stairs, rockCover, at(pit.x, stairs.y), pit]) {
    if (!clear(g, prev, p) || intercept(prev, p, danger) <= 1)
      throw new InvalidLayout('クプファー鉱山の外階段を通れない')
    prev = p
  }
}
