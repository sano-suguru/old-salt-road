import { height } from '../world/elevation'
import { gaitRate } from './footfalls'
import { imprint } from './sections'
import { dress, outfit, shield } from './costumes'
import { cargo } from './goods'
import type { Rider } from './freight'
import { animal, towline, hunterTrim } from './fauna'
import { telegraph } from './threat'
import { winged } from './winged'
import { carry, grip, elevate } from './arms'
import { sinB, cosB } from './projection'
import { remains, type Actor, type Game, type Player } from '../game/model'
import { anchorDelta } from './pixels'
import { mat } from './palette'
import { type Paint, iron, dark, cream, wood, oak } from './paint'
import { fire } from './weather'

export function feet(p: Paint, x: number, y: number) {
  const u = anchorDelta((x * p.cos - y * p.sin) * p.k) / p.k,
    v =
      anchorDelta(((x * p.sin + y * p.cos) * sinB - (p.hills ? height(x, y) : 0) * cosB) * p.k) /
      (p.k * sinB)
  return { x: x + u * p.cos + v * p.sin, y: y - u * p.sin + v * p.cos }
}

const far = new WeakSet<Actor>()
function distant(a: Actor, d: number) {
  if (a.windup || a.cooldown || a.combat?.dash || a.combat?.stare) return false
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
  rider?: Rider,
) {
  const marked = a.floor < 0 && /^D-dead2[3-6]$/.test(a.id)
  const human = 'job' in a
  const name = human ? a.job : a.name
  const { x, y } = feet(p, at.x, at.y)
  if (name === '鬼火') {
    if (a.moving) {
      // 水面に反射を作る灯りには登録しない。遠景でも最低限の芯と縁を残す。
      const w = Math.max(0.744, 11 / p.k),
        h = Math.max(0.918, 13 / p.k)
      const center = 0.854 + Math.sin(p.seconds * 3) * 0.177
      const air = p.air ?? p
      air.flame(x, y, center - h / 2, w, h, mat.glow, Math.floor(p.seconds * 12) % 12)
    }
    return
  }
  const z = rider?.z ?? ('z' in a ? (a.z ?? 0) : 0)
  if (!human && a.hp <= 0 && !remains(g, a)) return
  if (!human && (name === 'ワイバーン' || name === 'ガーゴイル')) {
    winged(p, g, a, x, y, blood)
    return
  }
  const farAway = !human && distant(a, Math.hypot(x - g.player.x, y - g.player.y))
  if (!human) {
    if (a.hp > 0 && name === '溺死者' && towline(p, g, a, x, y)) return
    telegraph(p, g, a)
    if (
      name.includes('馬') ||
      name === '兎' ||
      (name === '人狼' && a.combat?.beast) ||
      name === '死んだ猟犬' ||
      name === 'バジリスク'
    ) {
      animal(p, g, a, x, y, farAway, blood)
      return
    }
  }
  if (a.hp <= 0 && !human && name === '黒騎士') {
    // 留め具が外れ、空の兜が胸甲から少し離れて転がる。
    const turn = a.angle
    const roll = 0.64 + 0.53 * Math.min(1, Math.max(0, (g.time - (a.diedAt ?? g.time)) / 12))
    const hx = x + roll * Math.cos(turn),
      hy = y + roll * Math.sin(turn)
    p.box(x, y, 0.09, 1.14, 0.56, 0.22, iron, 0, turn)
    p.box(x, y, 0.294, 0.79, 0.697, 0.17, 0x43434a, 0, turn)
    p.box(x, y, 0.461, 0.64, 0.561, 0.029, 0x1a191d, 0, turn)
    p.box(hx, hy, 0.088, 0.45, 0.48, 0.387, iron, 0, turn + roll)
    p.box(hx, hy, 0.469, 0.343, 0.352, 0.03, 0x141419, 0, turn + roll)
    return
  }
  const giant = name === '納骨堂の巨人'
  const hunter = name === '人狼'
  const shifting = hunter && a.combat?.special === 'shift'
  const ghoul = name === '食屍鬼'
  const shrinking = ghoul && a.combat?.special === 'leap'
  const scale = giant ? 2 : name === 'トロール' ? 1.47 : name === '黒騎士' ? 1.25 : 1
  const highlight = a.hp > 0 && p.flash && (a.hit ?? 0) > 0
  const gear = human ? outfit(a) : undefined
  const armored =
    name === '元衛兵' ||
    name === '黒騎士' ||
    (gear?.helmet ?? a.items.some((s) => s.slot === 'head'))
  const burner = name === '炭焼き',
    wright = name === '車大工',
    ferryman = name === '渡守'
  const villager = hunter || burner || wright || ferryman
  const skin = human || villager ? 0xe3a36f : 0xa29e77
  const workshirt = burner ? 0x505347 : wright ? 0xd6b982 : ferryman ? 0x386573 : 0x75634e
  const cloth = highlight
    ? 0xd05c40
    : gear
      ? gear.cloth
      : hunter
        ? 0x445b35
        : name === '黒騎士'
          ? 0x302e36
          : armored
            ? 0x474850
            : name === '走る死者'
              ? 0x9d4e30
              : name === '溺死者'
                ? 0x315550
                : workshirt
  const trim = hunter
    ? hunterTrim
    : gear
      ? gear.trim
      : ferryman
        ? 0xeee1c0
        : burner
          ? 0xbb663c
          : 0x4d3029
  let crouch = 1,
    lean = human ? 0.01 : 0.13
  if (ghoul) {
    crouch = shrinking ? 0.57 + 0.22 * ((a.windup ?? 0) / 21) : 0.79
    lean = 0.311
  } else if (shifting) {
    crouch = 0.84 + 0.036 * Math.sin(p.seconds * 23)
    lean = 0.167
  } else if (human && a.crouch) crouch = 0.78
  else if (giant) crouch = 2.3 / (scale * 1.75)
  else if (name === '這う死者') {
    lean = 0.59
    crouch = 0.31
  } else if (name === '走る死者') lean = 0.28
  if (rider) {
    crouch = rider.crouch
    lean = rider.lean
  }
  const walking = human && a.moving && !rider
  const frame = Math.floor(p.seconds * 10)
  // 固定更新で鳴る足音の間隔（走る8、歩く13、しゃがむ17 tick）に着地を合わせる。
  const phase = walking ? Math.PI * ((frame * 3) / (a.running ? 8 : a.crouch ? 17 : 13) + 0.5) : 0
  let step =
    rider?.step ??
    (a.moving
      ? human
        ? Math.sin(phase) * (a.running ? 1.48 : a.crouch ? 0.86 : 1.26)
        : Math.sin(frame * gaitRate.dead)
      : 0)
  let sideStep = 0,
    lift = 0
  const heading = rider?.angle ?? a.angle,
    cx = Math.cos(heading),
    cy = Math.sin(heading)
  if (walking) {
    lift = Math.cos(phase) * (a.running ? 0.175 : a.crouch ? 0.082 : 0.136)
    // 直前位置が取れるときは後退、横移動を反映。横歩きは足同士が交差しない幅に抑える。
    const dx = a.x - at.x,
      dy = a.y - at.y,
      distance = Math.hypot(dx, dy)
    if (distance > 1e-8 && distance < 0.5) {
      sideStep = (0.21 * step * (dy * cx - dx * cy)) / distance
      step *= (dx * cx + dy * cy) / distance
    }
    if (!a.guard && !a.windup && !a.combat?.swing) lean += a.running ? 0.092 : 0.036
  }
  function box(
    u: number,
    v: number,
    h: number,
    w: number,
    d: number,
    r: number,
    color: number,
    turn = 0,
  ) {
    p.box(
      x + (cx * u - cy * v) * scale,
      y + (cy * u + cx * v) * scale,
      z + 0.075 + h * scale * crouch,
      w * scale,
      d * scale,
      r * scale * crouch,
      color,
      0,
      heading + turn,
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
  if (a.hp <= 0) {
    // 生前の体格と衣装を残す。伏せて待つ死者と違い、片膝を投げ出し腕は脇に落ちる。
    const side = name === '走る死者' || ghoul ? -1 : 1
    const curl = name === '這う死者' || ghoul ? 0.27 : 0.1
    p.ground(x, y, 0.08, 2.3 * scale, 1.03 * scale, 0x493e35, mat.leaf, a.angle)
    if (blood) p.ground(a.x, a.y, 0.085, 1.38 * scale, 1.14 * scale, 0x6a2a1f, mat.leaf, a.angle)
    function part(u: number, v: number, h: number, w: number, d: number, r: number, color: number) {
      p.box(
        x + (cx * u - cy * v) * scale,
        y + (cy * u + cx * v) * scale,
        0.087 + h * scale,
        w * scale,
        d * scale,
        r * scale,
        color,
        0,
        heading,
      )
    }
    for (const d of [-1, 1]) {
      const knee = d === side ? curl : 0
      part(-0.53, 0.114 * d, 0.02, 0.53 - knee, 0.173, 0.163, d === side ? 0x675744 : 0x554639)
      part(-0.82 + knee, d * (0.12 + knee * 0.4), 0, 0.217, 0.17, 0.215, dark)
      part(-0.24, 0.102 * d, 0.032, 0.34, 0.192, 0.17 + knee * 0.31, 0x5e503f)
      const spread = d === side ? 0.12 : 0
      part(0.255, d * 0.293, 0.025, 0.379, 0.14, 0.153, cloth)
      part(0.02, d * (0.31 + spread), 0.016, 0.24, 0.14, 0.14, skin)
      part(-0.098, d * (0.31 + spread), 0.023, 0.125, 0.165, 0.13, skin)
    }
    part(0.19, 0, 0.01, 0.681, 0.44, 0.27, cloth)
    part(0.342, 0, 0.217, 0.314, 0.479, 0.095, cloth)
    part(-0.036, 0, 0.014, 0.094, 0.465, 0.28, dark)
    part(-0.04, 0.05, 0.299, 0.083, 0.145, 0.018, oak)
    part(0.499, 0, 0.043, 0.101, 0.38, 0.237, trim)
    part(0.692, -0.036 * side, 0.006, 0.3, 0.31, 0.26, skin)
    part(
      0.752,
      -0.063 * side,
      0.13,
      0.234,
      0.315,
      0.175,
      armored ? iron : burner ? 0x393735 : 0x514838,
    )
    if (armored || ferryman || wright) {
      part(
        0.709,
        0,
        0.235,
        0.381,
        ferryman ? 0.58 : 0.378,
        0.084,
        armored ? 0x66737b : ferryman ? 0xcd974e : 0xffe3b9,
      )
      if (armored) part(0.692, 0, 0.324, 0.095, 0.362, 0.022, 0x87867a)
    }
    if (giant) {
      part(0.18, 0.23, 0.08, 0.72, 0.35, 0.22, wood)
      for (const u of [-0.12, 0.04, 0.2, 0.36, 0.52]) part(u, 0.23, 0.27, 0.059, 0.399, 0.093, oak)
    }
    if (marked) {
      part(0.237, 0, 0.313, 0.31, 0.55, 0.029, 0xfffbdb)
      for (const d of [-0.1, 0, 0.1]) part(0.237 + d, 0, 0.343, 0.052, 0.45, 0.018, dark)
    }
    return
  }
  if (!human && a.combat?.prone) {
    // 掌を先に返し、両肘から肩を起こしてから膝を伸ばす。静止中は
    // 腕が前へ投げ出された形と兜で、倒した死体とは見分けられる。
    const t = 36 - (a.combat.rising ?? 36)
    const up = Math.max(0, Math.min(1, (t - 5) / 22))
    const legs = Math.max(0, (t - 14) / 22)
    const knuckle = t > 0 && t < 12 ? 0.12 * Math.abs(Math.sin(t * 0.72)) : 0
    const guard = name === '元衛兵'
    const shirt = guard ? 0x474850 : 0x75634e
    const flesh = 0xb5af87
    const hips = 0.15 + legs * 0.65
    const chestX = 0.51 - up * 0.42
    const chestZ = hips + 0.06 + up * 0.51
    p.ground(x, y, 0.082, 1.85 - legs * 0.95, 0.72, 0x584434, mat.leaf, a.angle)
    for (const sign of [-1, 1]) {
      const heel = -0.77 * (1 - legs)
      const knee = heel * 0.5 + 0.28 * Math.sin(legs * Math.PI)
      const kz = hips * 0.55 + 0.12 * Math.sin(legs * Math.PI)
      const side = 0.13 * sign
      rod(heel, side, 0.1, knee - heel, 0, kz - 0.1, 0.17, dark)
      rod(knee, side, kz, -knee, 0, hips - kz, 0.18, shirt)
      box(heel, side, 0.01, 0.22, 0.16, 0.14, dark)
      const elbow = chestX - 0.22 + 0.44 * up
      const ez = chestZ - 0.08 - 0.14 * up
      rod(chestX, 0.2 * sign, chestZ, elbow - chestX, 0.14 * sign, ez - chestZ, 0.17, shirt)
      rod(elbow, 0.34 * sign, ez, 0.34, 0, 0.02 - 0.12 * up, 0.119, flesh)
      box(elbow + 0.32, 0.34 * sign, ez - 0.04, 0.16, 0.145, 0.1, flesh)
      for (const delta of [-1, 0, 1])
        rod(elbow + 0.38, 0.34 * sign + delta * 0.052, ez, 0.13, 0, knuckle, 0.044, cream)
    }
    for (let i = 0; i <= 5; i++) {
      const v = i / 5
      box(
        chestX * v,
        0,
        hips + (chestZ - hips) * v - 0.11,
        0.245,
        0.394 + v * 0.077,
        0.241,
        i === 1 ? dark : shirt,
      )
    }
    const neck = chestX + 0.25 - 0.21 * up
    const skull = chestZ - 0.14 + up * 0.22
    box(neck, 0, skull, 0.28, 0.31, 0.28, flesh)
    box(neck, 0, skull + 0.168, 0.32, 0.35, 0.16, guard ? iron : 0x555142)
    if (guard) box(neck, 0, skull + 0.14, 0.396, 0.415, 0.063, dark)
    return
  }
  if (!rider?.z)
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
  // 28 層のうち脚と胴、頭を独立させ、歩幅に伴う傾きを層ごとに加える。
  const bodies = human ? p.player : farAway ? p.distant : p.people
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
    armored ? 0x66737b : (gear?.hair ?? 0x555142),
    lift,
    gear && !gear.boots ? skin : dark,
    sideStep,
  )
  // 仕事着は背後からでも頭と肩の形で違いを残す。
  if (burner) {
    // 炭窯の煤で黒ずんだ頭巾と、首の後ろで結んだ布。
    box(0.12, 0, 1.565, 0.439, 0.449, 0.223, 0x393735)
    box(-0.039, 0, 1.296, 0.168, 0.466, 0.36, 0x393735)
    box(-0.043, 0, 1.233, 0.273, 0.59, 0.106, trim)
    rod(-0.143, -0.115, 1.265, -0.102, -0.074, -0.378, 0.127, trim)
  } else if (wright) {
    // 麻の被り物、革の胸当てと肩紐、腰に差した木尺。
    box(0.151, 0, 1.566, 0.397, 0.401, 0.213, 0xffe3b9)
    box(0.03, 0, 1.575, 0.248, 0.435, 0.081, 0x9b5434)
    box(0.263, 0, 0.663, 0.074, 0.501, 0.572, 0x9c522f)
    for (const side of [-1, 1])
      rod(-0.123, 0.174 * side, 0.908, 0.039, -0.29 * side, 0.408, 0.071, wood)
    rod(-0.026, -0.281, 0.805, 0.155, -0.048, 0.378, 0.076, cream)
  } else if (ferryman) {
    // 葦を編んだ広いつば。杭にも巻いた白布を片肩から垂らす。
    box(0.163, 0, 1.564, 0.703, 0.531, 0.065, 0xcd974e)
    box(0.163, 0, 1.565, 0.489, 0.69, 0.067, 0xcd974e)
    box(0.145, 0, 1.632, 0.445, 0.457, 0.078, wood)
    box(0.145, 0, 1.71, 0.37, 0.372, 0.099, 0xe4b76a)
    rod(-0.078, 0.193, 1.277, -0.157, 0.013, -0.437, 0.111, trim)
  }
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
  if (name === 'トロール') {
    box(0.032, 0, 0.671, 0.563, 0.746, 0.497, 0x67583a)
    box(0.038, 0, 0.702, 0.577, 0.758, 0.103, dark)
    box(-0.034, 0, 1.133, 0.436, 0.804, 0.257, 0x626340)
    box(0.357, 0, 1.397, 0.192, 0.366, 0.148, 0x968059)
    for (const j of [-1, 1]) {
      rod(0.436, 0.136 * j, 1.431, 0.031, 0.051 * j, 0.161, 0.064, cream)
      box(-0.124, 0.364 * j, 1.207, 0.271, 0.196, 0.241, 0x535839)
    }
  }
  if (hunter) {
    box(-0.041, 0, 1.284, 0.463, 0.618, 0.114, hunterTrim)
    rod(-0.247, 0.181, 1.336, -0.145, 0.128, -0.418, 0.137, hunterTrim)
    if (shifting)
      for (const side of [-1, 1]) box(0.131, side * 0.173, 1.678, 0.152, 0.112, 0.203, iron)
  }
  if (ghoul)
    for (let i = 0; i < 4; i++)
      box(lean - 0.241, 0, 0.872 + i * 0.106, 0.118, 0.507, 0.079, i === 1 ? dark : 0x63482f)
  const off = rider ? undefined : a.items.find((s) => s.slot === 'off')
  const raised = human && !!a.guard && off?.wear !== 0
  const weapon = rider ? undefined : a.items.find((s) => s.slot === 'hand')
  const hand =
    weapon?.item ?? (name === '黒騎士' ? 'greatsword' : name === 'トロール' ? 'club' : '')
  const load = cargo(hand, weapon?.count ?? 1)
  const wheel = hand === 'wheel'
  const reachLoad = hand === 'panel' ? 0.59 : 0.39
  const pose = hand && !load ? grip(a, hand) : undefined
  if (pose && name === 'トロール' && a.combat?.special === 'warn') {
    // 牽制では棒の先を地面に落とし、実際の薙ぎ払いでは高く振りかぶる。
    const strike = Math.abs(Math.sin(((a.windup ?? 0) * Math.PI) / 20))
    pose.x = 0.39
    pose.z = 0.814 + 0.332 * strike
    pose.dx = 0.311
    pose.dy = 0.069
    pose.rise = -0.71
  }
  const sway = walking && !a.guard && !wind && !a.combat?.swing
  if (pose && sway) {
    const dx = -step * (pose.left ? 0.046 : 0.097),
      dz = Math.abs(step) * 0.049
    pose.x += dx
    pose.z += dz
    if (pose.left) {
      pose.left[0] += dx
      pose.left[2] += dz
    }
  }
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
    if (ghoul) {
      u = lean + (wind ? -0.14 : a.combat?.dash ? 0.931 : 0.673)
      w = wind ? 1.783 : a.combat?.dash ? 1.03 : 0.413
      for (let j = 0; j < 3; j++) rod(u, v + (j - 1) * 0.067, w, 0.157, 0, -0.175, 0.047, cream)
    }
    if (villager && !wind && !shifting) {
      // 死者の突き出した腕と分け、歩くときは足と交互に振る。
      const swing = -step * side
      u = lean + 0.044 + swing * 0.32
      v = side * 0.35
      w = 0.71 + Math.abs(swing) * 0.13
    }
    if (rider) {
      u = rider.u
      v = side * rider.v
      w = rider.h
    } else if (load) {
      u = reachLoad
      v = side * (wheel ? 0.408 : 0.345)
      w = wheel ? 0.907 : 0.8
    } else if (pose && side === 1) {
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
      u = raised ? 0.46 : 0.09
      v = raised ? -0.11 : -0.39
      w = 0.97
    } else if (sway) {
      u -= step * side * 0.228
      w = 0.827 + Math.abs(step) * 0.082
    }
    if (human && a.slow) {
      box(u, v, w - 0.124, 0.192, 0.187, 0.093, 0x96dad3)
      rod(u, v, w + 0.056, 0.057, 0, 0.187, 0.065, 0xe0fbff)
    }
    const elbowY = (0.31 * side + v) / 2 + side * 0.094
    const elbowX = (u + lean) / 2 - 0.088,
      elbowZ = (1.22 + w) / 2 - 0.12
    rod(lean, 0.31 * side, 1.22, elbowX - lean, elbowY - 0.31 * side, elbowZ - 1.22, 0.18, cloth)
    rod(elbowX, elbowY, elbowZ, u - elbowX, v - elbowY, w - elbowZ, 0.15, cloth)
    if (gear && !gear.rough) {
      const du = u - elbowX,
        dv = v - elbowY,
        dz = w - elbowZ
      rod(
        u - du * 0.4,
        v - dv * 0.4,
        w - dz * 0.4,
        du * 0.29,
        dv * 0.29,
        dz * 0.29,
        0.163,
        gear.armor === 'mail' ? iron : dark,
      )
    }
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
    box(
      lean + (human ? 0.243 : 0.215),
      0.085 * side,
      1.47,
      0.038,
      0.072,
      0.077,
      wind ? 0xff9933 : iron,
    )
  }
  if (!human && name === '黒騎士') {
    box(0.032, 0, 1.451, 0.487, 0.521, 0.318, iron)
    box(0.281, 0, 1.561, 0.037, 0.477, 0.073, 0x131117)
    box(0.289, 0, 1.487, 0.066, 0.077, 0.207, 0x6b6152)
    for (const j of [-1, 1]) {
      box(wind ? -0.141 : 0.011, 0.329 * j, 1.232, 0.489, 0.252, 0.228, 0x383841)
      box(wind ? -0.137 : 0.011, 0.329 * j, 1.233, 0.502, 0.269, 0.054, 0x887151)
    }
  } else if (human && gear) dress(a, gear, lean, box, rod)
  else if (armored) box(lean, 0, 1.548, 0.48, 0.48, 0.073, iron)
  if (off?.item === 'shield' || off?.item === 'buckler') {
    shield(off, raised, false, raised ? 0.46 : 0.09, box, rod)
  } else if (off?.item === 'torch') {
    const burnt = off.litUntil !== undefined && off.litUntil <= g.time
    rod(0.23, -0.34, 0.73, 0, 0, 0.46, 0.11, wood)
    box(0.23, -0.34, 1.18, 0.17, 0.17, 0.065, 0xcbb88c)
    // 従士の赤い肩掛けの前でも新品の黄色い布が見えるよう、上端まで巻く。
    box(0.23, -0.34, 1.245, 0.195, 0.195, 0.09, burnt ? iron : 0xd6492e)
    if (burnt) box(0.23, -0.34, 1.335, 0.16, 0.16, 0.059, 0xa0b6ba)
    else box(0.23, -0.34, 1.335, 0.214, 0.214, 0.115, 0xf0c466)
    if ((off.litUntil ?? 0) > g.time)
      fire(
        p,
        x + (0.23 * cx + 0.34 * cy) * scale,
        y + (0.23 * cy - 0.34 * cx) * scale,
        z + 0.075 + 1.45 * scale * crouch,
        human,
        off.id,
      )
  }
  if (load) {
    // 板と丸太を下から両手で支える。車輪は縁を持つ。
    imprint(
      p,
      load,
      x + reachLoad * cx,
      y + reachLoad * cy,
      z + 0.075 + (wheel ? 0.907 * crouch - load.bounds.top / 2 : 0.8 * crouch + 0.025),
      wheel ? heading : heading + Math.PI / 2,
    )
  } else if (pose && (hand === 'mallet' || hand === 'crudeMallet')) {
    const { x: u, y: v, z: w, dx, dy, rise } = pose
    rod(
      u - dx * 0.16,
      v - dy * 0.16,
      w - rise * 0.16,
      dx * 0.71,
      dy * 0.71,
      rise * 0.71,
      0.093,
      oak,
    )
    box(
      u + dx * 0.5,
      v + dy * 0.5,
      w + rise * 0.5 - 0.08,
      0.15,
      0.35,
      0.16,
      hand === 'mallet' ? 0xa0b6ba : wood,
    )
  } else if (pose) carry(pose, tilted ? tilted.rotate(rod) : rod, box, !!weapon?.loaded, p.seconds)
}
