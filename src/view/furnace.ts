import { blowing, heatingTime, intakeTime, vent, warm } from '../game/heat'
import { distance, type Game, type Pos, type Prop } from '../game/model'
import { obscures } from './church'
import { type Paint, beam, dark, iron, oak, rock, tau, wood } from './paint'
import { mat, noise } from './palette'

const sides = [-1, 1]

// 危険帯からカメラに向かう線が通ったときだけ、手前の坑夫宅か炉屋の屋根を退ける。
export function exposeVent(p: Paint, player: Pos, visible: Prop[], cut: Set<string>) {
  const machine = visible.find((b) => b.name === 'ふいご')
  if (!machine || distance(machine, player) > 11) return
  for (const b of visible) {
    if (
      (b.house !== 'C-h2' && b.house !== 'C-h0') ||
      cut.has(b.house) ||
      (b.kind !== 'wall' && b.kind !== 'stone')
    )
      continue
    for (let i = 0; i <= 4; i++) {
      const target = { x: machine.x, y: machine.y + (vent.length * i) / 4, floor: machine.floor }
      if (obscures(p, target, b, 6.5)) {
        cut.add(b.house)
        break
      }
    }
  }
}

function screen(p: Paint, b: Prop, player: Pos, focus?: Prop) {
  // 坑口の遮蔽板は斜めから見ると、立つ人を隠さず選んだ一段目だけを覆う。
  if (
    obscures(p, player, b, 3.85, 0.31) ||
    (focus?.id === 'C-cellar-4' && b.id === 'C-screen-portal' && obscures(p, focus, b, 3.28, 0.69))
  ) {
    p.box(b.x, b.y, 0, b.w, b.h, 0.46, wood, mat.wood)
    p.box(b.x, b.y, 0.46, b.w + 0.09, b.h + 0.09, 0.109, oak)
    return
  }
  const { x, y, w, h } = b
  const across = w > h
  // 通れる隙間と板の両端を合わせ、側面からも厚みと留め具が見えるようにする。
  for (let i = 0; i < 7; i++)
    p.box(x, y, 0.07 + i * 0.3, w, h, 0.282, i % 2 ? 0x835237 : 0x95633b, mat.wood)
  for (const side of sides) {
    const u = x + (across ? side * (w / 2 - 0.14) : 0)
    const v = y + (across ? 0 : side * (h / 2 - 0.14))
    p.box(u, v, 0, across ? 0.15 : w + 0.09, across ? h + 0.09 : 0.15, 2.27, beam)
    for (const z of [0.39, 1.82])
      p.box(u, v, z, across ? 0.18 : w + 0.13, across ? h + 0.13 : 0.18, 0.11, iron)
  }
  p.box(x, y, 2.17, w + 0.057, h + 0.057, 0.105, oak)
}

function sluice(p: Paint, b: Prop, time: number) {
  const x = b.x,
    y = b.y + 3.22
  const t = Math.min(1, Math.max(0, intakeTime(b, time) / heatingTime))
  const water = b.open ? 1 : 1 - t
  p.ground(x, y - 0.55, 0.016, 1.78, 3.16, 0x615448, mat.stone)
  if (water > 0) p.ground(x, y - 0.55, 0.023, 0.27 + 1.37 * water, 3.16, 0x81b5b3, mat.water)
  for (const s of sides) p.box(x + s * 0.87, y - 0.55, 0, 0.19, 3.16, 0.24, rock, mat.stone)
  p.box(x, y + 0.54, 1.29, 0.24, 1.56, 0.24, oak)
  const phase = blowing(b, time) ? (Math.floor(p.seconds * 12) * tau) / 96 : 0
  for (let i = 0; i < 12; i++) {
    const a = phase + (tau * i) / 12
    const dx = 1.12 * Math.sin(a),
      dz = 1.12 * Math.cos(a)
    p.box(x + dx, y, 1.34 + dz, 0.22, 0.66, 0.17, wood)
    for (const s of sides) {
      const edge = y + s * 0.36
      p.rod(
        x + dx,
        edge,
        1.43 + dz,
        1.12 * Math.sin(a + tau / 12) - dx,
        0,
        1.12 * Math.cos(a + tau / 12) - dz,
        0.138,
        oak,
      )
      if (i % 2 === 0) p.rod(x, edge, 1.43, dx, 0, dz, 0.117, beam)
    }
  }
  p.box(x, y, 1.26, 0.34, 1, 0.32, iron)
}

function forge(p: Paint, b: Prop, hot: boolean) {
  const { x, y } = b
  p.ground(x - 1, y + 1.5, 0.018, 4.68, 7.8, 0x736459, mat.stone)
  // 排気口の煤と焼けた床を残し、停止中にも帯がどちらへ伸びるかを示す。
  p.ground(
    x,
    y + vent.offset + vent.length / 2,
    0.033,
    vent.half * 2,
    vent.length,
    0x392d2b,
    mat.stone,
  )
  for (let i = 0; i < 10; i++)
    p.ground(
      x,
      y + vent.offset + (vent.length * (i + 0.5)) / 10,
      0.036,
      vent.half * 1.92,
      0.089,
      hot ? 0x98533c : 0x71695a,
    )
  for (let i = 0; i < 9; i++) {
    const t = y + 4.18 - i * 0.425
    p.box(x - 2.43, t, 0.022, 1.12, 0.41, 0.079, 0xb9a07d, mat.stone)
    p.ground(x - 2.43, t + 0.16, 0.104, 1.09, 0.064, 0x755746)
  }
  p.box(x, y - 1.57, 0.037, 1.84, 1.43, 0.63, 0x604438, mat.stone)
  p.box(x, y - 1.57, 0.65, 1.68, 1.28, 0.084, 0x382922)
  for (let i = 0; i < 12; i++) {
    const u = x + ((i % 4) - 1.5) * 0.385
    const v = y - 1.57 + (Math.floor(i / 4) - 1) * 0.35
    p.box(
      u,
      v,
      0.69,
      0.36,
      0.34,
      0.098 + noise(i, 11) * 0.22,
      hot ? (i % 3 ? 0xe65715 : 0xffb52c) : iron,
    )
  }
  if (hot) p.lamp(x, y - 1.5, 1.16, 0.82)
  for (const side of sides)
    p.box(x + side * 0.86, y - 1.57, 0.67, 0.21, 1.44, 0.33, rock, mat.stone)
}

// 鉱脈に沿う道板と、梁の吊り灯。坑道の二つの袖壁は荷が通る向きに合わせて回り込む。
function gallery(p: Paint, west: Prop) {
  const x = west.x + 7,
    y = west.y - 3
  for (const s of sides) {
    const sign = -s
    for (let i = 0; i < 24; i++) {
      const u = x + s * i * 0.475,
        v = y + sign * Math.min(i / 6, 1, (24 - i) / 6) * 1.58
      const slope = i < 6 ? -0.52 : i > 18 ? 0.52 : 0
      p.ground(u, v, 0.035, 0.36, 1.35, i % 3 === 0 ? 0x72503d : 0x876244, mat.wood, slope)
      for (const d of sides) p.ground(u, v + d * 0.44, 0.044, 0.62, 0.071, 0x817968, 0, slope)
      if (i % 3 === 0)
        p.box(
          u + noise(i, s) * 0.61,
          v + sign * (0.85 + noise(i, 8)),
          0.01,
          0.23,
          0.28,
          0.17,
          i % 2 ? 0x36796e : 0x9b673f,
        )
    }
    const u = x + s * 4,
      v = y + s * 3
    for (let i = 0; i < 13; i++) {
      const along = v + i * 0.4 - 2.36
      const z = 0.59 + noise(i, s) * 0.57
      p.box(u - 0.3 * s, along, z, 0.297, 0.46, 0.33, i % 3 === 0 ? 0xc57a45 : 0x42a28b)
      p.box(u - 0.31 * s, along, z - 0.16, 0.23, 0.14, 0.32, rock)
    }
    const torchX = u - s * 0.56,
      torchY = y + 0.48 * s
    p.box(torchX, torchY, 1.74, 0.31, 0.31, 0.48, iron)
    p.box(torchX, torchY, 1.82, 0.338, 0.338, 0.26, 0xffce75)
    p.rod(torchX, torchY, 2.19, s * 0.54, 0, 0.23, 0.092, oak)
    p.lamp(torchX, torchY, 1.89, 1.22)
  }
}

function trail(p: Paint, mine: Pos, stone: Pos, hot: boolean, towardPit: boolean) {
  const { x, y } = mine
  p.ground(x, y, 0.015, 2.1, 1.78, 0x966347, mat.stone)
  p.ground(stone.x, stone.y, 0.043, 1.44, 1.32, hot ? 0xbc7846 : 0x81766d, mat.stone)
  for (let i = 0; i < 22; i++) {
    const t = i / 21
    const u = x + (stone.x - x) * t + Math.sin(t * 12) * 0.128
    const v = y + (stone.y - y) * t
    p.ground(u, v, 0.052, 0.41, 0.31, 0x67513e, 0, 0.82)
    const side = i % 2 ? 1 : -1
    p.ground(u + side * 0.23, v - side * 0.21, 0.056, 0.21, 0.11, 0xc0a480, 0, 0.82)
    if (i % 3 === 1) {
      const dir = towardPit ? -1 : 1
      p.ground(
        u + 0.21 * side,
        v - 0.21 * side,
        0.067,
        0.24,
        0.047,
        0x4b3d30,
        0,
        0.82 + side * dir * 0.89,
      )
    }
  }
}

export function foundry(p: Paint, g: Game, visible: Prop[], focus?: Prop) {
  if (g.generatorVersion < 4) return
  const west = visible.find((b) => b.id === 'C-screen-west')
  const mine = visible.find((b) => b.id === 'C-screen-rock')
  if (!west && !mine) return
  for (const b of visible) if (b.hp && b.name === '坑道の遮蔽板') screen(p, b, g.player, focus)
  if (west) {
    // 這う死者が潜った折れた梁。地下の横穴には一枚ずつ厚板が残る。
    gallery(p, west)
    const { x, y } = west
    p.rod(x - 1.43, y + 1.81, 0.18, 2.67, -0.86, 0.51, 0.29, beam)
    p.rod(x + 1.22, y + 0.94, 0.68, 0.58, -0.62, 0.17, 0.144, oak)
    for (let i = 0; i < 12; i++)
      p.box(
        x + noise(i, 44) * 2.67 - 1.3,
        y + noise(i, 61) * 1.81 + 0.29,
        0.016,
        0.21,
        0.24,
        0.14,
        i % 3 ? rock : dark,
      )
    p.lamp(x - 1, y + 0.7, 1.77, 0.69)
    return
  }
  const stone = visible.find((b) => b.id === 'C-screen-stone')
  const b = visible.find((o) => o.name === 'ふいご')
  const intake = visible.find((o) => o.name === '取水板')
  if (!mine || !stone || !b || !intake) return
  const hot = warm(intake, g.time)
  const pathY = intake.y + 0.85
  for (let i = 0; i < 39; i++) {
    const x = intake.x - 1.7 + i * 0.605
    p.ground(
      x,
      pathY + (noise(i, 21) - 0.5) * 0.31,
      0.007,
      0.601,
      1.83 + noise(i, 17) * 0.49,
      0x918269,
      mat.stone,
    )
    if (i % 3 === 0) {
      p.box(x, pathY - 1.51, 0, 0.33, 0.24, 0.16, 0x786054)
      p.box(x + 0.29, pathY - 1.38, 0, 0.22, 0.17, 0.12, 0x3d7368)
    }
  }
  sluice(p, intake, g.time)
  forge(p, b, hot)
  const snake = g.actors.find((a) => a.name === 'バジリスク')
  const pit = snake?.home ?? { ...mine, y: mine.y - 1.78 }
  const bed = snake?.work ?? { ...stone, y: stone.y - 1.1 }
  // 死後は石床が冷えても痕跡は動かない。寝床へ移動中なら行き先、それ以外は倒れた位置を手掛かりにする。
  const target = snake?.target
  const last =
    target && (distance(target, pit) < 0.01 || distance(target, bed) < 0.01) ? target : snake
  const towardPit =
    snake?.hp === 0 && last
      ? distance(last, pit) <= distance(last, bed)
      : !hot || (g.time % 86400 >= 21600 && g.time % 86400 < 68400)
  trail(p, pit, bed, hot, towardPit)
}
