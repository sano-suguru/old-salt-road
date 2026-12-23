import { meter } from '../../e2e/meter'
import { oreBank, fume } from './ore'
import { townLamp } from './lantern'
import { clearAir } from './air'
import { machinePhase } from './mill'
import { spray } from './impacts'
import { directSound, type Game, type House, type Pos, type Prop } from '../game/model'
import { footprint } from '../game/traces'
import { sinB, cosB } from './projection'
import { obscures } from './church'
import { limit } from './pixels'
import { inFrame, downpour, drops, impact, patch, wetFloor } from './rainfall'
import { nearby } from '../world/space'
import { outlet, rainHeight } from '../world/rain'
import { mat, noise } from './palette'
import { type Paint, type Camera, white, tau } from './paint'

// 運ぶ灯も世界座標ではなく品物の識別子で位相を決める。
function phase(id: string) {
  let n = 0
  for (let i = 0; i < id.length; i++) n = (Math.imul(n, 31) + id.charCodeAt(i)) >>> 0
  return n % 233
}
export function fire(p: Paint, x: number, y: number, z: number, held = false, id = '') {
  const flame = Math.floor(p.seconds * 12) + phase(id)
  const air = p.air ?? p
  // 負の値は揺れる火の縁の位相。通常の灯りの強さとは区別する。
  p.lamp(x, y, z, p.flash ? -(0.5 + noise(flame, 14)) : -1, held)
  // 芯、縁、火の粉を一面で転送する。奥行き順で背の高い縁が芯を覆わない。
  const frame = flame % 12
  const w = Math.max(0.79, 12 / p.k)
  air.flame(x, y, z - 0.022, w, 0.89, mat.wick, frame)
}
function smoke(p: Paint, g: Game, b: Prop, z: number, count: number) {
  const { x, y } = b
  const t = (Math.floor(p.seconds * 8) + phase(b.id)) / 8
  for (let i = 0; i < count; i++) {
    const progress = ((t * 0.63) % 0.25) + 0.25 * i
    const drift = progress * progress * 0.84 + 0.139 * noise(i, 14)
    const size = progress * 0.81 + 0.21
    const height = z + 0.42 + progress * 1.71
    if (clearAir(g, b, x + drift, y, height + size))
      p.sprite(x + drift, y, height, size, size, 0x706b61, mat.smoke)
    const tip = z + progress * 1.23
    if (clearAir(g, b, x + drift, y + 0.11, tip + 0.104))
      p.sprite(x + drift, y + 0.11, tip, Math.max(1 / p.k, 0.066), 0.104, 0xf3991b, mat.flame)
  }
}

const bronze = 0x5f8c83,
  brass = 0xe9b659
const chapel = { reach: 3.84, depth: -0.28 }
const street = { reach: 6, depth: -1 }

// 投影した溝と人物の矩形が、画面の水平・垂直と溝の法線のどれでも離れていないか。
// 見下ろし分を高さに換算し、肩幅に樋の縁を加えておく。頭の上を通る溝は残す。
function crosses(
  p: Paint,
  startX: number,
  startY: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
) {
  const x = startX + dx * 0.5,
    y = startY + dy * 0.5
  const u = x * p.cos - y * p.sin,
    du = (dx * p.cos - dy * p.sin) * 0.5
  const h = z + dz * 0.5 - ((x * p.sin + y * p.cos) * sinB) / cosB - 1
  const dh = (dz - ((dx * p.sin + dy * p.cos) * sinB) / cosB) * 0.5
  const width = 0.65,
    height = 1.27
  return (
    Math.abs(u) <= width + Math.abs(du) &&
    Math.abs(h) <= height + Math.abs(dh) &&
    Math.abs(u * dh - h * du) <= width * Math.abs(dh) + height * Math.abs(du)
  )
}

export function cutGutter(
  p: Paint,
  b: Prop,
  player: Pos,
  homes: House[],
  cut: ReadonlySet<string>,
) {
  // 教会の吊り金具には外壁が必要。町の二本は独立した軒柱で支える。
  const church = b.name === '教会の雨樋'
  if (church && homes.some((h) => h.name === '教会' && cut.has(h.id))) return true
  const tip = outlet(b)
  const x = b.x - player.x,
    y = b.y - player.y
  const { reach, depth } = church ? chapel : street
  return (
    obscures(p, player, b, (tip.z * cosB) / sinB + 0.4, 0.28) ||
    crosses(p, x, y, tip.z + 0.23, reach, depth, 0.36) ||
    (!church && crosses(p, x - 0.19, y - 0.15, tip.z - 0.62, 1.4, 0, 0.85)) ||
    (!!b.open && crosses(p, x, y, tip.z + 0.16, tip.x - b.x, 0, -0.16))
  )
}

function trough(p: Paint, b: Prop, tip: ReturnType<typeof outlet>) {
  const { x, y } = b
  const z = tip.z + 0.23
  const church = b.name === '教会の雨樋'
  const { reach, depth } = church ? chapel : street
  // 石壁と軒柱から吊った銅の集水溝。屋根側の縁と手前の縁の間を水が流れる。
  p.rod(x, y, z, reach, depth, 0.36, 0.22, 0x29413f)
  for (const side of [-1, 1]) {
    p.rod(x, y + side * 0.13, z + 0.07, reach, depth, 0.36, 0.11, bronze)
    p.rod(x, y + side * 0.13, z + 0.138, reach, depth, 0.36, 0.05, 0xb5cfb5)
  }
  for (const t of [0, 0.5, 1]) {
    const u = x + t * reach,
      v = y + t * depth,
      h = z + t * 0.36
    if (church) {
      p.rod(u, v, h - 0.1, 0, y - v - 0.5, -0.43, 0.113, 0x49382e)
    } else if (t === 0) {
      p.box(u - 0.19, v - 0.15, 0, 0.23, 0.23, h, 0x825336)
      p.rod(u - 0.19, v - 0.15, h - 0.85, 1.4, 0, 0.85, 0.13, 0x533526)
    }
    p.rod(u, v - 0.198, h + 0.134, 0, 0.398, 0, 0.075, brass)
    p.rod(u, v + 0.19, h + 0.134, 0, 0, -0.238, 0.075, brass)
  }
  // 受け口の下は鎖を引いたときだけ開く可動の吐水口。
  p.box(x, y, z - 0.23, 0.34, 0.38, 0.29, bronze)
  p.box(x, y, z + 0.04, 0.486, 0.48, 0.107, 0xd49e4e)
  p.box(x, y, z + 0.13, 0.374, 0.366, 0.023, 0x284644)
  if (b.open) {
    p.rod(x, y, z - 0.07, tip.x - x, 0, -0.16, 0.162, bronze)
    p.rod(x, y + 0.081, z - 0.016, tip.x - x, 0, -0.16, 0.045, 0xa7c8b0)
    p.rod(x + 2.67, y + depth * 0.7, z + 0.25, 0, -depth * 0.7, -0.48, 0.069, brass)
  }
  p.box(tip.x, y, tip.z - 0.043, 0.24, 0.27, 0.163, bronze)
  p.box(tip.x, y, tip.z - 0.051, 0.255, 0.287, 0.054, brass)
  p.rod(x - 0.35, y + 0.158, z, 0.35, 0, 0, 0.139, 0x483627)
  p.rod(x - 0.35, y + 0.16, z, 0, 0, -z + 0.67, 0.079, 0x382a1e)
  for (let i = 0; i < 11; i++)
    p.sprite(x - 0.35, y + 0.21, 0.674 + (i * (z - 0.74)) / 11, 0.112, 0.105, brass)
}

// 樋本体は深度を書き、滴と飛沫は描画の最後に重ねる。
export function gutter(p: Paint, g: Game, b: Prop, cut = false) {
  const { x, y } = b
  const tip = outlet(b)
  if (!cut) trough(p, b, tip)
  // 軒を切っても地上の受け金と鎖の引き輪が目印になる。
  if (cut || b.name === '教会の雨樋') p.box(x - 0.19, y - 0.15, 0, 0.23, 0.23, 0.78, 0x825336)
  p.box(x - 0.19, y - 0.15, 0.66, 0.27, 0.27, 0.12, bronze)
  p.rod(x - 0.19, y - 0.15, 0.7, -0.16, 0.31, 0, 0.11, brass)
  const pull = b.open ? 0.19 : 0
  if (pull) p.rod(x - 0.35, y + 0.16, 0.7, 0, 0, -pull, 0.078, brass)
  p.sprite(x - 0.35, y + 0.16, 0.31 - pull, 0.494, 0.49, 0x412819, mat.ring)
  p.sprite(x - 0.35, y + 0.192, 0.346 - pull, 0.426, 0.425, 0xffcd73, mat.ring)
  if (g.weather === '雨' && !rainHeight(tip.x, tip.y, g.houses, nearby(g, tip, 0))) {
    patch(p, tip.x, y, 0.069, 0.886, 0.616, 0x4c666d)
    patch(p, tip.x + 0.21, y - 0.11, 0.072, 0.56, 0.39, 0x769e9f)
  }
}
// 岸の音には水草が擦れる予告もあるため、実際に水面へ触る音だけを扱う。
const surfaceEvents = new Set(['水音', '石の着水音', '棒で水を打つ', '水しぶき', '着水音'])
export function weather(
  p: Paint,
  g: Game,
  c: Camera,
  homes: House[],
  visible: Prop[],
  marks = 0,
  cut?: ReadonlySet<string>,
) {
  const budget = limit[c.low || (c.level ?? 0) > 0 ? 'low' : 'normal']
  const raining = g.weather === '雨' && !g.player.floor
  let n = spray(p, g, c, budget.particles)
  for (let i = g.noises.length - 1; i >= 0; i--) {
    const s = g.noises[i]!
    if (s.floor !== g.player.floor || Math.abs(s.x - c.x) > 36 || Math.abs(s.y - c.y) > 36) continue
    if (!inFrame(p, c, s.x, s.y, 0) && !inFrame(p, c, s.x, s.y, 1)) continue
    const age = (g.tick - s.tick + c.alpha) / 30
    if (age < 0 || age > 1) continue
    if (s.name === '足音') {
      const angle = footprint(s)
      if (angle !== undefined && marks < budget.marks) {
        const flecks = age < 0.24 && n + 3 <= budget.particles
        wetFloor(p, s.x, s.y, age, angle, flecks)
        if (flecks) n += 3
        marks++
      }
      continue
    }
    if (age > 0.73 || !directSound(s)) continue
    const surface = surfaceEvents.has(s.name)
    const landing = surface || s.name === '落水'
    const splash = landing || s.name === '水を汲む' || s.name === '船底から浸水'
    if (!splash) continue
    const height = s.name === '落水' ? rainHeight(s.x, s.y, homes, nearby(g, s, 0)) : 0
    if (landing && marks < budget.marks) {
      n += impact(p, s.x, s.y, height + 0.078, age, surface ? g : undefined, n < budget.particles)
      marks++
    }
    const count = Math.min(9, budget.particles - n)
    for (let j = 0; j < count; j++) {
      const angle = (j * tau) / 9,
        dist = age * (0.8 + noise(j, s.tick))
      const z = (landing ? 0.092 : 0.78) + age * noise(s.tick, j) * 2.14 - age * age * 4
      if (z < 0) continue
      p.sprite(
        s.x + dist * Math.cos(angle),
        s.y + dist * Math.sin(angle),
        height + z,
        Math.max(1 / p.k, 0.076),
        0.123,
        j % 2 ? white : 0x98cbd6,
      )
      n++
    }
  }
  // 先に新しい接触の飛沫・破片を確保し、残りを煙と火の粉で分ける。
  for (const b of visible) {
    if (n >= budget.particles) break
    if (!b.hp) continue
    if (b.kind === 'stone' && b.id === oreBank) {
      n += fume(p, g, c, b, budget.particles - n)
      continue
    }
    if (b.kind === 'facility' && b.name === '水車') {
      // 加工中の水輪と同じコマで、材質反応を描いた残りの枠に飛沫を収める。
      const turn = machinePhase(p, g, b)
      if (!b.ready || b.ready <= g.time) continue
      for (let i = 0; i < 7 && n < budget.particles; i++) {
        const q = (turn * 2 + i / 7) % 1
        const x = b.x + noise(i, 9) - 0.5,
          y = b.y + 0.54 + q * 0.71,
          z = 0.19 + q * (1 - q) * 1.06
        if (!inFrame(p, c, x, y, z)) continue
        p.sprite(x, y, z, 0.075, 0.096, white)
        n++
      }
      continue
    }
    if (
      n + 2 > budget.particles ||
      !((b.kind === 'torch' && !townLamp(b)) || (b.kind === 'hearth' && (b.fuel ?? 0) > g.time))
    )
      continue
    const z = b.kind === 'torch' ? 1.59 : 0.69
    if (!inFrame(p, c, b.x, b.y, z) && !inFrame(p, c, b.x, b.y, z + 2)) continue
    const pairs = Math.min(4, Math.floor((budget.particles - n) / 2))
    smoke(p, g, b, z, pairs)
    n += pairs * 2
  }
  if (!raining) return
  const roofs = visible.filter((b) => b.kind === 'roof')
  const used = drops(
    p,
    c,
    homes,
    roofs,
    visible,
    budget.rain,
    budget.marks - marks,
    budget.particles - n,
    cut,
  )
  const start = import.meta.env.MODE === 'measure' ? p.count : 0
  downpour(p, c, homes, roofs, budget.rain - used)
  if (import.meta.env.MODE === 'measure') meter.rain = p.count - start
}
