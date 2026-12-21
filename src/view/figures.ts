import { winged } from './winged'
import { carry, grip, elevate } from './arms'
import { sinB } from './projection'
import type { Actor, Game, Player } from '../game/model'
import { anchorDelta } from './pixels'
import { mat } from './palette'
import { type Paint, iron, beam, dark, cream, wood, oak, tone, rock } from './paint'
import { fire } from './weather'

export function feet(p: Paint, x: number, y: number) {
  const u = anchorDelta((x * p.cos - y * p.sin) * p.k) / p.k,
    v = anchorDelta((x * p.sin + y * p.cos) * p.k * sinB) / (p.k * sinB)
  return { x: x + u * p.cos + v * p.sin, y: y - u * p.sin + v * p.cos }
}

const far = new WeakSet<Actor>()
function distant(a: Actor, d: number) {
  if (a.windup || a.cooldown || a.combat?.dash) return false
  if (d <= 18) far.delete(a)
  if (d > 22) far.add(a)
  return far.has(a)
}

export function figure(
  p: Paint,
  g: Game,
  a: Actor | Player,
  blood: boolean,
  at: { x: number; y: number } = a,
  pitch = 0,
) {
  const marked = a.floor < 0 && /^D-dead2[3-6]$/.test(a.id)
  const human = 'job' in a
  const name = human ? a.job : a.name
  const { x, y } = feet(p, at.x, at.y)
  if (name === '鬼火') {
    if (a.moving)
      p.sprite(x, y, 0.55 + Math.sin(p.seconds * 3) * 0.22, 0.37, 0.55, 0x86ecf5, mat.glow)
    return
  }
  const z = 'z' in a ? (a.z ?? 0) : 0
  if (a.hp <= 0) {
    if (
      'harvestedAt' in a ||
      ('diedAt' in a && a.diedAt !== undefined && g.time - a.diedAt >= 172800)
    )
      return
  }
  if (!human && (name === 'ワイバーン' || name === 'ガーゴイル')) {
    winged(p, g, a, x, y, blood)
    return
  }
  if (a.hp <= 0) {
    if (blood) p.ground(x, y, 0.085, 1.38, 1.14, 0x6a2a1f, mat.leaf, a.angle)
    p.box(x, y, 0.09, 1.23, 0.43, 0.18, 0x584c41, mat.wood, a.angle)
    if (marked) {
      p.box(x, y, 0.22, 0.31, 0.55, 0.12, 0xfffbdb, 0, a.angle)
      for (const d of [-0.1, 0, 0.1])
        p.box(
          x + d * Math.cos(a.angle),
          y + d * Math.sin(a.angle),
          0.34,
          0.052,
          0.45,
          0.03,
          dark,
          0,
          a.angle,
        )
    }
    p.box(
      x + 0.73 * Math.cos(a.angle),
      y + 0.73 * Math.sin(a.angle),
      0.09,
      0.3,
      0.31,
      0.26,
      rock,
      0,
      a.angle,
    )
    return
  }
  const horse = name.includes('馬'),
    rabbit = name === '兎',
    wolf = name === '人狼' && a.combat?.beast
  const quadruped = horse || rabbit || wolf || name === '死んだ猟犬' || name === 'バジリスク'
  const giant = name === '納骨堂の巨人'
  const scale = giant
    ? 2
    : name === 'トロール'
      ? 1.47
      : name === '黒騎士'
        ? 1.25
        : rabbit
          ? 0.35
          : horse
            ? 1.56
            : 1
  const crouch =
    human && a.crouch ? 0.78 : name === '這う死者' ? 0.31 : giant ? 2.3 / (scale * 1.75) : 1
  const lean = name === '走る死者' ? 0.28 : name === '這う死者' ? 0.59 : human ? 0.01 : 0.13
  const speed = human && a.running ? 1.7 : 1
  const step = a.moving ? Math.sin(Math.floor(p.seconds * 10) * speed * 1.15) : 0
  const cx = Math.cos(a.angle),
    cy = Math.sin(a.angle)
  function box(u: number, v: number, h: number, w: number, d: number, r: number, color: number) {
    p.box(
      x + (cx * u - cy * v) * scale,
      y + (cy * u + cx * v) * scale,
      z + 0.075 + h * scale * crouch,
      w * scale,
      d * scale,
      r * scale * crouch,
      color,
      0,
      a.angle,
    )
  }
  function rod(
    u: number,
    v: number,
    h: number,
    du: number,
    dv: number,
    dz: number,
    width: number,
    color: number,
  ) {
    p.rod(
      x + (cx * u - cy * v) * scale,
      y + (cy * u + cx * v) * scale,
      z + 0.075 + h * scale * crouch,
      (du * cx - dv * cy) * scale,
      (du * cy + dv * cx) * scale,
      dz * scale * crouch,
      width * scale,
      color,
    )
  }
  p.ground(
    x + 0.38 * scale * crouch,
    y - 0.15 * scale * crouch,
    0.082,
    1.83 * scale * crouch,
    0.69 * scale,
    0x584434,
    mat.leaf,
    -0.41,
  )
  const wind = !!a.windup
  const highlight = p.flash && (a.hit ?? 0) > 0
  if (wind || a.combat?.dash) {
    const warning = 0xffb75e
    p.ground(x, y, 0.095, 1.29 * scale, 1.29 * scale, warning, mat.ring)
    // 確定した進路を床面に投影する。機体の高度や大きさは掛けない。
    const dash = a.combat?.dash
    const reach = dash ?? (giant ? 2.8 : 1.1)
    if (giant) {
      for (let i = -10; i <= 10; i++) {
        const theta = a.angle + (i * Math.PI) / 36
        p.ground(
          a.x + Math.cos(theta) * reach,
          a.y + Math.sin(theta) * reach,
          0.101,
          0.089,
          0.178,
          warning,
          0,
          theta,
        )
      }
    }
    const tipX = a.x + cx * reach,
      tipY = a.y + cy * reach
    for (const s of [-1, 1]) {
      p.rod(
        tipX,
        tipY,
        0.13,
        -0.25 * cx - 0.22 * s * cy,
        -0.25 * cy + 0.22 * s * cx,
        0,
        0.115,
        warning,
      )
      if (dash) {
        const width = horse ? 0.6 : name === '食屍鬼' ? 0.3 : 0.5
        p.ground(
          a.x + (cx * dash) / 2 - cy * width * s,
          a.y + (cy * dash) / 2 + cx * width * s,
          0.103,
          dash,
          0.083,
          warning,
          0,
          a.angle,
        )
      }
    }
  }
  if (quadruped) {
    const coat = highlight
      ? 0xbe493c
      : rabbit
        ? 0xab957b
        : horse
          ? name === '水馬'
            ? 0x33565a
            : 0x644531
          : wolf
            ? 0x655850
            : name === 'バジリスク'
              ? 0x6c8034
              : 0x4c4039
    box(0, 0, 0.45, 1.1, 0.4, 0.39, coat)
    box(-0.34, 0, 0.4, 0.53, 0.45, 0.49, coat)
    for (const s of [-1, 1]) {
      for (const f of [-1, 1]) {
        rod(0.39 * f, 0.13 * s, 0.55, 0.16 * step * f * s, 0, -0.5, 0.132, tone(coat, 0.75))
        box(0.39 * f + 0.16 * step * f * s, 0.13 * s, 0, 0.18, 0.15, 0.13, dark)
      }
      if (!name.includes('首のない')) {
        box(0.68, 0.15 * s, 0.81, 0.095, 0.09, rabbit ? 0.56 : 0.22, coat)
        box(0.77, 0.161 * s, 0.75, 0.083, 0.052, 0.066, wind ? 0xffda4d : iron)
      }
    }
    if (!name.includes('首のない')) {
      box(0.55, 0, 0.62, 0.46, 0.31, 0.31, coat)
      box(0.88, 0, 0.59, 0.22, 0.23, 0.18, tone(coat, 0.68))
    }
    rod(-0.41, 0, 0.73, -0.36, 0.08, -0.34, 0.13, dark)
    if (horse) {
      box(0, 0, 0.52, 0.46, 0.51, 0.42, 0x9b3927)
      box(0, 0, 0.93, 0.48, 0.4, 0.1, beam)
    }
    return
  }
  const armored = name === '元衛兵' || name === '黒騎士' || a.items.some((s) => s.slot === 'head')
  const armor = a.items.find((s) => s.slot === 'armor')?.item
  const skin = human || ['渡守', '炭焼き', '車大工'].includes(name) ? 0xe3a36f : 0xa29e77
  const cloth = highlight
    ? 0xd05c40
    : human
      ? armor === 'mail'
        ? 0x78858c
        : armor === 'leather'
          ? wood
          : a.job === '工兵'
            ? 0xb87530
            : a.job === '修道騎士'
              ? 0xd9c79b
              : a.job === '弓兵'
                ? 0x395d41
                : 0x255162
      : armored
        ? 0x474850
        : name === '走る死者'
          ? 0x9d4e30
          : name === '溺死者'
            ? 0x315550
            : 0x75634e
  const trim = human ? 0xc44a24 : 0x4d3029
  // 28 層のうち脚と胴、頭を独立させ、歩幅に伴う傾きを層ごとに加える。
  const bodies = human
    ? p.player
    : distant(a, Math.hypot(x - g.player.x, y - g.player.y))
      ? p.distant
      : p.people
  bodies.add(
    x,
    y,
    z + 0.075,
    scale,
    cx,
    cy,
    crouch,
    lean,
    step,
    cloth,
    trim,
    skin,
    armored ? 0x66737b : human ? 0x51362b : 0x555142,
  )
  // 巨人の背の遺体籠。結び目の下に腕と施療棟と同じ番号布が垂れる。
  const reaching = !human && giant && !!a.combat?.returnUntil && !!a.search && !a.moving
  if (giant) {
    box(-0.27, 0, 0.62, 0.38, 0.68, 0.83, wood)
    for (let i = 0; i < 5; i++)
      box(-0.27, 0, 0.65 + i * 0.19, 0.41, 0.72, 0.073, i === 2 ? dark : oak)
    for (const s of [-1, 1]) {
      box(-0.26, 0.17 * s, 1.44, 0.23, 0.21, 0.21, skin)
      rod(-0.29, 0.18 * s, 1.51, 0.04, 0.26 * s, -0.08, 0.094, cloth)
      rod(-0.25, 0.44 * s, 1.43, 0.04 * step, 0, -0.55, 0.1, skin)
      box(-0.25 + 0.04 * step, 0.44 * s, 0.77, 0.12, 0.1, 0.17, skin)
    }
    box(-0.25, -0.44, 0.92, 0.18, 0.15, 0.16, cream)
    for (const d of [-0.055, 0, 0.055]) box(-0.25 + d, -0.44, 0.95, 0.024, 0.16, 0.098, dark)
  }
  const off = a.items.find((s) => s.slot === 'off')
  const weapon = a.items.find((s) => s.slot === 'hand')
  const hand =
    weapon?.item ?? (name === '黒騎士' ? 'greatsword' : name === 'トロール' ? 'club' : '')
  const pose = hand ? grip(a, hand) : undefined
  const tilted = pose?.guard && pitch && pose.key !== 'sling' ? elevate(pose, pitch) : undefined
  for (const side of [-1, 1]) {
    const reach = wind
      ? -0.12
      : giant
        ? reaching
          ? 0.28
          : 0.13
        : human
          ? a.guard
            ? 0.42
            : 0.15
          : 0.48
    let u = lean + reach,
      v = side * 0.33,
      w = wind ? 1.6 : human ? 0.93 : 1.08
    if (pose && side === 1) {
      u = pose.x
      v = pose.y
      w = pose.z
    } else if (side === -1 && pose?.left) {
      ;[u, v, w] = pose.left
      if (tilted) [u, w] = tilted.at(u, w)
    } else if (side === -1 && off?.item === 'torch') {
      u = 0.23
      v = -0.34
      w = 1
    } else if (side === -1 && (off?.item === 'shield' || off?.item === 'buckler')) {
      u = human && a.guard ? 0.46 : 0.09
      v = human && a.guard ? -0.11 : -0.39
      w = 0.97
    }
    const elbowY = (0.31 * side + v) / 2 + side * 0.094
    const elbowX = (u + lean) / 2 - 0.088,
      elbowZ = (1.22 + w) / 2 - 0.12
    rod(lean, 0.31 * side, 1.22, elbowX - lean, elbowY - 0.31 * side, elbowZ - 1.22, 0.18, cloth)
    rod(elbowX, elbowY, elbowZ, u - elbowX, v - elbowY, w - elbowZ, 0.15, cloth)
    box(u, v, w - 0.08, 0.16, 0.139, 0.17, skin)
    if (reaching)
      for (const f of [-1, 0, 1])
        rod(lean + reach, 0.33 * side + 0.046 * f, 1.08, 0.11, 0.02 * f, -0.078, 0.05, skin)
    if (marked && side === 1) {
      const base = wind ? 1.44 : 0.97
      box(lean + reach * 0.76, 0.33, base, 0.29, 0.26, 0.24, 0xfffbdb)
      for (const d of [-0.09, 0, 0.09])
        box(lean + reach * 0.76 + d, 0.33, base + 0.05, 0.045, 0.27, 0.12, dark)
    }
    box(lean + 0.215, 0.085 * side, 1.47, 0.038, 0.072, 0.077, wind ? 0xff9933 : iron)
  }
  if (armored) box(lean, 0, 1.548, 0.48, 0.48, 0.073, iron)
  if (human) {
    box(-0.2, 0.03, 0.87, 0.17, 0.39, 0.43, wood)
    box(-0.295, 0.04, 1.09, 0.043, 0.41, 0.12, oak)
    box(-0.29, 0, 1.3, 0.35, 0.46, 0.09, trim)
    box(-0.44, -0.07, 1.18, 0.25, 0.23, 0.07, trim)
    box(0.195, 0, 0.94, 0.04, 0.121, 0.087, cream)
  }
  if (off?.item === 'shield' || off?.item === 'buckler') {
    const u = human && a.guard ? 0.5 : 0.13,
      v = human && a.guard ? -0.11 : -0.39
    const r = off.item === 'shield' ? 0.39 : 0.27
    for (let i = -5; i <= 5; i++) {
      const width = Math.sqrt(1 - (i * i) / 34) * r
      box(u, v, 0.94 + (i * r) / 5, 0.109, width * 2, r / 5, i === -5 || i === 5 ? iron : 0xa96a35)
    }
    box(u + 0.057, v, 0.63, 0.05, 0.076, 0.62, iron)
    box(u + 0.085, v, 0.88, 0.052, 0.18, 0.18, rock)
  } else if (off?.item === 'torch') {
    rod(0.23, -0.34, 0.73, 0, 0, 0.72, 0.11, wood)
    if ((off.litUntil ?? 0) > g.time)
      fire(
        p,
        x + 0.23 * cx + 0.34 * cy,
        y + 0.23 * cy - 0.34 * cx,
        z + 0.075 + 1.45 * scale * crouch,
      )
  }
  if (['log', 'panel', 'plank', 'wheel'].includes(hand)) {
    box(0.39, 0, 0.79, 0.48, 1.44, 0.19, oak)
  } else if (pose) carry(pose, tilted ? tilted.rotate(rod) : rod, box, !!weapon?.loaded, p.seconds)
}
