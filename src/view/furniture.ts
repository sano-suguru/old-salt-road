import { woodpile } from './woodpile'
import { foldedStack, countertop, littleKey } from './dressings'
import { bedstead } from './bedding'
import { tap } from './tavern'
import { imprint } from './sections'
import { chest, cupboardBody, spare } from './woodwork'
import type { House, Prop, Stack } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, iron, oak, wood, beam, cream, dark } from './paint'

const bronze = 0xd09a4f,
  linen = 0xe5d3a7,
  teal = 0x457774,
  steel = 0xafc6c2,
  sides = [-1, 1]

// 壁際の収納から部屋の中央へ向けた、磨かれた床板と家ごとの足跡。
function wear(p: Paint, b: Prop, home: House) {
  const { x, y } = b
  const front = Math.sign(home.y - y)
  for (let i = 0; i < 6; i++) {
    const u = x + (noise(x, i) - 0.5) * 1.2
    p.ground(
      u,
      y + front * (0.68 + noise(i, y) * 0.61),
      0.091,
      0.22 + noise(i, x) * 0.65,
      0.105,
      home.name === '粉屋'
        ? linen
        : home.name === '炉屋' || home.name === '坑夫宅'
          ? dark
          : 0xd1a061,
    )
  }
  if (home.history === 'raid') {
    // 落ちた引き出しと割れた白釉の皿。足を取らない小物だけを通路に寄せる。
    const v = y + front * 0.7
    p.box(x, v, 0.09, 0.77, 0.42, 0.17, beam, mat.wood, 0.31)
    p.ground(x, v, 0.27, 0.65, 0.31, dark, 0, 0.31)
    for (let i = 0; i < 5; i++)
      p.ground(
        x + noise(x, i) - 0.55,
        v + front * (0.39 + noise(i, y) * 0.31),
        0.102,
        0.135,
        0.11,
        linen,
        0,
        i,
      )
  } else if (home.history === 'moved') {
    // 重い木箱を引いた底板の傷。棚から中央の車輪跡まで。戸口へ続く轍は建物ごとに一度描く。
    const u = x,
      v = y + front * 0.59
    const dx = home.x - u,
      dy = home.y - v
    const len = Math.hypot(dx, dy)
    if (len < 0.01) return
    const angle = Math.atan2(dy, dx)
    const ax = dx / len,
      ay = dy / len
    for (const s of sides) {
      const offset = s * 0.26
      const run = len * (0.6 + noise(x, y + s) * 0.27)
      const cx = u + (ax * run) / 2 - ay * offset,
        cy = v + (ay * run) / 2 + ax * offset
      p.ground(cx, cy, 0.095, run, 0.112, 0x825331, 0, angle)
      p.ground(cx - ay * 0.065, cy + ax * 0.065, 0.096, run, 0.047, 0xedc892, 0, angle)
    }
  }
}

function crock(p: Paint, x: number, y: number, z: number, color: number) {
  p.box(x, y, z, 0.29, 0.28, 0.26, color)
  p.box(x, y, z + 0.256, 0.19, 0.19, 0.082, bronze)
  p.ground(x, y, z + 0.35, 0.125, 0.125, dark)
}

function dish(p: Paint, x: number, y: number, z: number, stack: Stack) {
  const { item } = stack
  switch (item) {
    case 'key':
      imprint(p, littleKey, x, y, z)
      break
    case 'knife':
      p.box(x, y, z, 0.18, 0.44, 0.056, steel, 0, 0.34)
      p.box(x + 0.095, y - 0.25, z, 0.132, 0.18, 0.145, beam, 0, 0.34)
      break
    case 'bread':
      p.box(x, y, z, 0.374, 0.42, 0.13, 0xbb612c)
      p.box(x, y, z + 0.13, 0.32, 0.34, 0.068, 0xe9a556)
      for (const s of sides) p.ground(x + 0.071 * s, y, z + 0.21, 0.052, 0.265, cream, 0, 0.21)
      break
    case 'pot':
      p.box(x, y, z, 0.32, 0.32, 0.25, iron)
      p.box(x, y, z + 0.23, 0.39, 0.38, 0.057, steel)
      p.ground(x, y, z + 0.301, 0.31, 0.29, dark)
      break
    case 'meat':
    case 'fish':
      p.box(x, y, z, 0.31, 0.375, 0.142, item === 'meat' ? 0xb36040 : steel)
      p.box(x, y, z + 0.147, 0.072, 0.36, 0.056, cream)
      break
    case 'cloth':
    case 'clean':
    case 'bandage':
      foldedStack(p, x, y, z, stack)
      break
    case 'whetstone':
    case 'iron':
    case 'flint':
      p.box(x, y, z, 0.31, 0.19, 0.1, item === 'iron' ? iron : steel, 0, 0.4)
      p.box(x, y, z + 0.1, 0.17, 0.098, 0.071, item === 'flint' ? bronze : iron, 0, -0.35)
      break
    case 'rope':
    case 'sling':
      for (let i = 0; i < 3; i++) p.ground(x, y, z + 0.059 * i, 0.36, 0.35, linen, mat.hoop)
      break
    case 'helmet':
      p.box(x, y, z, 0.371, 0.38, 0.192, steel)
      p.box(x, y, z + 0.185, 0.256, 0.269, 0.124, steel)
      p.box(x, y, z + 0.045, 0.419, 0.421, 0.071, iron)
      break
    case 'apple':
      p.box(x, y, z, 0.26, 0.26, 0.21, 0xb93822)
      p.box(x, y, z + 0.205, 0.07, 0.069, 0.084, 0x718953)
      break
    default:
      crock(p, x, y, z, item === 'grain' ? bronze : item === 'flask' ? 0x8d4e30 : teal)
  }
}

// 鉄槌は棚板の幅に収まらない。武器架の一本目だけ斜めに掛け、
// それ以外は棚の脚に沿わせる。収納の末尾でも四つの武器掛けを消費しない。
function maces(p: Paint, b: Prop, items: Stack[]) {
  if (!items.some((s) => s.item === 'mace')) return items
  const { x, y, h } = b
  let diagonal = b.name === '武器架'
  let upright = 0
  for (const s of items) {
    if (s.item !== 'mace') continue
    // 棚の両側に六本ずつ。通常の二本目は左端で、斜めの柄と交差しない。
    const u = diagonal ? x + 0.49 : x + ((upright % 6) - 2.5) * 0.231
    const edge = h / 2 + 0.14
    const v = y + (diagonal ? edge + 0.13 : upright < 6 ? edge : -edge)
    const run = diagonal ? 1.09 : 0,
      rise = diagonal ? 1.42 : 1.29,
      z = 0.09 + rise
    p.rod(u - run, v, 0.09, run, 0, rise, 0.118, 0x49251b)
    p.rod(u - run * 0.25, v, 0.09 + rise * 0.75, run * 0.22, 0, rise * 0.22, 0.135, bronze)
    p.box(u - run, v, 0.09, 0.15, 0.15, 0.104, bronze)
    p.box(u, v, z - 0.157, 0.199, 0.235, 0.31, iron)
    p.box(u, v, z - 0.096, 0.218, 0.267, 0.2, 0x809096)
    p.box(u, v, z - 0.156, 0.092, 0.278, 0.33, steel)
    if (!diagonal) upright++
    diagonal = false
  }
  return items.filter((s) => s.item !== 'mace')
}

function rack(p: Paint, b: Prop, items: Stack[]) {
  const { x, y, w } = b
  for (const s of sides) {
    p.box(x + s * w * 0.44, y, 0.08, 0.119, 0.215, 1.69, beam)
    p.box(x + s * w * 0.44, y, 0.08, 0.22, 0.67, 0.14, wood)
    p.box(x + s * w * 0.44, y, 1.58, 0.15, 0.25, 0.089, bronze)
  }
  p.box(x, y, 0.22, w, 0.56, 0.127, wood, mat.wood)
  p.box(x, y, 1.21, w, 0.22, 0.126, oak)
  for (let i = 0; i < 4; i++) {
    const u = x + (i - 1.5) * 0.32
    p.box(u, y, 1.318, 0.093, 0.56, 0.085, iron)
    const stack = items[i]
    if (!stack) continue
    const id = stack.item
    const v = y + (i % 2 ? 0.23 : -0.23)
    if (['sword', 'greatsword'].includes(id)) {
      const height = id === 'greatsword' ? 1.31 : 1.06
      p.box(u, v, 0.361, 0.138, 0.091, height, steel)
      p.box(u, v, height + 0.36, 0.43, 0.121, 0.09, bronze)
      p.box(u, v, height + 0.44, 0.092, 0.098, 0.246, wood)
      p.box(u, v, height + 0.69, 0.114, 0.119, 0.092, bronze)
    } else if (['bow', 'longbow', 'crossbow'].includes(id)) {
      const rise = id === 'longbow' ? 1.74 : 1.32
      p.rod(u, v, 0.36, 0, 0, rise, 0.054, linen)
      p.rod(u, v, 0.36, 0.235, 0, rise / 2, 0.086, oak)
      p.rod(u + 0.235, v, 0.36 + rise / 2, -0.235, 0, rise / 2, 0.086, oak)
    } else if (['shield', 'buckler', 'mail', 'leather'].includes(id)) {
      const plate = id === 'shield' || id === 'buckler'
      p.box(u, v, 0.58, 0.55, 0.15, 0.76, plate ? bronze : iron)
      p.box(u, v, 0.63, 0.46, 0.166, 0.65, plate ? 0x903725 : id === 'mail' ? steel : wood)
      if (plate) p.box(u, v, 0.91, 0.17, 0.21, 0.16, bronze)
    } else if (['arrow', 'bolt'].includes(id)) {
      for (let j = 0; j < 3; j++)
        p.rod(u, v, 0.38, (j - 1) * 0.148, 0, 0.97 - j * 0.095, 0.058, cream)
      p.box(u, v, 0.35, 0.195, 0.208, 0.58, wood)
    } else if (['poleaxe', 'bill', 'spear', 'club', 'staff', 'javelin'].includes(id)) {
      p.box(u, v, 0.35, 0.092, 0.126, 1.45, oak)
      p.box(u, v, 1.74, 0.153, 0.146, 0.25, id === 'club' ? wood : steel)
      if (id === 'bill' || id === 'poleaxe') p.box(u + 0.148, v, 1.71, 0.21, 0.111, 0.19, iron)
    } else dish(p, u, v, 0.36, stack)
  }
}

// 漁師と渡守の仕事台。片側だけ網を干し、浮きと錘を寄せて竿の下の手元まで見せる。
function tackle(p: Paint, b: Prop, front: number, items: Stack[], torn: boolean) {
  const { x, y, w, h } = b
  const back = y - front * 0.28
  for (const side of sides) {
    const u = x + side * 0.654
    p.box(u, y, 0.08, 0.124, 0.65, 0.184, oak)
    p.box(u, back, 0.247, 0.108, 0.106, 1.638, beam)
    p.box(u, y + front * 0.25, 0.22, 0.102, 0.105, 0.59, wood)
    p.box(u, back, 1.656, 0.147, 0.159, 0.094, teal)
  }
  p.box(x, y, 0.32, w, h, 0.094, wood, mat.wood)
  p.box(x, y, 0.782, w, h, 0.127, oak, mat.wood)
  p.box(x, y + front * 0.346, 0.736, 1.43, 0.066, 0.088, teal)
  p.box(x, back, 1.719, 1.63, 0.094, 0.095, wood)
  for (let i = 0; i < 4; i++) {
    const u = x - 0.493 + i * 0.115
    if (torn && i === 1) continue
    const z = 1.735 - 0.043 * i
    for (const side of sides)
      p.rod(u + side * 0.123, back, z, -side * 0.246, 0, -0.606, 0.048, linen)
    p.box(u, back, z - 0.076, 0.103, 0.121, 0.135, i % 2 ? 0xe27035 : cream)
    p.box(u, back, z - 0.669, 0.086, 0.085, 0.112, iron)
  }
  // 磨り減った板と丸い跡は道具を持ち出しても残る。
  p.ground(x, y + front * 0.045, 0.914, 1.19, 0.46, beam, mat.wood)
  p.ground(x + 0.229, y + front * 0.045, 0.918, 0.432, 0.421, wood, mat.hoop)
  const coil = items.find((s) => s.item === 'rope')
  if (coil) {
    const u = x + (items.some((s) => s.item === 'knife') ? -0.348 : 0.229)
    for (let i = 0; i < 4; i++)
      p.ground(
        u,
        y + front * 0.045,
        0.936 + i * 0.057,
        0.556,
        0.524,
        i % 2 ? cream : bronze,
        mat.hoop,
      )
    p.rod(u - 0.196, y + front * 0.164, 1.107, -0.126, front * 0.122, -0.156, 0.068, cream)
    p.rod(u - 0.322, y + front * 0.286, 0.951, -0.051, front * 0.143, -0.32, 0.064, cream)
  }
  const blade = items.find((s) => s.item === 'knife')
  if (blade) {
    const v = y + front * 0.06
    p.box(x + 0.169, v, 0.921, 0.489, 0.162, 0.118, steel, 0, 0.247)
    p.box(x + 0.176, v, 1.039, 0.391, 0.069, 0.039, 0xe1eaed, 0, 0.247)
    p.box(x + 0.51, v + 0.087, 0.928, 0.228, 0.122, 0.101, 0xad452c, 0, 0.247)
    p.box(x + 0.388, v + 0.055, 0.928, 0.079, 0.221, 0.132, bronze, 0, 0.247)
  }
  const stowed = items.filter((s) => s !== coil && s !== blade)
  for (const [i, s] of stowed.slice(0, 3).entries()) dish(p, x + (i - 1) * 0.397, y, 0.417, s)
}

function tinder(p: Paint, b: Prop, items: Stack[], broken: boolean) {
  // 完全な天板なら火花や火口のたまる一角に火打ちを置く。天板が割れたら下段へ。
  if (broken) return items
  const { x, y } = b
  p.box(x - 0.18, y, 1.689, 0.92, 0.494, 0.057, beam, mat.wood)
  p.ground(x - 0.18, y, 1.751, 0.802, 0.368, dark)
  p.box(x + 0.482, y, 1.689, 0.216, 0.39, 0.126, 0x985631)
  p.box(x + 0.482, y, 1.781, 0.134, 0.257, 0.08, bronze)
  const stone = items.find((s) => s.item === 'flint')
  if (!stone) return items
  p.box(x - 0.369, y + 0.02, 1.758, 0.294, 0.197, 0.105, steel, 0, 0.19)
  p.box(x - 0.401, y + 0.039, 1.859, 0.211, 0.118, 0.051, cream, 0, 0.19)
  p.ground(x - 0.023, y, 1.779, 0.263, 0.27, bronze, mat.hoop)
  return items.filter((s) => s !== stone)
}

function cupboard(p: Paint, b: Prop, home?: House) {
  const { x, y, w, h } = b
  const front = home ? Math.sign(home.y - y) : 1
  const tools = b.name === '道具棚'
  const gone = home?.history === 'moved'
  const broken = home?.history === 'raid'
  if (home && home.name !== '教会' && home.name !== '施療棟' && Math.abs(y - home.y) > 1.9)
    wear(p, b, home)
  let items = maces(p, b, countertop(p, b))
  if (tools && (home?.name === '漁師宅' || home?.name === '渡守小屋')) {
    tackle(p, b, front, items, broken)
    return
  }
  if (tools && (home?.name === '小屋' || home?.name === '塔')) items = tinder(p, b, items, broken)
  if (b.name === '武器架' && home?.name !== '教会') {
    rack(p, b, items)
    if (home?.name === '漁師宅' || home?.name === '渡守小屋') {
      // 網を竿に干し、浮きと錘を端に寄せる。
      const v = y + front * 0.34
      p.box(x, v, 1.66, 1.54, 0.11, 0.127, wood)
      for (let i = 0; i < 6; i++) {
        for (const side of sides)
          p.rod(
            x + (i - 2.5) * 0.152 + side * 0.237,
            v,
            1.612,
            -side * 0.474,
            0,
            -1.115,
            0.048,
            linen,
          )
        p.box(x + (i - 2.5) * 0.234, v, 1.51, 0.142, 0.161, 0.198, i % 2 === 1 ? teal : bronze)
      }
      for (const side of sides) p.box(x + side * 0.55, v, 0.387, 0.16, 0.187, 0.194, iron)
    }
    if (home?.name === '詰所' || home?.name === '門楼' || home?.name === '兵舎') {
      // 赤い敷物の中央は靴で褪せ、縁はまだ帯状に残る。
      p.ground(x, y + front * 1.18, 0.084, 2.27, 1.36, 0x7a3729)
      p.ground(x, y + front * 1.18, 0.085, 1.78, 1.04, 0x974936)
      for (const side of sides)
        p.ground(x + side * 0.974, y + front * 1.18, 0.093, 0.076, 1.36, bronze)
    }
    return
  }
  imprint(p, cupboardBody(w, h, broken), x, y, 0)
  if (!(home?.name === '教会' || home?.name === '施療棟')) {
    for (let j = 0; j < 3; j++) {
      const u = x + (j - 1) * 0.41
      p.box(u, y + front * 0.392, 1.16, 0.073, 0.23, 0.085, iron)
      if (!gone && !broken && j === 1) {
        p.box(u, y + front * 0.49, 0.56, 0.36, 0.062, 0.61, tools ? 0x844027 : linen)
        p.box(u, y + front * 0.49, 0.65, 0.398, 0.071, 0.061, tools ? bronze : teal)
      }
    }
    if (!broken && !gone && !tools) {
      crock(p, x - 0.42, y, 1.71, teal)
      crock(p, x - 0.11, y, 1.71, 0xab532e)
      for (let i = 0; i < 3; i++) p.box(x + 0.36, y, 1.703 + i * 0.074, 0.419, 0.446, 0.059, linen)
    }
  }
  for (let i = 0; i < Math.min(9, items.length); i++) {
    const stack = items[i]!
    const id = stack.item
    const u = x + w * ((i % 3) - 1) * 0.292
    const z = [5 / 16, 12 / 16, 20 / 16][Math.floor(i / 3)]!
    if (
      tools &&
      ['staff', 'axe', 'hammer', 'sledge', 'mallet', 'javelin', 'crossbow'].includes(id)
    ) {
      const v = y + front * 0.395
      const length = id === 'mallet' ? 0.83 : 1.38
      p.rod(u, v, 0.25, 0.11, 0, length, 0.1, oak)
      if (id !== 'staff')
        p.box(
          u + 0.11,
          v,
          0.21 + length,
          id === 'crossbow' ? 0.82 : id === 'javelin' ? 0.11 : 0.33,
          0.2,
          0.174,
          steel,
        )
    } else dish(p, u, y, z, stack)
  }
}

function logStand(p: Paint, b: Prop) {
  const { x, y, w } = b
  for (const s of sides) p.box(x + s * w * 0.43, y, 0.08, 0.113, 0.57, 0.94, beam)
  p.box(x, y, 0.14, w, 0.66, 0.11, oak, mat.wood)
  let logs = 0,
    torches = 0
  for (const item of b.items) {
    if (item.item === 'wood' || item.item === 'branch') logs += item.count
    else if (item.item === 'plank') {
      for (let i = 0; i < Math.min(2, item.count); i++)
        p.box(x, y, 0.26 + i * 0.17, 1.12, 0.56, 0.16, oak, mat.wood)
    } else if (item.item === 'straw') {
      p.box(x, y + 0.23, 0.25, 0.61, 0.36, 0.89, 0xd1a144)
      p.box(x, y + 0.23, 0.56, 0.63, 0.39, 0.095, beam)
    } else if (item.item === 'torch') {
      if (torches === 3) continue
      const u = x + 0.36 - 0.255 * torches++
      p.rod(u + 0.13, y, 0.23, -0.12, 0, 0.97, 0.09, oak)
      const burnt = item.litUntil !== undefined
      p.box(u, y, 1.13, 0.18, 0.22, burnt ? 0.14 : 0.28, burnt ? iron : 0xd6492e)
      p.box(u, y, 1.27, 0.2, 0.24, 0.06, burnt ? steel : 0xe9b858)
    } else dish(p, x - 0.34, y, 0.25, item)
  }
  for (let j = 0; j < Math.min(3, logs) * 3; j++) {
    const length = 1.04 + noise(j, y) * 0.19
    const v = y + ((j % 3) - 1) * 0.202
    const z = 0.26 + Math.floor(j / 3) * 0.22
    p.box(x, v, z, length, 0.191, 0.211, j % 2 ? wood : dark, mat.wood)
    for (const s of sides)
      p.box(x + s * length * 0.5, v, z, 0.043, 0.172, 0.2, j % 3 ? bronze : linen)
  }
  for (let i = 0; i < 5; i++)
    p.ground(x + noise(x, i) - 0.5, y + noise(i, y) - 0.5, 0.095, 0.19, 0.049, bronze, 0, i)
}

// 火のそばだけ床板を剥がして敷石を入れる。煤は薪を運んだ側へ伸びる。
export function firebed(p: Paint, b: Prop, home: House) {
  const { x, y } = b
  const side = Math.sign(home.x - x)
  const ironwork = ['工房', '作業場', '炉屋', '坑夫宅'].includes(home.name)
  const u = x + side * 0.19
  p.ground(u, y, 0.078, 1.98, 1.51, 0x4a3d32)
  for (const row of sides) {
    for (let i = 0; i < 3; i++) {
      const a = noise(x + i, y + row)
      p.ground(
        u + (i - 1) * 0.65,
        y + row * 0.37,
        0.08,
        0.61,
        0.68,
        ironwork ? (a > 0.44 ? 0x6a675e : 0x504b46) : a > 0.46 ? 0xa5947c : 0x847869,
        mat.stone,
      )
    }
  }
  for (let i = 0; i < 8; i++) {
    const t = noise(y, i),
      c = noise(i, x)
    p.ground(
      x + side * (0.57 + 0.7 * t),
      y + (c - 0.5) * 1.22,
      0.086,
      0.08 + 0.15 * c,
      0.09,
      i % 3 ? 0x544539 : 0xc6b297,
      0,
      t * 2,
    )
  }
}

function workspace(p: Paint, b: Prop, home: House, work: boolean) {
  const { x, y } = b
  const u = x + Math.sign(home.x - x) * 0.22
  if (work || home.name === '倉庫' || home.name === '舟小屋') {
    // 木槌や金床を使う側は土を突き固め、木屑や鉄滓が残る。
    const saw = home.name === '製材所'
    p.ground(u, y, 0.079, 2.32, 1.89, saw ? 0x9c784d : 0x78624c, mat.road)
    for (let i = 0; i < 10; i++) {
      const t = noise(x, i)
      p.ground(
        u + (noise(i, y) - 0.5) * 2.12,
        y + (i % 2 ? 1 : -1) * (0.4 + 0.5 * t),
        0.089,
        0.17,
        0.074,
        saw ? linen : i % 2 ? iron : 0x98836b,
        0,
        t * 4,
      )
    }
    return
  }
  if (home.history === 'moved' || !['農家', '家屋', '店'].includes(home.name)) return
  // 食卓の足元に織り帯。よく踏む中央は褪せ、持ち去られた家には残らない。
  const color = home.name === '店' ? 0x993f2a : noise(x, y) > 0.5 ? 0x3f6663 : 0x865330
  const angle = home.history === 'raid' ? 0.18 : 0
  p.ground(u, y, 0.078, 2.27, 1.57, color, 0, angle)
  const faded = color === 0x3f6663 ? 0x608581 : color === 0x865330 ? 0xa76d42 : 0xac5748
  p.ground(u, y, 0.08, 1.83, 1.27, faded, 0, angle)
  for (const s of sides) {
    const a = u + s * Math.cos(angle) * 0.99,
      v = y + s * Math.sin(angle) * 0.99
    p.ground(a, v, 0.081, 0.071, 1.54, linen, 0, angle)
    for (let i = -3; i <= 3; i++) {
      const e = i * 0.205
      p.ground(
        a + s * 0.18 * Math.cos(angle) - e * Math.sin(angle),
        v + s * 0.18 * Math.sin(angle) + e * Math.cos(angle),
        0.081,
        0.16,
        0.076,
        0xc4a375,
        0,
        angle,
      )
    }
    for (const q of [-0.45, 0, 0.45])
      p.ground(
        u - s * 0.72 * Math.sin(angle) + q * Math.cos(angle),
        y + s * 0.72 * Math.cos(angle) + q * Math.sin(angle),
        0.084,
        0.118,
        0.118,
        linen,
        0,
        angle + 0.785,
      )
  }
}

function bench(p: Paint, b: Prop, home: House) {
  const { x, y, w, h } = b
  const broken = home.history === 'raid'
  const side = Math.sign(home.y - y)
  const work = ['工房', '作業場', '製材所', '炉屋', '坑夫宅'].includes(home.name)
  workspace(p, b, home, work)
  for (const s of sides) {
    p.box(x + s * w * 0.39, y, 0.08, 0.19, h * 0.78, 0.74, beam)
    p.box(x + s * w * 0.39, y, 0.12, 0.25, h * 0.91, 0.105, oak)
  }
  p.box(x, y, 0.32, w * 0.83, 0.107, 0.16, wood)
  p.box(x, y, 0.79, w, h, 0.137, oak, mat.wood)
  p.box(x, y + side * (h / 2 - 0.031), 0.83, w * 0.85, 0.079, 0.088, bronze)
  if (work) {
    p.box(x - 0.258, y, 0.94, 0.365, 0.301, 0.25, iron)
    p.box(x - 0.274, y, 1.17, 0.674, 0.356, 0.106, steel)
    p.rod(x - 0.55, y, 1.225, -0.22, 0, 0.056, 0.094, steel)
    for (let i = 0; i < 4; i++)
      p.ground(
        x + 0.2 + noise(i, y) * 0.39,
        y + noise(x, i) * 0.45 - 0.21,
        0.95,
        0.19,
        0.095,
        iron,
        0,
        i,
      )
  } else if (home.name === '舟小屋' || home.name === '倉庫') {
    for (let j = 0; j < 4; j++)
      p.ground(x - 0.245, y, 0.94 + 0.057 * j, 0.48, 0.47, linen, mat.hoop)
    p.box(x + 0.28, y, 0.927, 0.18, 0.6, 0.129, wood, 0, 0.21)
  } else if (home.tavern) {
    tap(p, x, y, home.history)
  } else if (home.name === '店') {
    // 天秤の皿が板目に溶け込まないよう、深緑の店布を垂らす。
    p.box(x, y, 0.93, 1.28, h + 0.06, 0.053, teal)
    for (const s of sides) {
      p.box(x, y + s * (h / 2 + 0.029), 0.51, 1.28, 0.07, 0.46, teal)
      p.box(x, y + s * (h / 2 + 0.029), 0.57, 1.28, 0.082, 0.071, cream)
    }
    p.box(x, y, 0.93, 0.112, 0.11, 0.875, iron)
    p.rod(x - 0.514, y, 1.846, 1.024, 0, -0.08, 0.111, cream)
    for (const s of sides) {
      p.rod(x + s * 0.42, y, 1.81 - s * 0.03, 0, 0, -0.411, 0.077, linen)
      p.box(x + s * 0.42, y, 1.298 - s * 0.03, 0.385, 0.38, 0.102, bronze)
    }
  } else if (['詰所', '兵舎', '門楼'].includes(home.name)) {
    // 戸口の木札と、出入りの数を刻んだ当番板。
    p.box(x, y, 0.934, 1.18, 0.68, 0.059, dark, mat.wood)
    for (let i = 0; i < (broken ? 2 : 8); i++)
      p.ground(x - 0.46 + 0.12 * i, y, 1.003, 0.052, i % 4 === 3 ? 0.42 : 0.28, cream, 0, 0.18)
    p.box(x + 0.477, y, 0.989, 0.23, 0.27, 0.151, 0x8b392b)
  } else if (home.name === '猟師宅') {
    // 毛皮を干した木枠。短弓を取った後も何の仕事場か判る。
    for (const s of sides) {
      p.box(x + s * 0.621, y, 0.933, 0.11, 0.136, 0.945, beam)
      p.rod(x + s * 0.62, y, 1.71, -0.282 * s, 0, -0.292, 0.069, linen)
    }
    p.box(x, y, 1.83, 1.43, 0.115, 0.109, oak)
    p.box(x, y, 1.17, 0.78, 0.15, 0.612, 0xbf7743)
    p.box(x, y, 1.024, 0.421, 0.16, 0.64, 0xe1b57c)
    p.box(x, y, 1.29, 0.186, 0.18, 0.4, 0x6b4131)
  } else if (!broken) {
    p.ground(x - 0.17, y, 0.936, 0.916, h - 0.044, linen)
    for (const s of sides) p.ground(x - 0.17 + s * 0.372, y, 0.946, 0.063, h - 0.04, teal)
    crock(p, x + 0.423, y - 0.08, 0.933, 0x974026)
    if (home.history === 'intact') {
      p.box(x - 0.196, y, 0.944, 0.419, 0.41, 0.071, cream)
      p.ground(x - 0.196, y, 1.018, 0.344, 0.34, teal, mat.hoop)
    }
  } else {
    p.ground(x, y, 0.94, 0.408, 0.41, dark, mat.hoop)
    for (let j = 0; j < 4; j++)
      p.ground(
        x + 0.33 * (noise(x, j) - 0.5),
        y + noise(j, y) * 0.62 - 0.31,
        0.954,
        0.12,
        0.086,
        linen,
        0,
        j,
      )
  }
  if (b.items.length) {
    p.box(x + 0.23, y + side * 0.173, 0.094, 0.46, 0.42, 0.48, 0x914829)
    p.box(x + 0.23, y + side * 0.173, 0.57, 0.239, 0.319, 0.118, linen)
    p.box(x + 0.23, y + side * 0.173, 0.53, 0.4, 0.39, 0.075, bronze)
  }
}

function coffer(p: Paint, b: Prop, home?: House) {
  const { x, y, w, h } = b
  const linenBox = b.name === '寝箱'
  const body = chest(w, h, linenBox)
  const z = body.bounds.top
  imprint(p, body, x, y, 0.08)
  if (home?.name === '粉屋' && b.id.startsWith(home.id + '-')) {
    for (const s of sides) {
      if (!b.items.some((i) => i.item === (s === 1 ? 'flour' : 'grain'))) continue
      p.box(
        x + s * 0.29,
        y,
        z + 0.093,
        0.478,
        0.647,
        s === 1 ? 0.42 : 0.58,
        s === 1 ? linen : 0xc09a65,
      )
      p.box(x + s * 0.29, y, z + (s === 1 ? 0.52 : 0.68), 0.247, 0.302, 0.136, cream)
    }
  } else if (home?.name === '納屋' && b.items.some((i) => i.item === 'wheel')) {
    imprint(p, spare, x, y, z + 0.08)
  } else if (linenBox && b.items.length) {
    p.box(x, y, z + 0.09, 0.49, h + 0.052, 0.117, linen)
    p.box(x, y, z + 0.157, 0.46, h + 0.058, 0.043, teal)
  }
}

export function furniture(p: Paint, b: Prop, home?: House) {
  switch (b.kind) {
    case 'shelf':
      cupboard(p, b, home)
      break
    case 'bed':
      bedstead(p, b, home)
      break
    case 'crate':
      if (b.id.endsWith('-fuel')) woodpile(p, b)
      else if (b.name === '薪置き') logStand(p, b)
      else if (
        home?.history &&
        b.id.startsWith(home.id + '-') &&
        (b.name === '旅袋' || (b.name === '木箱' && b.w === 1.5 && b.h === 0.86))
      )
        bench(p, b, home)
      else coffer(p, b, home)
      break
  }
}
