import { landmark } from './landmarks'
import { sideways, upright, uprightProp } from '../world/frontage'
import { headworks } from './headworks'
import { timber, offcuts } from './stock'
import { creel } from './wicker'
import { wheat } from './furrows'
import { boatwork } from './marsh'
import { caskRail } from './tavern'
import { coppice } from './hunt'
import { placard } from './placard'
import { lantern, townLamp } from './lantern'
import { cistern } from './cistern'
import { appleTree } from './pippin'
import { scarp } from '../world/elevation'
import { bluff } from './bluffs'
import { bundle, goods } from './goods'
import { landing, treads } from './surfaces'
import { imprint } from './sections'
import { doorLeaf, pier } from './woodwork'
import { ajar } from '../game/hinges'
import { openThickness } from '../game/pins'
import { postHeight } from '../game/roofline'
import { lowered } from './cut'
import { recovered } from './missiles'
import { isPatch } from '../world/masonry'
import { patch } from './masonry'
import { bridgehead } from './bridgehead'
import { freight } from './freight'
import { roadside, windbreak } from './roadside'
import { firebed, furniture } from './furniture'
import { distance, type Game, type Pos, type Prop, type House } from '../game/model'
import { machine } from './mill'
import { finish } from './roofing'
import { mat, noise } from './palette'
import { type Paint, iron, wood, oak, beam, cream, rock, tone } from './paint'
import { aging } from './country'
import { wreckage } from './ruins'
import { snag } from './snag'
import { fire, gutter, taper } from './weather'
import { belfry, pullCord } from './belfry'
import { yardTrace } from './market'
import { mortuaryBar, hatchPin } from './mortuary'
import { treatment } from './ward'

function wall(p: Paint, b: Prop, home: House | undefined, cut: boolean, gap = 0) {
  const { x, y, w, h } = b,
    vertical = w < h,
    d = vertical ? h : w
  const angle = vertical ? Math.PI * 0.5 : 0
  const low = lowered(p, b, home, cut)
  function part(
    u: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    c: number,
    m = 0,
  ) {
    p.box(x + (vertical ? 0 : u), y + (vertical ? u : 0), z, width, depth, height, c, m, angle)
  }
  if (b.kind === 'door') {
    for (const s of [-1, 1]) part((s * (d + 0.12)) / 2, 0, 0.19, 0.41, low ? 0.36 : 2.49, beam)
    if (!low) part(0, 2.13, d + 0.24, 0.44, 0.47, beam, mat.wood)
    // 閂を引く前の城門を開いた道と見間違えないよう、手前にも鉄帯を残す。
    const rail = low && b.name === '城門' && !b.open
    const leaf = doorLeaf(d, low)
    const size = {
      w: d,
      h: b.open ? openThickness : Math.min(w, h),
      top: rail ? 0.82 : low ? 0.36 : 2.08,
    }
    if (b.open) {
      // 木製ドアは閉めたときと同じ板と金具。蝶番を中心に内側へ回す。
      if (vertical) imprint(p, leaf, x + d / 2, y - d / 2, 0.05, 0, size)
      else imprint(p, leaf, x - d / 2, y - d / 2, 0.05, -Math.PI / 2, size)
    } else {
      // 開き切るまでの戸板は、閉めた位置と開いた位置の間を蝶番で回る。
      const turn = vertical ? Math.PI / 2 - (gap * Math.PI) / 2 : (-gap * Math.PI) / 2
      const u = (Math.cos(turn) * d) / 2,
        v = (Math.sin(turn) * d) / 2
      if (vertical) imprint(p, leaf, x + u, y - d / 2 + v, 0.05, turn, size)
      else imprint(p, leaf, x - d / 2 + u, y + v, 0.05, turn, size)
      if (rail) {
        part(0, 0.74, d, 0.36, 0.13, iron)
        for (const s of [-1, -0.5, 0, 0.5, 1]) part(s * d * 0.45, 0.76, 0.078, 0.417, 0.089, cream)
      }
      if (b.barred || b.reinforced) part(0, low ? 0.26 : 1.04, d + 0.38, 0.49, 0.18, oak)
    }
    if (b.name === '搬入口の板戸') hatchPin(p, b, low)
    return
  }
  if (b.kind === 'stone' && b.name === '支柱の隙間') {
    const rise = (b.stage ?? 45) / 100
    for (const side of [-1, 1]) {
      part(side * (d / 2 - 0.09), 0, 0.18, 0.29, rise, oak, mat.wood)
      part(side * (d / 2 - 0.09), 0.065, 0.2, 0.32, 0.068, iron)
    }
    part(0, rise, d + 0.1, 0.35, 0.25, wood, mat.wood)
    for (const side of [-1, 1]) part(side * (d / 2 - 0.09), rise - 0.01, 0.092, 0.377, 0.27, iron)
    return
  }
  if (b.kind === 'stone' && !home) {
    const depth = Math.min(w, h)
    const fort = b.id.startsWith('B-rampart-') || (b.id.startsWith('B-town-') && b.name === '石壁')
    if (fort) {
      // 門から続く狭間。実際に歩ける切れ目では笠石も途切れる。
      part(0, 0, d, depth, low ? 0.47 : 1.89, 0x96907e, mat.stone)
      part(0, 0.06, d, depth + 0.08, 0.31, 0x646255, mat.stone)
      part(0, low ? 0.47 : 1.89, d, depth + 0.065, 0.13, 0x938875, mat.stone)
      if (vertical) {
        // 破れた塀の脇から庇へ。車輪の轍とは違う靴幅の泥跡。
        const foot = x - Math.sign(x - 1480) * 1.18
        for (let j = 0; j < 14; j++) {
          const v = y + h / 2 + 1.55 - j * 0.52
          p.ground(
            foot + (j % 2 ? 0.12 : -0.12),
            v,
            0.082,
            0.12,
            0.26,
            j % 2 ? 0x6f5038 : 0x856442,
            0,
            (j % 2 ? 1 : -1) * 0.22,
          )
        }
      }
      if (low) return
      const n = Math.round(d / 1.51),
        span = d / n
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * span - d / 2
        const wear = noise(x + i, y)
        const width = span * (wear < 0.23 ? 0.34 : 0.54)
        const rise = wear < 0.23 ? 0.09 + wear : 0.48
        part(u, 2.02, width, depth, rise, rock, mat.stone)
        part(
          u,
          2.02 + rise,
          width + 0.075,
          depth + 0.075,
          0.105,
          wear < 0.34 ? 0x777553 : tone(0xaba18e, 0.81 + wear * 0.21),
          mat.stone,
        )
      }
      if (!vertical) {
        part(0, 0.17, 0.67, depth + 0.29, 1.09, 0x817b72, mat.stone)
        part(0, 1.26, 0.76, depth + 0.34, 0.15, 0x8e856f, mat.stone)
      }
      return
    }
    part(0, 0, d, depth, b.name === '石壁' && !low ? 2.6 : 0.65, rock, mat.stone)
    return
  }
  part(0, 0, d, 0.31, 0.42, rock, mat.stone)
  if (low) return
  if (home?.name === '教会' && b.kind !== 'window') {
    part(0, 0.42, d, 0.31, 2.12, 0xfff4d5, mat.plaster)
    part(0, 0.44, d, 0.36, 0.11, rock)
    if (Math.floor(x + y) % 3 === 0) part(0, 0.53, 0.49, 0.342, 0.28, 0xc3ab85, mat.stone)
    return
  }
  const window = b.kind === 'window'
  const palette = home ? finish(home) : undefined
  const face = home?.name === '教会' ? 0xefe1c7 : (palette?.[3] ?? wood)
  const m = palette?.[4] ?? mat.wood
  const plaster = m === mat.plaster
  part(0, 0.42, d, 0.235, window ? 0.54 : 2.12, face, m)
  if (m === mat.stone && !window) {
    part(0, 0.43, d, 0.31, 0.13, rock)
    part(0, 2.36, d, 0.31, 0.17, rock)
    return
  }
  part(0, 0.45, d, 0.31, 0.134, beam)
  part(0, 2.22, d, 0.31, 0.18, beam)
  if (window) {
    part(0, 1.87, d, 0.26, 0.65, face, m)
    for (const z of [0.89, 1.88]) part(0, z, 1.15, 0.47, 0.12, beam)
    for (const i of [-1, 0, 1]) part(i * 0.46, 0.95, 0.09, 0.235, 0.96, beam)
    if (b.barred) part(0, 1, 0.91, 0.29, 0.86, wood, mat.wood)
    else {
      if (!cut) part(0, 1, 0.88, 0.061, 0.84, 0x2b3837)
      part(0, 1.42, 0.93, 0.29, 0.09, oak)
    }
  } else if (d > 0.66) {
    part(-d / 2, 0.54, 0.112, 0.285, 1.7, beam)
    if (plaster && Math.floor(x + y) % 3 === 0) {
      const s = (vertical ? p.sin : p.cos) > 0 ? 0.144 : -0.144
      p.rod(
        x + (vertical ? s : -0.46),
        y + (vertical ? -0.46 : s),
        0.56,
        vertical ? 0 : 0.93,
        vertical ? 0.93 : 0,
        1.66,
        0.132,
        beam,
      )
    }
  }
}
// 押し抜かれた窓。桟の折れ口と、内側へ散った板が残る。
function broken(p: Paint, b: Prop, cut: boolean) {
  const vertical = b.w < b.h,
    d = vertical ? b.h : b.w
  const at = (u: number, v: number) => ({
    x: b.x + (vertical ? v : u),
    y: b.y + (vertical ? u : v),
  })
  p.box(b.x, b.y, 0, b.w, b.h, 0.34, rock, mat.stone)
  if (!cut)
    for (const s of [-1, 1]) {
      const post = at((s * d) / 2, 0)
      p.rod(post.x, post.y, 0.3, 0, 0, 2, 0.14, beam)
      const stub = at(s * d * 0.32, 0)
      p.rod(stub.x, stub.y, 1.9, vertical ? 0.05 : -s * 0.12, 0.04, 0.44, 0.07, beam)
    }
  for (let i = 0; i < 5; i++) {
    const spot = at((noise(i + b.x, 5) - 0.5) * d, (noise(i + b.y, 9) - 0.5) * 1.5)
    const way = noise(i, b.x) * 6
    p.rod(spot.x, spot.y, 0.1, Math.cos(way) * 0.42, Math.sin(way) * 0.42, 0.03, 0.08, wood)
  }
}
export function prune(p: Paint, focus: Pick<Prop, 'x' | 'y'>, b: Prop) {
  const off = (b.x - focus.x) * p.cos - (b.y - focus.y) * p.sin
  const front = (b.x - focus.x) * p.sin + (b.y - focus.y) * p.cos
  // 幹が少し奥にあっても、こちらへ張り出した低い果樹の枝が顔にかかる。
  if (b.kind === 'apple') return Math.abs(off) < 3.45 && front > -1.4 && front < 7.6
  // 柳の垂れ枝は幹から手前へ約2m。背の高い樅は8m先からも梢が胸にかかる。
  if (b.kind === 'tree' && b.id.startsWith('road-'))
    return (
      Math.abs(off) < 3.2 &&
      front > (b.name === '柳' ? -2.38 : -1.53) &&
      front < (b.name === '樅' ? 9.8 : 8)
    )
  if (b.kind === 'tree' && !b.id.startsWith('D-copse-'))
    return Math.abs(off) < 3.15 && front > -1.45 && front < 8.5
  return Math.abs(off) < 2.9 && front > 0 && front < 8
}
// 向きのある家具は、家を南北に向けた時の形で描いてから家ごと回す。
// 実りと若い葉を見分けられるよう、作物は石や木ほど黒ずませない。
const crops = new Set(['field', 'grain'])
const oriented = new Set(['shelf', 'bed', 'crate', 'hearth'])
// 石で押さえた紙片。垂らした蜜蝋の封だけが、遠目にも黄色い。
function letter(p: Paint, b: Prop) {
  const { x, y } = b
  const tag = b.name === '荷札'
  p.box(x, y - 0.12, 0, 0.42, 0.3, 0.14, rock)
  p.box(x + 0.02, y - 0.1, 0.14, 0.3, 0.2, 0.05, rock, 0, 0.3)
  p.ground(x + 0.03, y + 0.13, 0.02, tag ? 0.2 : 0.34, 0.27, 0xb8a988, 0, 0.25)
  p.ground(x + 0.03, y + 0.17, 0.028, tag ? 0.12 : 0.22, 0.02, 0x4a4032, 0, 0.25)
  p.ground(x + 0.05, y + 0.11, 0.028, tag ? 0.1 : 0.2, 0.02, 0x4a4032, 0, 0.25)
  p.box(x + 0.12, y + 0.05, 0.03, 0.07, 0.07, 0.03, 0xc9a24a)
  if (tag) p.box(x - 0.12, y + 0.09, 0.02, 0.16, 0.025, 0.02, 0x7d3a2c, 0, 0.6)
}
export function prop(
  p: Paint,
  g: Game,
  b: Prop,
  home: House | undefined,
  cut: boolean,
  obstructing = false,
  hidden?: ReadonlySet<string>,
  attackers?: readonly Pos[],
) {
  const turned = !!home && sideways(home) && oriented.has(b.kind) && b.hp > 0
  // 屋内の家具は雨に当たらないため、外壁ほどは黒ずまない。
  const sheltered = home && !['wall', 'window', 'door', 'stone', 'post'].includes(b.kind)
  // 落とした荷や刺さった矢は、置かれたばかりの色のまま描く。
  p.wear = home
    ? aging(home) * (sheltered ? 0.35 : 1)
    : b.kind === 'bag'
      ? 0
      : crops.has(b.kind)
        ? 0.5
        : 1.2
  if (!turned) piece(p, g, b, home, cut, obstructing, hidden, attackers)
  else {
    p.turn(home)
    piece(p, g, uprightProp(home, b), upright(home), cut, obstructing, hidden, attackers)
    p.unturn()
  }
  p.wear = 0
}
function piece(
  p: Paint,
  g: Game,
  b: Prop,
  home: House | undefined,
  cut: boolean,
  obstructing = false,
  hidden?: ReadonlySet<string>,
  attackers?: readonly Pos[],
) {
  const { x, y, w, h } = b,
    ripe = (b.ready ?? 0) <= g.time
  if (isPatch(b)) {
    patch(p, b, obstructing || (cut && (!home || (b.y - home.y) * p.cos > 0)))
    return
  }
  if (b.kind === 'window' && b.hp <= 0) {
    broken(p, b, cut || obstructing)
    return
  }
  if (b.hp <= 0 && b.kind !== 'boat' && b.kind !== 'cart') {
    if (b.kind === 'wall' || b.kind === 'door')
      for (let j = 0; j < 4; j++)
        p.box(x + noise(2, j) - 0.5, y + noise(3, j) - 0.5, 0.08, 0.5, 0.136, 0.08, wood, 0, j)
    return
  }
  if (scarp(b)) {
    bluff(p, g, b, cut, hidden)
    return
  }
  if (b.kind === 'stone' && wreckage(p, b, cut || obstructing)) return
  if (b.name === '坑道の遮蔽板') return // 板全体は foundry で視線に合わせて描く。
  if (!b.floor && (b.kind === 'grave' || b.kind === 'stone') && bridgehead(p, b, cut)) return
  if (b.name === '鐘楼の引き綱') {
    pullCord(p, g, b, hidden)
    return
  }
  if (b.name === '搬入口の横木') {
    mortuaryBar(p, g, b)
    return
  }
  if (treatment(p, b, cut)) return
  if (b.id.startsWith('road-')) {
    if (b.name === '風倒木' && windbreak(p, g, b)) return
    const threats =
      b.kind === 'tree' && obstructing && attackers?.length
        ? attackers.filter((a) => prune(p, a, b))
        : undefined
    if (roadside(p, b, cut || obstructing, g.roads, g.player, threats)) return
  }
  if (b.name === '教会の雨樋' || b.name === '町の雨樋' || b.name === '雨樋') {
    gutter(p, g, b, cut || obstructing)
    return
  }
  switch (b.kind) {
    case 'window':
    case 'door':
    case 'wall':
    case 'stone':
      wall(
        p,
        b,
        obstructing ? undefined : home,
        cut || obstructing,
        b.kind === 'door' ? ajar(g, b) : 0,
      )
      if (!cut && !obstructing && home && home.id[0] === 'F') {
        const turned = sideways(home)
        if (turned) p.turn(home)
        boatwork(p, uprightProp(home, b), upright(home))
        if (turned) p.unturn()
      }
      break
    case 'candle':
      if ((b.fuel ?? 0) > g.time)
        taper(p, x, y, b.floor < 0 ? 0.1 : 0.8, Math.min(1, ((b.fuel ?? 0) - g.time) / 43200), b.id)
      break
    case 'mark':
      landmark(p, b, cut)
      break
    case 'well':
      cistern(p, b, cut || obstructing)
      break
    case 'apple':
      appleTree(
        p,
        b,
        ripe,
        cut || obstructing,
        g.player,
        attackers?.length && (cut || obstructing)
          ? attackers.filter((a) => prune(p, a, b))
          : undefined,
      )
      break
    case 'tree': {
      if (b.id.startsWith('D-copse-')) coppice(p, b, cut || obstructing)
      else
        snag(
          p,
          x,
          y,
          0.9,
          cut || obstructing,
          g.player,
          attackers?.length && (cut || obstructing)
            ? attackers.filter((a) => prune(p, a, b))
            : undefined,
        )
      break
    }
    case 'hearth':
    case 'torch': {
      if (townLamp(b)) {
        lantern(p, g, b, attackers)
        break
      }
      const torch = b.kind === 'torch'
      if (torch) {
        p.box(x, y, 0, 0.123, 0.123, 1.6, wood)
        p.box(x, y, 1.31, 0.25, 0.25, 0.29, iron)
      } else {
        if (home && b.id.startsWith(home.id + '-')) firebed(p, b, home)
        p.box(x, y, 0, w, h, 0.4, rock, mat.stone)
        p.box(x, y, 0.4, w * 0.71, h * 0.71, 0.18, iron)
        for (const s of [-1, 1]) p.box(x, y, 0.58, 0.77, 0.14, 0.13, wood, 0, s * 0.5)
      }
      if (torch || (b.fuel ?? 0) > g.time) fire(p, x, y, torch ? 1.59 : 0.69, false, b.id)
      break
    }
    case 'shelf':
    case 'bed':
    case 'crate':
      furniture(p, b, home)
      break
    case 'stairs':
      if (!b.floor) headworks(p, b, hidden)
      if (!b.floor && b.id.startsWith('E-cellar-'))
        caskRail(p, x, y, !b.house, !!hidden?.has(b.id + '/1'))
      p.ground(x, y, landing, w, h, iron)
      // 炉の傍でも一枚の白い板に見えないよう、踏まれた石の縁に暗い溝を残す。
      treads(b, (u, v, z, width, depth, rise) => {
        p.box(u, v, z, width, depth, rise, tone(0x847b68, 0.56 + rise), mat.stone)
        p.ground(u, v + depth * 0.32, z + rise + 0.002, width, depth * 0.29, 0x3e3831)
      })
      for (const s of [-1, 1]) {
        const edge = x + (s * w) / 2
        p.box(edge, y, 0.06, 0.13, h, 0.6, beam, mat.wood)
        p.box(edge, y, 0.63, 0.145, h, 0.065, oak)
        for (const end of [-1, 1]) p.box(edge, y + end * h * 0.34, 0.56, 0.172, 0.118, 0.153, iron)
      }
      break
    case 'bell':
      belfry(p, g, b, home?.name === '教会' && !cut)
      break
    case 'cart':
    case 'boat':
      freight(p, g, b)
      break
    case 'post': {
      const top = cut && b.name === '軒柱' ? 0.81 : postHeight(b)
      imprint(p, pier(w, h, top), x, y, 0, 0, { w, h, top })
      break
    }
    case 'grave':
    case 'sign': {
      if (b.kind === 'sign' && b.id.endsWith('-note')) {
        placard(p, b, g.player, attackers)
        return
      }
      if (b.id.startsWith('yard-')) {
        yardTrace(p, b)
        return
      }
      if (b.kind === 'sign' && b.name === '桟橋') break
      if (b.id.startsWith('else-')) {
        letter(p, b)
        return
      }
      const grave = b.kind === 'grave'
      p.box(x, y, 0, grave ? 0.45 : 0.17, 0.18, 1.44, grave ? rock : wood)
      p.box(x, y, 1, grave ? 0.87 : 1.37, 0.245, 0.26, grave ? rock : oak)
      break
    }
    case 'floor':
      p.box(x, y, -0.07, 1, 1, 0.15, oak, mat.wood)
      break
    case 'roof':
      if (b.falls) fallWarning(p, b)
      else if (!cut && distance(b, g.player) > 3) p.box(x, y, 2.5, 1, 1, 0.125, wood, mat.tile)
      break
    case 'bag':
      if (!b.items.length) break
      if (recovered(p, g, b) || goods(p, b)) break
      bundle(p, x, y, 0.08)
      break
    case 'grain':
    case 'field':
      wheat(p, b, g.time)
      break
    case 'straw':
      for (let i = 0; i < 18; i++) {
        const u = x + noise(i, 23) - 0.5,
          v = y + noise(i, 54) - 0.5
        p.rod(u, v, 0, 0.1, 0.03, ripe ? 0.71 : 0.31, 0.066, ripe ? 0xedba50 : 0x64624a)
        if (ripe) p.box(u + 0.1, v, 0.69, 0.096, 0.11, 0.19, cream)
      }
      break
    case 'scrap':
      offcuts(p, x, y, ripe)
      break
    case 'rock':
    case 'log':
    case 'branch':
      if (b.kind === 'log' && b.name !== '流木') {
        timber(p, x, y, ripe)
      } else if (ripe) {
        const stone = b.kind === 'rock',
          stick = b.kind === 'branch'
        for (let i = 0; i < 3; i++)
          p.box(
            x + i * 0.127,
            y + noise(23, i) * 0.16,
            0.036 + i * 0.066,
            stone ? 0.29 : stick ? 0.73 : 1.47,
            stone ? 0.27 : stick ? 0.08 : 0.31,
            stick ? 0.106 : 0.22,
            stone ? rock : wood,
            0,
            i * 0.37,
          )
      }
      break
    case 'fish':
      creel(p, g, b)
      break
    case 'facility':
    case 'loom':
      machine(p, g, b)
      break
  }
}

// 落下時の gap < 0.3 と同じ輪郭。幅の広い庇でも四隅が警告の外に出ないようにする。
// 軒下や夜でも境界の内外を読めるよう、暗い縁と橙の線は照明に左右されない。
export function fallWarning(p: Paint, b: Prop) {
  for (const s of [-1, 1]) {
    for (const [z, r, c] of [
      [0.112, 0.19, 0x66321c],
      [0.126, 0.098, 0xffab49],
    ] as const) {
      p.ground(b.x, b.y + s * (b.h / 2 + 0.3), z, b.w, r, c, mat.warning)
      p.ground(b.x + s * (b.w / 2 + 0.3), b.y, z, r, b.h, c, mat.warning)
      for (const t of [-1, 1]) {
        p.ground(
          b.x + s * (b.w / 2 + 0.15),
          b.y + t * (b.h / 2 + 0.15),
          z,
          0.47,
          r,
          c,
          mat.warning,
          (-s * t * Math.PI) / 4,
        )
      }
    }
  }
}
