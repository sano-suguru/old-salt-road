import { curtain } from './curtain'
import { gap, nearby } from '../world/space'
import { oreBank, clinker } from './ore'
import { trail } from './direction'
import { cargo, tag, wheel } from './consignment'
import type { Prop, Land, Pos } from '../game/model'
import { type Paint, beam, dark, wood, oak, iron, cream, rock, tau, tone } from './paint'
import { mat, noise } from './palette'
import { waysideTree } from './woodland'

// 轍の長手をu軸とし、並びが世界の東西に固定されないようにする。
function frame(p: Paint, b: Pos, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  function box(
    u: number,
    v: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
    m = 0,
    rotation = 0,
  ) {
    p.box(b.x + c * u - s * v, b.y + s * u + c * v, z, w, d, h, color, m, angle + rotation)
  }
  function rod(
    u: number,
    v: number,
    z: number,
    du: number,
    dv: number,
    rise: number,
    t: number,
    color: number,
  ) {
    p.rod(
      b.x + c * u - s * v,
      b.y + s * u + c * v,
      z,
      c * du - s * dv,
      s * du + c * dv,
      rise,
      t,
      color,
    )
  }
  function ground(u: number, v: number, w: number, d: number, color: number, rotation = 0) {
    p.ground(b.x + c * u - s * v, b.y + s * u + c * v, 0.012, w, d, color, 0, angle + rotation)
  }
  return { box, rod, ground }
}

export type Frame = ReturnType<typeof frame>
const sides = [-1, 1]

function milestone({ box, rod }: Frame, cut: boolean) {
  box(0, 0, -0.05, 0.86, 0.74, 0.3, 0x80776a, mat.stone)
  box(0, 0, 0.25, 0.58, 0.51, cut ? 0.31 : 1.36, 0xc3bcaa, mat.plaster)
  if (cut) return
  box(0, 0, 1.6, 0.74, 0.62, 0.2, 0xd4cdb2)
  box(0, 0, 1.8, 0.45, 0.46, 0.13, rock)
  for (const s of sides) {
    const z = 1.17 + s * 0.17
    box(s * 0.15, 0, z, 1.46, 0.62, 0.29, wood, mat.wood)
    for (const n of sides) {
      const y = n * 0.325
      rod(-s * 0.31, y, z + 0.16, s * 0.98, 0, 0, 0.08, cream)
      for (const j of sides)
        rod(s * 0.44, y, z + 0.16 + j * 0.12, s * 0.24, 0, -j * 0.12, 0.085, cream)
      box(-s * 0.47, y, z + 0.11, 0.08, 0.05, 0.08, iron)
    }
    for (let n = -1; n <= 1; n++) box(0.12 * n, 0.26 * s, 0.54, 0.056, 0.04, 0.21, 0x635646)
  }
}

// 近道の木札と小さな積み石に同じ顔料。歩く筋を本線と重なる所から辿れるようにする。
const blue = 0x2f6472,
  ochre = 0xf3c267
function branch(post: Frame) {
  post.box(0, 0, 1.91, 0.19, 0.2, 0.56, beam)
  post.box(0.38, 0, 2.04, 1.39, 0.27, 0.34, blue)
  post.box(0.38, 0, 2.38, 1.43, 0.32, 0.065, oak)
  for (const s of sides) {
    post.rod(0, s * 0.15, 2.21, 0.93, 0, 0, 0.086, ochre)
    post.rod(0.63, s * 0.15, 2.21 + s * 0.12, 0.31, 0, -s * 0.12, 0.096, ochre)
    post.rod(0.63, s * 0.15, 2.21 - s * 0.12, 0.31, 0, s * 0.12, 0.096, ochre)
  }
}
function cairn({ box, ground }: Frame, flank: number) {
  const x = 7.5,
    y = 1.44 * flank
  ground(x, y, 1.1, 0.72, 0x765131)
  box(x, y, -0.04, 0.8, 0.52, 0.21, 0x776958, mat.stone, 0.26)
  box(x - 0.05, y, 0.17, 0.54, 0.47, 0.19, rock, mat.stone, -0.1)
  box(x - 0.03, y, 0.36, 0.42, 0.4, 0.18, blue)
  box(x - 0.03, y, 0.54, 0.43, 0.42, 0.1, ochre)
  box(x, y, 0.64, 0.32, 0.33, 0.12, rock, mat.stone, 0.4)
  for (let i = 0; i < 15; i++) {
    const u = 1.62 + i * 0.66,
      v = (i % 2 ? 0.16 : -0.16) + Math.sin(i * 0.57) * 0.21
    const tint = i % 3 === 0 ? 0x835c38 : 0x64412b
    ground(u, v, 0.21, 0.13, tint)
    ground(u - 0.17, v, 0.082, 0.12, tint)
  }
}

function trace(f: Frame, b: Prop) {
  const { ground, box, rod } = f
  // clues の手掛かりが足元にも見える。小径だけは道標の番号とは別に数える。
  const n = b.id.endsWith('-cut-trace') ? 0 : Number(b.id.split('-')[2])
  switch (b.name) {
    case '外れた車輪':
      wheel(f, 0, 0, true)
      if (n === 1 || n === 5) {
        for (let i = 0; i < 20; i++) {
          const x = noise(b.x, i),
            y = noise(i, b.y)
          ground(
            0.4 + x * (n === 5 ? 2 : 0.46),
            y * 0.46 - 0.18,
            0.18,
            0.11,
            i % 2 ? cream : 0xc6b498,
            y * 3,
          )
        }
      } else
        for (let i = 0; i < (n === 8 ? 9 : 4); i++)
          ground(0.52 + i * 0.15, 0.69 - i * 0.19, 0.31, 0.084, oak, i)
      break
    case '猟犬の足跡':
    case '蹄の跡': {
      const dog = b.name === '猟犬の足跡'
      const circle = dog ? n === 2 : n === 3
      const stride = dog ? (n === 6 ? 0.72 : 0.46) : 0.69
      const spread = n === 0 ? 0.11 : 0.39
      for (let i = -4; i <= 4; i++) {
        const a = (i * tau) / 9
        const x = circle ? 1.08 * Math.cos(a) : i * stride,
          y = (circle ? 0.78 * Math.sin(a) : Math.sin(i * 0.68) * spread) + (i % 2 ? 0.15 : -0.15)
        ground(x, y, 0.17, 0.22, 0x503922)
        if (dog) {
          for (let j = -1; j <= 1; j++)
            ground(x + 0.16 - 0.039 * Math.abs(j), y + 0.11 * j, 0.084, 0.084, dark)
        } else {
          for (const j of sides) ground(x - 0.035, y + 0.14 * j, 0.24, 0.091, dark)
          ground(x - 0.071, y, 0.19, 0.16, 0xb39063)
        }
      }
      if ((dog && circle) || (!dog && n === 4)) {
        for (let i = 0; i < (dog ? 9 : 7); i++) {
          const a = (tau * i) / 9
          ground(
            0.285 * Math.cos(a),
            0.26 * Math.sin(a) + (dog ? 0 : 0.72),
            0.235,
            0.12,
            iron,
            a + Math.PI / 2,
          )
        }
      }
      if (!dog && n === 2)
        for (let i = 0; i < 14; i++)
          ground(
            noise(i, b.x) * 1.48 - 0.71,
            noise(b.y, i) * 0.58 - 0.95,
            0.38,
            0.083,
            ochre,
            i * 4,
          )
      break
    }
    case '野ざらしの骨':
      box(0, 0, 0, 0.36, 0.32, 0.27, cream, mat.plaster, 0.28)
      for (const j of sides) {
        box(0.16, j * 0.08, 0.11, 0.071, 0.092, 0.11, iron)
        for (let i = 0; i < (n === 8 ? 1 : 4); i++)
          rod(-0.37 - i * 0.13, 0, 0.21, 0.057, 0.38 * j, -0.16, 0.087, cream)
      }
      rod(-0.21, 0, 0.16, -0.86, -0.02, 0.01, 0.11, 0xd4ba8c)
      if (n === 4) box(-0.87, -0.29, 0.19, 0.42, 0.55, 0.075, iron, 0, 0.6)
      if (n === 7)
        for (let i = 0; i < 8; i++)
          ground(noise(b.y, i) * 0.7, 0.2 + noise(i, b.x) * 0.33, 0.17, 0.11, 0xc27737, i * 4)
      for (let i = 0; i < 8; i++) {
        const x = noise(i, b.x) * 3 - 1.45,
          y = noise(i, b.y) * 1.9 - 0.95
        ground(x, y, 0.51, 0.096, cream, i * 0.73)
      }
      break
    case '舟を引いた跡':
      for (const s of sides) {
        ground(0, s * 0.52, 4.7, 0.16, 0x6d5338, 0.03 * s)
        ground(0.36, s * 0.34, 3.56, 0.09, 0xc49155, 0.04 * s)
      }
      if (n === 2) {
        for (const s of sides) box(0.71 * s, 0, 0, 0.257, 2.04, 0.16, beam, mat.wood, s * 0.11)
      } else if (n === 4) {
        box(0.85, 0.54, 0, 0.45, 1.48, 0.14, wood, mat.wood, -0.3)
        box(0.73, 0.42, 0.14, 0.081, 0.74, 0.032, cream, mat.plaster, -0.26)
      } else {
        box(0.7, 0.26, 0, 0.94, 0.081, 0.09, beam, 0, 1.2)
        box(1, 1, 0, 0.26, 0.89, 0.085, wood, mat.wood, -0.37)
      }
      break
    default: {
      const chips = b.name === '鋸屑'
      const ashes = chips && n === 7
      const rut = !chips && n === 3
      for (let i = 0; i < 48; i++) {
        const r = noise(i, b.x),
          s = noise(b.y, i),
          x = (r - 0.5) * 3.8,
          y = rut ? s * 0.37 - 0.84 : (s - 0.5) * (2 - r * 1.5)
        const color = ashes
          ? i % 2
            ? 0x43352e
            : 0x786657
          : chips
            ? i % 3 === 0
              ? cream
              : 0xe0ae58
            : i % 3 === 0
              ? 0x5ca397
              : 0xaa572e
        ground(x, y, 0.17 + 0.15 * s, 0.071 + 0.08 * r, color, r * 7)
      }
    }
  }
}

// 干し場の炉に接する端は材を払って敷石で受ける。通れない幅は地表に残す。
export function windbreak(p: Paint, g: Land, b: Prop) {
  const end = nearby(g, b, 2).find(
    (h) => h.kind === 'hearth' && h.name === '干し場' && gap(h, b) === 0,
  )
  if (!end) return false
  const vertical = b.h > b.w
  const angle = vertical ? (end.y < b.y ? Math.PI / 2 : -Math.PI / 2) : end.x < b.x ? 0 : Math.PI
  const { box, rod } = frame(p, b, angle)
  const w = Math.max(b.w, b.h),
    d = Math.min(b.w, b.h)
  const cut =
    w / 2 - Math.abs(vertical ? end.y - b.y : end.x - b.x) + (vertical ? end.h : end.w) / 2 + 0.06
  const face = -w / 2 + cut
  box(face - cut / 2, 0, 0.01, cut, d, 0.21, rock, mat.stone)
  box(cut / 2, 0, 0.01, w - cut, d, 0.48, beam, mat.wood)
  box(cut / 2, 0, 0.46, w - cut, d * 0.73, 0.12, 0x604632, mat.wood)
  for (const t of sides) {
    box(face - 0.017, t * 0.16, 0.11, 0.064, 0.31, 0.33, 0xe7b86f, mat.wood, t * 0.16)
    rod(w / 2 - 0.18, 0, 0.27, 0.28, t * 0.47, 0.53, 0.14, dark)
    rod(w / 2 + 0.1, t * 0.47, 0.8, 0.27, t * 0.22, 0.23, 0.08, wood)
    for (let j = 0; j < 4; j++) {
      const n = noise(j, t)
      box(
        face + 0.65 + j * 0.54,
        t * 0.19,
        0.54,
        0.33 + n * 0.41,
        0.26,
        0.063 + n * 0.041,
        tone(0x718037, 0.76 + n * 0.39),
        mat.plaster,
      )
      box(
        face + 0.45 + j * 0.67,
        t * d * 0.49,
        0.11 + n * 0.19,
        0.35 + n * 0.33,
        0.053,
        0.112,
        tone(wood, 0.7 + n * 0.55),
        mat.wood,
      )
    }
  }
  box(face + 0.22, 0, 0.53, 0.39, 0.49, 0.062, 0x47332b, mat.wood)
  rod(0.31, 0, 0.44, -0.37, -0.52, 0.28, 0.14, wood)
  rod(-0.1, 0, 0.43, -0.42, 0.52, 0.35, 0.097, dark)
  box(0.32, 0, 0.6, 0.51, 0.08, 0.041, 0x875835, mat.wood, 0.23)
  return true
}

export function roadside(
  p: Paint,
  b: Prop,
  cut: boolean,
  roads: Land['roads'] = [],
  player?: Pos,
  threats?: readonly Pos[],
) {
  if (b.kind === 'tree') {
    waysideTree(p, b.x, b.y, b.name, cut, player, threats)
  } else if (b.kind === 'sign') {
    const angle = b.angle ?? 0
    const footway = trail(roads, b)
    if (b.id.endsWith('-trace')) {
      trace(frame(p, b, angle), b)
      // 正反対から入ると左右が逆転する。主道から離れた縁に積む。
      if (footway)
        cairn(frame(p, footway.at, footway.angle), Math.sign(Math.sin(2 * (footway.angle - angle))))
    } else {
      if (player) {
        const dx = b.x - player.x,
          dy = b.y - player.y
        const ahead = dx * p.sin + dy * p.cos
        cut ||= ahead >= 0 && ahead < 1.84 && Math.abs(dx * p.cos - dy * p.sin) < 0.62
      }
      milestone(frame(p, b, angle), cut)
      if (footway && !cut) {
        branch(frame(p, b, footway.angle))
        if (b.name.endsWith('の荷札')) {
          const high = !b.name.includes('　街道に')
          const reverse = Math.cos(footway.angle - angle) < 0
          const direction = high ? footway.angle : angle + (reverse ? Math.PI : 0)
          tag(frame(p, b, direction), high, reverse)
        }
      }
    }
  } else if (b.kind === 'crate' && b.id.endsWith('-chest') && b.name !== '旅人の木箱') {
    cargo(frame(p, b, b.angle ?? 0), b)
  } else if (b.kind === 'roof') {
    const angle = b.w > b.h ? 0 : Math.PI / 2
    shed(frame(p, b, angle), Math.max(b.w, b.h), Math.min(b.w, b.h), cut, b.id.split('-')[1])
  } else if (b.kind === 'hearth' && b.name === '干し場') {
    const { box, rod } = frame(p, b, b.angle ?? 0)
    // 空の鉤、掛けたばかりの肉、乾いた肉。取り出すまでは仕上がりを残す。
    const finished = b.items.some((s) => s.item === 'meat')
    for (const s of sides) {
      for (const n of sides) rod(s * 0.68, n * 0.42, 0, 0, -n * 0.42, 1.67, 0.116, wood)
      box(s * 0.68, 0, 1.46, 0.17, 0.19, 0.15, cream)
    }
    box(0, 0, 1.56, 1.81, 0.14, 0.13, beam)
    for (const i of [-1, 0, 1]) {
      const u = i * 0.33
      box(u, 0, 1.39, 0.067, 0.18, 0.32, cream)
      box(u + 0.042, 0, 1.31, 0.14, 0.11, 0.063, iron)
      if (!b.stage && !finished) continue
      const fresh = (b.stage ?? 0) > (1 + i) * 2400
      const color = fresh ? 0x943322 : 0x57251b
      const h = (fresh ? 0.43 : 0.33) + 0.05 * i
      box(u, 0, 1.38 - h, 0.222, 0.111, h, color, mat.plaster, i * 0.15)
      box(u, 0, 1.27, 0.236, 0.127, 0.076, fresh ? 0xf6bc84 : 0xd78e55)
      box(u - 0.026, 0, 1.34 - h, 0.144, 0.087, 0.12, tone(color, 0.76))
    }
    // 炉本体と着火後の炎は共通の描画を使う。
    return false
  } else if (b.kind === 'stone') {
    if (b.id.startsWith('road-DE-refuge-')) {
      curtain(p, b, cut)
      return true
    }
    if (b.id === oreBank) {
      clinker(p, b)
      return true
    }
    if (b.name.endsWith('岩稜')) {
      outcrop(p, b, cut)
      return true
    }
    const angle = b.w === b.h ? (b.angle ?? 0) : b.w > b.h ? 0 : Math.PI / 2
    return ruins(frame(p, b, angle), b, cut)
  } else return false
  return true
}

// 旅人の雨宿りと旧坑口の両方に残る切妻の板庇。
function shed({ rod, box }: Frame, w: number, d: number, cut: boolean, route: string | undefined) {
  const mine = route === 'BC',
    toll = route === 'DE',
    stable = route === 'BE',
    height = 2.4,
    cover = toll ? 0x92472f : mine ? 0x655850 : stable ? 0x997238 : 0x846443
  for (const s of sides) {
    for (const n of sides) {
      const x = (w / 2 - 0.12) * s,
        y = (d / 2 - 0.12) * n
      box(x, y, -0.06, 0.26, 0.26, 0.46, rock, mat.stone)
      if (cut) continue
      box(x, y, 0.39, 0.16, 0.16, height - 0.27, beam, mat.wood)
      rod(x, y, height - 0.54, -s * 0.46, 0, 0.52, 0.12, wood)
      box(x, y, height - 0.29, 0.21, 0.21, 0.1, mine ? iron : oak)
    }
    if (cut) continue
    box(0, (d / 2 - 0.12) * s, height - 0.08, w + 0.21, 0.21, 0.19, beam)
    for (let i = 0; i < 7; i++) {
      const t = i / 7,
        span = d / 2 + 0.14
      box(
        0,
        s * t * span,
        height + 0.77 * (1 - t),
        w + 0.42 + noise(i, w) * 0.12,
        span / 7 + 0.06,
        0.143,
        tone(cover, 1 + noise(i, d) * 0.14),
        toll ? mat.tile : mat.wood,
      )
    }
    for (const n of sides)
      rod((w / 2 + 0.26) * s, 0, height + 0.95, 0, n * (d / 2 + 0.18), -0.81, 0.13, oak)
  }
  if (cut) return
  box(0, 0, height + 0.9, w + 0.77, 0.23, 0.12, dark)
}

// 幅の狭い腰壁だけが通行を止める。雨宿りできる空間は奥に残す。
function counter({ box, rod }: Frame, w: number, d: number, cut: boolean, name: string) {
  const mine = name === '旧坑口',
    stable = name === '厩の跡'
  if (mine) {
    box(0, 0, 0, w - 0.39, d - 0.32, cut ? 0.56 : 2.28, 0x25201f, mat.stone)
    if (cut) return
    for (const s of sides) {
      box(0, (d / 2) * s, 1.9, w, 0.26, 0.26, wood, mat.wood)
      for (const n of sides)
        rod((w / 2 - 0.18) * n, (d / 2) * s, 0.02, -0.26 * n, 0, 1.97, 0.18, oak)
      rod(-w * 0.37, (d / 2) * s, 0.28, w * 0.75, 0, 1.24, 0.19, wood)
      rod(w * 0.37, (d / 2) * s, 0.41, -w * 0.75, 0, 1.23, 0.22, oak)
    }
  } else {
    box(0, 0, 0, w, d, 0.94, stable ? wood : rock, stable ? mat.wood : mat.stone)
    box(0, 0, 0.94, w + 0.22, d + 0.27, 0.12, oak, mat.wood)
    if (stable) {
      for (let i = 0; i < 8; i++) {
        const x = (i / 8 - 0.44) * w
        box(x, 0, 1.06, w / 8 - 0.043, 0.63, 0.096 + noise(i, w) * 0.21, 0xe0b564, mat.wood, i / 12)
      }
    } else {
      box(0, 0, 1.06, 0.79, 0.53, 0.28, dark, mat.wood)
      for (const s of sides) {
        box(s * 0.26, 0, 1.07, 0.072, 0.56, 0.29, iron)
        if (cut) continue
        // 王の二色旗は裾だけ残る。
        box(-w * 0.25 + 0.21, 0, 1.06, 0.1, d, 1.35, dark)
        box(-w * 0.25 + 0.21, d * 0.5 * s, 2.34, 0.91, 0.12, 0.11, wood)
        for (let i = 0; i < 4; i++)
          box(
            -w * 0.25 + i * 0.14,
            (d / 2) * s,
            1.61 + 0.05 * i,
            0.142,
            0.037,
            0.79 - 0.05 * i,
            i < 2 ? 0xe8cc87 : 0x436478,
          )
      }
    }
  }
}

function ruins(f: Frame, b: Prop, cut: boolean) {
  const { box, rod, ground } = f
  const w = Math.max(b.w, b.h),
    d = Math.min(b.w, b.h)
  // 切通しの両端に杭。磨り減った二色の帯が道の続く幅を示す。
  if (b.h > 4 && (b.name === '尾根の柵' || b.name === '崩れた石垣')) {
    const tip = (b.id.endsWith('-1') ? 1 : -1) * (w / 2 - 0.15)
    box(tip, 0, 0, 0.26, 0.34, 1.84, wood, mat.wood)
    box(tip, 0, 1.43, 0.28, 0.42, 0.28, 0xe2b250)
    box(tip, 0, 1.5, 0.3, 0.44, 0.086, 0x355068)
    box(tip, 0, 1.8, 0.31, 0.41, 0.1, oak)
  }
  switch (b.name) {
    case '炭窯跡':
      for (let i = 0; i < 4; i++) {
        const span = 1 - i * 0.18
        box(0, 0, 0.25 * i, w * span, d * span, 0.27, i === 3 ? 0x44352d : 0x6b5944, mat.stone)
      }
      box(0, 0, 1, w * 0.22, d * 0.22, 0.09, 0x252124)
      for (let i = 0; i < 14; i++) {
        const a = (i * tau) / 14,
          x = (Math.cos(a) * w) / 2,
          y = (Math.sin(a) * d) / 2
        rod(x, y, 0.05, -x * 0.56, -y * 0.56, 0.93, 0.145, 0x393334)
        ground(x * 1.26, y * 1.26, 0.51, 0.23, 0x403834, i)
      }
      break
    case '風倒木':
      box(0, 0, -0.04, w, d, 0.54, 0x5a4332, mat.wood)
      box(0, 0, 0.49, w, d * 0.65, 0.125, 0x586031, mat.plaster)
      box(w / 2, 0, 0.05, 0.06, d * 0.76, 0.37, 0xdab169)
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4,
          y = Math.cos(a),
          z = Math.sin(a)
        rod(-w * 0.47, 0, 0.3, -0.12, y * 0.77, 0.47 + z * 0.49, 0.16, dark)
        rod(-w * 0.47 - 0.12, y * 0.77, 0.77 + z * 0.49, -0.18, y * 0.38, z * 0.46, 0.07, wood)
        if (i % 2) rod(w * (i - 4) * 0.1, 0, 0.35, 0.26, y * 0.93, 0.42, 0.12, beam)
      }
      break
    case '尾根の柵':
    case '厩の柵':
    case '税小屋の柵':
      for (const j of [-1, 0, 1]) {
        const x = j * (w * 0.5 - 0.13)
        box(x, 0, -0.06, 0.19, d, 1.36 + 0.11 * j, wood, mat.wood)
        box(x, 0, 0.18, 0.29, d + 0.09, 0.11, beam)
      }
      for (const s of sides) {
        box(w * s * 0.234, d * 0.5, 0.49, w * 0.52, 0.12, 0.14, beam)
        rod(0, d * 0.5, 1.12, w * 0.49 * s, 0, s === 1 ? 0.02 : -0.53, 0.16, oak)
      }
      break
    case '旧坑口':
    case '厩の跡':
    case '税小屋跡':
      counter(f, w, d, cut, b.name)
      break
    case '放棄された荷車':
      box(0, 0, 0.31, w, d, 0.22, wood, mat.wood)
      for (const s of sides) {
        const y = s * d * 0.5
        box(0, y, 0.53, w, 0.11, 0.34, oak, mat.wood)
        rod(-w * 0.5, y, 0.46, -0.89, 0, -0.43, 0.12, beam)
        wheel(f, w * 0.14, y + s * 0.13, false)
      }
      box(w * 0.5, 0, 0.55, 0.11, d, 0.57, wood, mat.wood)
      box(0, 0, 0.54, 0.64, 0.81, 0.32, 0xc3a978, mat.plaster, 0.41)
      break
    case '橋脚':
      box(0, 0, -0.08, w, d, 1.14, 0x746f61, mat.stone)
      box(0, 0, 1.14, w + 0.21, d + 0.11, 0.17, rock)
      for (const s of sides) {
        box(s * w * 0.31, 0, 1.31, 0.26, d + 0.21, 0.19, beam, mat.wood)
        box(s * w * 0.31, 0, 1.49, 0.22, 0.22, 0.25 + s * 0.11, wood)
      }
      break
    case '崩れた石垣':
    case '赤錆の岩': {
      const rusty = b.name === '赤錆の岩',
        n = Math.ceil(w / 0.58)
      for (let i = 0; i < n; i++) {
        const r = noise(b.x, i),
          x = w * ((i + 0.5) / n - 0.5),
          z = 0.41 + r
        box(
          x,
          0,
          -0.04,
          w / n,
          d,
          z + 0.04,
          rusty ? 0x844532 : rock,
          rusty ? mat.plaster : mat.stone,
        )
        box(
          x,
          0,
          z,
          w / n - 0.014,
          d + 0.04,
          0.11,
          rusty ? (r > 0.5 ? 0xad6441 : 0x689583) : 0x8b8b61,
        )
        box(
          x,
          (i % 2 ? 1 : -1) * (d / 2 + 0.22),
          -0.06,
          0.42,
          0.27,
          0.13 + r * 0.15,
          rusty ? 0x954831 : rock,
          0,
          r,
        )
      }
      break
    }
    default:
      return false
  }
  return true
}

// 岩肌は尾根の走る南北を長手として積む。苔と鉱脈は近くの岩と
// 一緒に明暗や量を変え、砕石の裾を片側へ寄せて風化の偏りを残す。
function outcrop(p: Paint, b: Prop, cut: boolean) {
  const { box, ground } = frame(p, b, Math.PI / 2)
  const forest = b.name === '苔むした岩稜'
  const gully = noise(Math.floor(b.y / 11), 42)
  const base = tone(forest ? 0x6b6a5c : 0x805f53, 0.76 + gully * 0.54)
  const vein = forest ? 0x798634 : 0x478578
  const key = Math.round(b.y * 10)
  const count = 3 + Math.floor(noise(key, 77) * 3)
  const width = b.h / count
  box(0, 0, -0.04, b.h, b.w, 0.43, base, mat.plaster)
  for (let j = 0; j < count; j++) {
    const u = width * (j + 0.5) - b.h * 0.5
    const r = noise(key, j),
      s = noise(j, key)
    const height = cut ? 0.29 : 0.46 + gully * 1.1 + r * 1.73 + (forest ? 0 : 0.72)
    const color = tone(base, 0.78 + s * 0.61)
    const twist = (s - 0.5) * 0.73
    const d = b.w
    // 岩が割れて露出した一部だけを曇った緑青にする。
    box(u, 0, 0.36, width, d - 0.06, height * 0.56, color, mat.plaster)
    box(u, 0, 0.35 + height * 0.56, width, d, 0.13, tone(color, 1.11), mat.plaster)
    if (!cut) {
      const top = 0.45 + height * 0.56
      const shift = (s - 0.5) * 0.27 * d
      const ledge = d * (0.38 + r * 0.39)
      box(u, shift, top, width * (0.75 + s * 0.25), ledge, height * 0.33, color, mat.plaster, twist)
      box(
        u - 0.09,
        (r - 0.5) * d * 0.4 + shift * 0.3,
        top + height * 0.31,
        width * (0.44 + r * 0.49),
        d * (0.29 + s * 0.18),
        0.13 + s * 0.57,
        forest && r > 0.37 ? vein : tone(color, 1.24),
        mat.plaster,
        twist * 1.47,
      )
      if (s > 0.67)
        box(
          u + 0.08,
          shift,
          top + height * 0.3,
          width * 0.3,
          ledge * 0.48,
          0.64 + r * 0.32,
          tone(color, 1.14),
          mat.plaster,
          -twist,
        )
    }
    for (const side of sides) {
      const v = side * d * 0.5
      const t = noise(key + side, j)
      const setback = side * (0.05 + t * 0.12)
      if (!forest && gully + t > 1.22) {
        for (let i = 0; i < 3; i++)
          box(
            u + width * (i - 1) * 0.21,
            v,
            0.32 + height * (0.44 + i * 0.072),
            width * 0.27,
            0.07,
            0.12 + s * 0.14,
            tone(vein, 1.39 - i * 0.18),
          )
      }
      const fall = t * (0.21 + s * 0.73)
      ground(u, v + setback, 1.08 + fall, 0.78 + fall, tone(base, 0.99), t)
      box(
        u,
        v,
        -0.03,
        0.47 + t * 0.61,
        0.32 + s * 0.46,
        0.21 + t * (cut ? 0.24 : 1.27),
        color,
        mat.plaster,
        t * 0.73,
      )
      for (let i = 0; i < 4; i++) {
        const n = noise(key + i, side * (j + 10))
        const x = u + (n - 0.5) * 0.89
        const y = v + side * (0.24 + (i + 1) * fall * 0.28)
        const stone = 0.08 + n * (0.51 - i * 0.095)
        box(
          x,
          y,
          -0.05,
          stone * 1.2,
          stone,
          stone * 0.55,
          tone(base, 0.81 + n * 0.72),
          mat.plaster,
          n * 4,
        )
      }
      if (forest && !cut && t > 0.38) {
        const size = 0.7 + s * 1.04
        for (let i = 0; i < 4; i++) {
          const z = i * size * 0.19
          p.sprite(
            b.x - v - setback,
            b.y + u + Math.sin(i * 3.8) * 0.35,
            z,
            size * (1.1 - i * 0.11),
            size * 0.75,
            tone(0x557332, 0.72 + i * 0.16),
            mat.leaf,
          )
        }
      }
    }
  }
}
