import { obscures } from './church'
import { skid, ties } from './surfaces'
import type { Prop, Pos } from '../game/model'
import { type Paint, beam, oak, wood, cream, iron, dark, rock, tau, tone } from './paint'
import { mat, noise } from './palette'

// 01A。踏み面は19Aの照準と共用。地面には擦れた跡、階段の縁には荷の扱い方を残す。
const soot = 0x27252b,
  rust = 0xa35330,
  moss = 0x596339,
  pine = 0xbd8d55,
  blue = 0x2b5958,
  green = 0x447a70,
  ochre = 0xe6a64e,
  slate = 0x65635c
const sides = [-1, 1]

function scatter(p: Paint, x: number, y: number, c: number, w: number, h: number) {
  for (let i = 0; i < 30; i++) {
    const t = noise(i, y)
    const u = x + (noise(i, x) - 0.5) * w * (1 + t)
    const v = y + (t - 0.5) * h
    const d = 0.11 + noise(x + y, i) * 0.28
    p.ground(u, v, 0.034 + i * 0.0001, d * 1.2, d, tone(c, 0.86 + noise(97, i) * 0.46), mat.leaf)
  }
}

// 高い側だけを視線で切り、足元の印や段板は残す。切り替えを背景の更新にも使う。
export function cutEntrance(
  p: Paint,
  b: Prop,
  player: Pos,
  threats: readonly Pos[],
  cut: Set<string>,
  vehicle?: Pos,
) {
  const side = (s: number, w: number, h: number, high: number, dy = 0) => {
    const edge = { ...b, x: b.x + 0.72 * s, y: b.y + dy, w, h }
    const inFront = (q: Pos) => obscures(p, q, edge, (high - 0.68) * 1.43, 0.21)
    if (inFront(player) || threats.some(inFront)) cut.add(b.id + '/' + s)
  }
  switch (b.id) {
    case 'A-cellar-4':
      side(1, 0.64, 1.66, 1.37)
      break
    case 'B-cellar-4':
      side(-1, 0.33, 1.5, 1.93)
      side(1, 0.24, 1.04, 1.85)
      break
    case 'C-cellar-4':
      side(0, 1.89, 0.31, 2.2, -0.462)
      break
    case 'C-cellar-6':
      side(1, 0.49, 1.25, 1.99)
      break
    case 'E-cellar-4':
      side(1, 0.25, 0.98, 1.75)
      break
    case 'E-cellar-6': {
      // 桟橋の樽の看板は東へ張り出す。取っ手より前にある荷台の縁にも重ねない。
      const board = { ...b, x: b.x + 1.33, y: b.y - 0.44, w: 1.83, h: 0.27 }
      const behind = (q: Pos) => obscures(p, q, board, 3.15, 0.31)
      if (
        behind(player) ||
        threats.some(behind) ||
        (vehicle && obscures(p, vehicle, board, 3.69, 0.77))
      )
        cut.add(b.id + '/1')
      break
    }
    case 'F-cellar-4':
      side(1, 0.29, 1.36, 1.61)
      break
    case 'F-cellar-6':
      side(-1, 0.27, 0.25, 2.06, -0.416)
      break
  }
}
function coal(p: Paint, x: number, y: number, ramp: boolean, low: boolean) {
  scatter(p, x, y + 0.73, soot, 2.1, 3)
  if (ramp) {
    // 左右に擦れて白くなった二本の曳き板。
    p.ground(x, y + 1.8, 0.024, 2.1, 2.72, 0x514536, mat.leaf)
    for (const side of sides) {
      const u = x + side * skid.offset
      p.quad(
        u - skid.half,
        y + skid.start,
        skid.top,
        skid.half * 2,
        0,
        0,
        0,
        skid.run,
        -skid.fall,
        beam,
        mat.wood,
        0.045,
        0.4,
      )
      p.quad(
        u - 0.09,
        y + skid.start,
        skid.top + 0.001,
        0.18,
        0,
        0,
        0,
        skid.run,
        -skid.fall,
        pine,
        mat.wood,
        0.045,
        0.4,
      )
      p.ground(u, y + 3.79, 0.032, 0.13, 1.1, 0x352e2b, mat.leaf)
    }
    ties(x, y, (u, v, z, w, h, rise) => p.box(u, v, z, w, h, rise, beam, mat.wood))
    for (const side of sides) {
      p.box(x + side * 0.71, y + 0.43, 0.24, 0.165, 0.19, 0.98, wood, mat.wood)
      p.box(x + side * 0.71, y + 0.43, 1.1, 0.202, 0.218, 0.08, iron)
      p.rod(x + side * 0.71, y + 0.43, 1.015, 0, 1.52, -0.758, 0.057, cream)
    }
  } else {
    // 作業階段の手すりに、木炭の入った小桶と担ぎ棒。
    const u = x + 0.85
    if (low) return
    p.box(u, y, 0.6, 0.135, 1.77, 0.11, pine)
    for (const s of sides) p.rod(u, y + s * 0.22, 0.87, 0, -s * 0.22, 0.46, 0.066, cream)
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      const dx = Math.cos(a),
        dy = Math.sin(a)
      p.box(
        u + 0.295 * dx,
        y + 0.295 * dy,
        0.48,
        0.115,
        0.252,
        0.5,
        i % 2 ? oak : wood,
        mat.wood,
        a,
      )
      for (const z of [0.55, 0.85])
        p.box(u + 0.34 * dx, y + 0.34 * dy, z, 0.04, 0.306, 0.075, iron, 0, a)
      p.box(
        u + 0.16 * dx,
        y + 0.16 * dy,
        0.8,
        0.174,
        0.197,
        0.23 + noise(x, i) * 0.15,
        i % 3 ? soot : slate,
        0,
        a,
      )
    }
    p.box(u, y, 0.86, 0.32, 0.24, 0.39, iron, 0, 0.3)
    p.box(u, y, 1.27, 0.15, 1.66, 0.103, pine, mat.wood)
    for (const side of sides) p.rod(u, y + side * 0.68, 1.29, 0, -side * 0.37, -0.72, 0.07, dark)
  }
}

// 格子の脇に吊られた鍵の輪。水の引いた側には干割れた石の溝と錆びた鉄桟。
function guardhouse(p: Paint, x: number, y: number, drain: boolean, left: boolean, right: boolean) {
  if (drain) {
    p.ground(x, y + 1.69, 0.021, 1.14, 2.45, 0x443a32, mat.stone)
    p.ground(x, y + 2.98, 0.024, 0.92, 1.72, 0x665339, mat.leaf)
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const v = y + 0.95 + i * 0.61
        const u = x + s * 0.56
        p.box(u, v, 0.018, 0.226, 0.58, 0.132 - i * 0.023, i % 2 ? slate : rock, mat.stone)
        p.ground(u - s * 0.16, v, 0.033, 0.176, 0.535, moss, mat.leaf)
      }
    for (let i = -2; i <= 2; i++) p.box(x + i * 0.178, y + 1.18, 0.051, 0.089, 1.05, 0.085, iron)
    for (const s of sides) p.box(x, y + 1.23 + s * 0.31, 0.135, 0.99, 0.102, 0.068, rust)
    for (let i = 0; i < 5; i++)
      p.rod(
        x + 0.13 * Math.cos(i * 2),
        y + 1.91 + i * 0.3,
        0.046,
        0.13 * (Math.cos(i * 2 + 2) - Math.cos(i * 2)),
        0.3,
        0,
        0.051,
        soot,
      )
    // 乾いた水垢の高さが読める石積み。
    for (const s of sides)
      for (let i = 0; i < 3; i++)
        p.box(
          x + s * 0.71,
          y,
          0.06 + i * 0.244,
          0.249,
          1.33,
          0.225,
          [moss, 0x76745e, 0xa3987b][i]!,
          mat.stone,
        )
  } else {
    if (!left) {
      const u = x - 0.71
      for (const s of sides) {
        for (let j = 0; j < 4; j++)
          p.box(
            u,
            y + 0.57 * s,
            0.075 + j * 0.435,
            0.28,
            0.278,
            0.414,
            j % 2 ? slate : 0x817d72,
            mat.stone,
          )
        p.box(u, y + 0.57 * s, 1.777, 0.37, 0.376, 0.153, rock, mat.stone)
      }
      for (let i = -2; i <= 2; i++) p.box(u, y + i * 0.18, 0.571, 0.09, 0.09, 1.116, iron)
      for (const z of [0.81, 1.54]) p.box(u, y, z, 0.124, 1.19, 0.133, iron)
      p.box(u, y, 1.68, 0.183, 1.48, 0.16, 0x753e31)
    }
    if (right) return
    const a = x + 0.71
    p.box(a, y, 0.561, 0.157, 0.157, 1.246, beam)
    p.box(a, y, 1.62, 0.245, 1.036, 0.223, wood)
    for (let i = 0; i < 8; i++) {
      const v = (tau * i) / 8,
        w = (tau * (i + 1)) / 8
      p.rod(
        a,
        y + 0.211 + 0.18 * Math.cos(v),
        1.407 + 0.183 * Math.sin(v),
        0,
        0.18 * (Math.cos(w) - Math.cos(v)),
        0.183 * (Math.sin(w) - Math.sin(v)),
        0.082,
        ochre,
      )
    }
    for (const s of sides) {
      p.rod(a, y + 0.213 + s * 0.058, 1.29, 0, s * 0.136, -0.45, 0.072, cream)
      p.box(a, y + 0.245 + s * 0.181, 0.846, 0.089, 0.176, 0.099, ochre)
    }
  }
}

function shaft(p: Paint, x: number, y: number, wheel: boolean, low: boolean) {
  if (wheel) {
    if (!low) {
      const u = x + 0.73
      // 木枠に付けた小滑車。緑青の輪と縄は左手の巻き上げ場へ続く。
      p.box(u, y, 0.5, 0.172, 0.196, 1.103, wood)
      p.box(u, y, 1.22, 0.57, 0.184, 0.206, beam)
      const r = 0.56
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12,
          b = ((i + 1) * tau) / 12,
          du = r * Math.cos(a),
          dv = r * Math.sin(a)
        const end = r * Math.cos(b) - du,
          rise = r * Math.sin(b) - dv
        p.rod(u + 0.132, y + du, 1.34 + dv, 0, end, rise, 0.172, i % 2 ? green : blue)
        if (i % 2) p.rod(u + 0.13, y, 1.34, 0, du, dv, 0.1, oak)
      }
      p.box(u + 0.16, y, 1.34, 0.243, 0.227, 0.24, ochre)
      p.rod(u + 0.125, y - 0.565, 1.34, 0, 0, -1.23, 0.063, pine)
      p.rod(u + 0.125, y + 0.565, 1.34, 0, 0, -1.23, 0.072, cream)
    }
    for (let i = 0; i < 8; i++)
      p.ground(x - 1.01 - i * 0.29, y + 0.32, 0.063, 0.25, 0.61, i % 2 ? beam : wood, mat.wood)
  } else {
    scatter(p, x, y + 1.11, rust, 2.06, 2.45)
    for (const s of sides) {
      const u = x + s * 0.7
      if (!low) {
        p.box(u, y - 0.462, 0.063, 0.235, 0.216, 1.86, wood, mat.wood)
        p.box(u, y - 0.462, 1.516, 0.276, 0.265, 0.129, iron)
        p.rod(u, y + 0.566, 0.25, 0, -1.06, 1.29, 0.144, pine)
        p.rod(u, y - 0.462, 1.45, -s * 0.445, 0, 0.49, 0.147, oak)
      } else p.box(u, y - 0.462, 0.67, 0.284, 0.26, 0.107, green)
      for (let i = 0; i < 4; i++) {
        const v = y + 0.44 - i * 0.218
        p.box(
          u,
          v,
          0.07,
          0.315,
          0.22,
          0.101 + 0.18 * noise(x, i),
          i % 3 ? slate : green,
          mat.outcrop,
          0.3 * s,
        )
      }
    }
    if (low) return
    p.box(x, y - 0.462, 1.877, 1.902, 0.26, 0.218, beam, mat.wood)
    p.box(x, y - 0.462, 1.978, 0.625, 0.316, 0.215, green)
    p.box(x, y - 0.462, 2.006, 0.129, 0.345, 0.139, cream)
  }
}

function sluice(p: Paint, x: number, y: number, downstream: boolean, low: boolean) {
  if (!downstream) {
    // 跳ね上げた板戸。手前からも裏からも見える二本の鉄帯と菱形の白い印。
    if (low) {
      for (const s of sides) p.box(x + s * 0.71, y, 0.624, 0.227, 1.364, 0.17, green)
      return
    }
    const u = x + 0.75
    for (let j = 0; j < 6; j++)
      p.box(u, y - 0.548 + j * 0.217, 0.077, 0.142, 0.205, 1.535, j % 2 ? blue : green, mat.wood)
    for (const z of [0.377, 1.235]) p.box(u, y, z, 0.17, 1.35, 0.133, iron)
    for (const s of sides) {
      p.rod(u + 0.094 * s, y - 0.61, 0.32, 0, 1.22, 0.92, 0.099, pine)
      for (const q of sides) {
        p.rod(u + 0.111 * s, y, 0.521, 0, q * 0.25, 0.26, 0.067, cream)
        p.rod(u + 0.111 * s, y + q * 0.25, 0.781, 0, -q * 0.25, 0.26, 0.067, cream)
      }
    }
    p.box(x - 0.71, y, 0.624, 0.227, 1.364, 0.17, green)
    for (const s of sides) p.box(u, y + s * 0.484, 0.69, 0.212, 0.135, 0.981, oak)
  } else {
    // 水位棒。泥と古い水垢が下流側の板の間に残る。
    if (!low) {
      p.box(x - 0.719, y - 0.416, 0.18, 0.16, 0.16, 1.753, blue)
      for (let j = 0; j < 6; j++)
        p.box(x - 0.719, y - 0.416, 0.81 + j * 0.187, 0.205, 0.212, 0.093, j === 4 ? rust : cream)
      p.box(x - 0.719, y - 0.416, 1.922, 0.268, 0.247, 0.142, pine)
    }
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const v = y + s * (0.85 + i * 0.301)
        p.box(
          x,
          v,
          0.011,
          1.575 + noise(i, y) * 0.26,
          0.277,
          0.063,
          i % 2 ? slate : 0x807757,
          mat.wood,
        )
        p.ground(x + 0.385 * s, v, 0.081, 0.567, 0.219, moss, mat.leaf)
        p.ground(x - 0.702 * s, v, 0.081, 0.11, 0.102, iron)
      }
      p.rod(x + s * 0.71, y + 0.583, 0.685, 0, 0, -0.291, 0.076, cream)
      p.box(x + s * 0.71, y + 0.583, 0.547, 0.226, 0.179, 0.129, green)
    }
  }
}

export function headworks(p: Paint, b: Prop, hidden?: ReadonlySet<string>) {
  const { id, x, y } = b
  const end = id.endsWith('6')
  const low = (s: number) => !!hidden?.has(id + '/' + s)
  switch (id) {
    case 'A-cellar-4':
    case 'A-cellar-6':
      coal(p, x, y, end, low(1))
      break
    case 'B-cellar-4':
    case 'B-cellar-6':
      guardhouse(p, x, y, end, low(-1), low(1))
      break
    case 'C-cellar-4':
    case 'C-cellar-6':
      shaft(p, x, y, end, low(end ? 1 : 0))
      break
    case 'F-cellar-4':
    case 'F-cellar-6':
      sluice(p, x, y, end, low(end ? -1 : 1))
      break
  }
}
