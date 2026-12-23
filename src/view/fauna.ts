import { poseTick } from './motion'
import { gaitRate } from './footfalls'
import type { Actor, Game } from '../game/model'
import { shallows } from '../game/shore'
import { type Paint, dark, iron, tone, cream, beam, tau } from './paint'
import { mat } from './palette'

const sides = [-1, 1]
const brass = 0xeebf55,
  steel = 0xbecac4,
  coal = 0x242127,
  weed = 0x97bd4e
function shape(p: Paint, a: Actor, x: number, y: number) {
  const angle = a.angle,
    c = Math.cos(angle),
    s = Math.sin(angle)
  function box(u: number, v: number, h: number, w: number, d: number, r: number, color: number) {
    p.box(x + c * u - s * v, y + s * u + c * v, 0.075 + h, w, d, r, color, 0, angle)
  }
  function rod(
    u: number,
    v: number,
    h: number,
    du: number,
    dv: number,
    dz: number,
    w: number,
    color: number,
  ) {
    p.rod(
      x + c * u - s * v,
      y + s * u + c * v,
      0.075 + h,
      c * du - s * dv,
      s * du + c * dv,
      dz,
      w,
      color,
    )
  }
  function ground(u: number, v: number, h: number, w: number, d: number, color: number, m = 0) {
    p.ground(x + c * u - s * v, y + s * u + c * v, 0.075 + h, w, d, color, m, angle)
  }
  return { box, rod, ground }
}
type Shape = ReturnType<typeof shape>

// 同じ胸・腰・脚を持つ三頭。首から先と馬具、蹄の持ち上げ方だけを替える。
function mount({ box, rod }: Shape, a: Actor, t: number, far: boolean, hit: boolean) {
  const war = a.name === '首のない軍馬',
    wet = a.name === '水馬'
  const windup = a.windup ?? 0
  const ready = windup > 0,
    running = !!a.combat?.dash && !ready
  const swing = a.moving || running ? Math.sin(t * (running ? gaitRate.charge : gaitRate.walk)) : 0
  const lift = (running ? 0.145 : 0.054) * Math.abs(swing)
  const coat = hit ? 0xce5e39 : war ? 0x473436 : wet ? 0x3e6665 : 0xa75e3c
  const mane = wet ? 0x152d32 : war ? coal : 0x4f3527
  const h = 1.07 + lift
  box(0, 0, h - 0.237, 1.32, 0.563, 0.535, coat)
  box(0, 0, h + 0.211, 1.26, 0.458, 0.112, tone(coat, 1.1))
  for (const f of sides) {
    const shoulder = f * 0.521
    box(shoulder, 0, h - 0.28, 0.517, 0.632, 0.584, coat)
    box(shoulder, 0, h + 0.232, 0.416, 0.536, 0.136, tone(coat, 1.07))
    for (const j of sides) {
      const side = 0.194 * j
      const pawing = war && ready && f === 1 && j === 1
      // 1秒の攻撃予告中に右前脚を2回上げる。前に出す間は持ち上げ、後ろに引く間は接地する。
      const phase = pawing ? (poseTick(30 - windup) * tau) / 15 : 0
      const paw = pawing ? 0.5 - 0.5 * Math.cos(phase) : 0
      const stride = swing * j * f * (running ? 0.56 : 0.243) + paw * 0.501
      const z = pawing ? 0.32 * Math.max(0, Math.sin(phase)) : Math.max(0, stride * 0.37)
      const knee = shoulder + stride * 0.47 + (f === 1 ? 0.071 : -0.093) + (pawing ? z * 0.49 : 0)
      const kneeZ = 0.43 + (pawing ? z * 0.69 : 0)
      box(shoulder, side, h - 0.446, 0.264, 0.207, 0.409, tone(coat, 0.89))
      rod(shoulder, side, h - 0.376, knee - shoulder, 0, kneeZ - 0.01 - h + 0.376, 0.189, coat)
      rod(
        knee,
        side,
        kneeZ,
        shoulder + stride - knee,
        0,
        z + 0.1 - kneeZ,
        0.122,
        wet ? mane : 0x4b3630,
      )
      box(shoulder + stride + 0.035, side, z, 0.207, 0.174, 0.128, war ? steel : coal)
      if (!far)
        box(
          shoulder + stride,
          side,
          z + 0.109,
          0.142,
          0.129,
          0.107,
          war ? 0x89402c : wet ? 0x627e76 : 0xe4bb87,
        )
      if (pawing) {
        box(shoulder + stride + 0.073, side, z + 0.018, 0.192, 0.193, 0.093, cream)
        if (z > 0 || phase === 0) continue
        for (let i = 0; i < 4; i++)
          box(
            shoulder + stride - i * 0.113,
            side + i * 0.053,
            0.01 + Math.abs(Math.sin(i * 4 + phase)) * 0.127,
            0.09,
            0.094,
            0.06,
            0xc7a270,
          )
      }
    }
  }
  const swish = Math.sin(t * 0.34) * 0.136
  rod(-0.681, 0, h + 0.24, -0.324, swish, -0.259, 0.228, mane)
  rod(-0.995, swish, h, -0.055 - 0.237 * Math.abs(swing), swish, -0.626, 0.183, mane)
  if (!far) rod(-0.971, swish, h, -0.211, swish, -0.701, 0.089, wet ? 0x617976 : 0x694439)
  if (war) {
    // 暗い空洞を残す首当て、空の鐙、首に留まらず垂れる轡。
    box(0.63, 0, h + 0.165, 0.411, 0.54, 0.25, iron)
    box(0.63, 0, h + 0.406, 0.43, 0.553, 0.076, steel)
    box(0.63, 0, h + 0.481, 0.333, 0.407, 0.019, coal)
    box(-0.07, 0, h - 0.256, 0.824, 0.721, 0.598, 0x9b3529)
    box(-0.072, 0, h - 0.262, 0.84, 0.736, 0.067, brass)
    box(-0.073, 0, h + 0.314, 0.663, 0.614, 0.155, beam)
    for (const j of sides) {
      box(0.36 * j - 0.07, 0, h + 0.413, 0.092, 0.547, 0.125, dark)
      box(-0.09, 0.375 * j, h - 0.114, 0.085, 0.074, 0.492, coal)
      box(-0.09, 0.375 * j, h - 0.149, 0.208, 0.129, 0.068, steel)
      box(0.573, 0.33 * j, h - 0.077, 0.466, 0.099, 0.385, iron)
      box(0.71, 0.385 * j, h + 0.011, 0.148, 0.058, 0.162, brass)
      rod(0.676, 0.317 * j, h + 0.289, 0.239, 0.066 * j, -0.793, 0.069, beam)
      rod(0.915, 0.383 * j, h - 0.504, 0.092 + swing * 0.193, 0, -0.441, 0.065, steel)
    }
    rod(1.007 + swing * 0.193, -0.383, h - 0.945, 0, 0.766, 0, 0.079, steel)
    return
  }
  const biting = wet && (ready || (a.cooldown ?? 0) > 85)
  const bend = biting ? 0.503 : 0
  const reach = biting ? 0.23 : 0
  const brow = h + 0.806 + 0.056 * swing + 0.031 * Math.sin(t * 0.51) - bend
  const nose = 0.989 + reach
  if (wet) {
    // 鬣の濡れた縁。肩越しでも伏せた耳と背中が一塊にならないよう切れ目を作る。
    box(-0.497, 0, h + 0.362, 0.331, 0.121, 0.022, 0x749895)
    rod(0.439, 0, h + 0.383, nose - 0.705, 0, brow - h - 0.239, 0.093, 0x77988c)
  }
  rod(0.569, 0, h + 0.113, nose - 0.667, 0, brow - h - 0.197, 0.474, coat)
  rod(0.392, 0, h + 0.281, nose - 0.612, 0, brow - h - 0.232, 0.19, mane)
  for (let j = 0; j < 5; j++) {
    const q = j / 5
    const base = h + 0.31 + (brow - h - 0.257) * q
    rod(
      0.406 + (nose - 0.61) * q,
      0.118,
      base,
      -0.066,
      0.123,
      wet ? -0.39 : -0.216,
      0.102,
      wet && j === 2 ? 0x587e80 : mane,
    )
  }
  box(nose, 0, brow - 0.17, 0.436, 0.356, 0.401, coat)
  box(nose + 0.184, 0, brow - 0.283, 0.32, 0.288, 0.315, coat)
  box(nose + 0.33, 0, brow - 0.326, 0.22, 0.271, 0.186, wet ? 0x182e36 : 0x6e4939)
  for (const j of sides) {
    const short = !wet && j === 1
    const ear = biting ? -0.363 : 0.019
    const spread = j * (biting ? 0.15 : 0.061)
    const up = short ? 0.127 : biting ? 0.022 : 0.302
    rod(nose - 0.09, j * 0.121, brow + 0.155, ear, spread, up, wet ? 0.154 : 0.111, mane)
    if (wet)
      rod(
        nose - 0.09 + ear * 0.33,
        j * 0.121 + spread * 0.33,
        brow + 0.188 + up * 0.33,
        ear * 0.7,
        spread * 0.7,
        up * 0.7,
        0.101,
        0xadcdc2,
      )
    box(nose + 0.112, 0.177 * j, brow + 0.015, 0.091, 0.048, 0.079, wet ? cream : coal)
    if (wet) {
      rod(nose + 0.275, j * 0.112, brow - 0.307, 0.083, j * 0.126, -0.209, 0.115, weed)
      rod(
        nose + 0.358,
        j * 0.238,
        brow - 0.516,
        -0.186 - 0.066 * Math.sin(t * 0.49),
        j * 0.041,
        -0.186,
        0.104,
        weed,
      )
      rod(nose + 0.358, j * 0.238, brow - 0.51, 0.084, 0.154 * j, -0.193, 0.088, 0xc8d874)
      box(0.141, j * 0.286, h + 0.121, 0.407, 0.028, 0.065, 0x7c9b95)
      if (!far) rod(nose - 0.211, -0.151 * j, brow + 0.127, -0.153, -0.076 * j, -0.317, 0.1, mane)
    } else {
      rod(nose - 0.332, 0.217 * j, brow - 0.109, 0.211, 0.025 * j, -0.412, 0.08, beam)
      box(nose - 0.079, 0.241 * j, brow - 0.566, 0.191, 0.16, 0.183, brass)
      box(nose - 0.079, 0.241 * j, brow - 0.598, 0.251, 0.168, 0.066, cream)
      box(nose - 0.079, 0.241 * j, brow - 0.646, 0.083, 0.09, 0.078, iron)
      rod(nose + 0.022, 0.184 * j, brow + 0.171, 0.25, -0.04 * j, -0.391, 0.061, dark)
    }
  }
  if (wet) {
    box(nose + 0.26, 0, brow - (biting ? 0.49 : 0.385), 0.305, 0.228, 0.093, 0x293934)
    for (let j = 0; j < 3; j++)
      box(nose + 0.413, j * 0.075 - 0.075, brow - 0.373, 0.045, 0.041, 0.11, cream)
  } else {
    box(nose + 0.218, 0, brow - 0.083, 0.184, 0.103, 0.151, 0xd8ae7b)
    box(nose + 0.309, 0, brow - 0.207, 0.079, 0.316, 0.082, dark)
    box(nose + 0.309, 0, brow - 0.157, 0.08, 0.34, 0.043, brass)
  }
}

const scarf = 0xae522c
export const hunterTrim = scarf
function canine({ box, rod }: Shape, a: Actor, t: number, far: boolean, hit: boolean) {
  const wolf = a.name === '人狼'
  const coat = hit ? 0xb94733 : wolf ? 0x50484a : 0x785849
  const windup = a.windup ?? 0
  const attack = windup > 0 && !a.combat?.special
  const standing = wolf && (attack || a.combat?.special === 'shift' || a.combat?.special === 'open')
  const spring = attack && wolf ? 1 - windup / 18 : 0
  // 猟犬は攻撃直前に前脚を伸ばし、重心を後ろに移す。頭がプレイヤーと重なっても背中と首輪が動く。
  const crouch = attack && !wolf ? Math.sqrt(poseTick(14 - windup) / 12) : 0
  const gait = a.moving ? Math.sin(t * gaitRate.hound) : 0
  const strike = !a.windup && (a.cooldown ?? 0) > (wolf ? 20 : 28)
  const hips = (wolf ? 0.68 : 0.47) + 0.065 * Math.abs(gait) - 0.063 * crouch
  const shoulder = standing
    ? 0.878 + spring * 0.423
    : hips + (wolf ? 0.192 : 0.069) - 0.256 * crouch
  const chest = standing ? 0.021 : 0.325 - 0.141 * crouch
  const jaw = standing ? 0.363 : 0.662 + (strike ? (wolf ? 0.239 : 0.161) : 0) - 0.119 * crouch
  const nose = shoulder + (standing ? 0.482 : 0.16)
  const bone = 0xd1c4a1
  box(-0.323, 0, hips - 0.16, 0.411, 0.366, 0.374, coat)
  rod(-0.35, 0, hips, chest + 0.35, 0, shoulder - hips, wolf ? 0.49 : 0.347, coat)
  box(chest, 0, shoulder - 0.195, 0.429, wolf ? 0.499 : 0.349, wolf ? 0.532 : 0.414, coat)
  rod(chest, 0, shoulder, jaw - chest, 0, nose - shoulder, 0.304, coat)
  box(jaw, 0, nose - 0.133, 0.359, 0.327, 0.317, coat)
  box(jaw + 0.217, 0, nose - 0.095, 0.274, 0.199, 0.152, wolf ? 0xb2a28d : bone)
  box(jaw + 0.333, 0, nose - 0.033, 0.088, 0.186, 0.106, coal)
  box(jaw + 0.209, 0, nose - (attack ? 0.254 : 0.146), 0.277, 0.156, 0.066, dark)
  const tip = wolf ? 0.277 : -0.26
  rod(-0.462, 0, hips + 0.09, -0.318, 0.096, 0.062, wolf ? 0.2 : 0.079, coat)
  rod(
    -0.78,
    0.096,
    hips + 0.152,
    wolf ? -0.426 : -0.207,
    0.061 + gait * 0.102,
    tip,
    wolf ? 0.159 : 0.067,
    coat,
  )
  for (const j of sides) {
    const side = j * (wolf ? 0.195 : 0.135)
    rod(
      jaw - 0.087,
      0.098 * j,
      nose + 0.107,
      wolf ? -0.083 : -0.187 - 0.061 * crouch,
      (0.036 + 0.146 * crouch) * j,
      wolf ? 0.264 : 0.098 - 0.123 * crouch,
      0.102,
      coal,
    )
    box(jaw + 0.111, 0.164 * j, nose + 0.053, 0.096, 0.053, 0.076, attack ? cream : 0xe4ac56)
    if (!far) rod(jaw + 0.282, 0.071 * j, nose - 0.078, 0.027, 0, -0.106, 0.051, cream)
    if (!wolf && attack) {
      // 耳を外側に倒し、首輪の縁と牙が見えるようにする。
      rod(
        jaw - 0.075,
        j * 0.104,
        nose + 0.16,
        -0.23,
        j * (0.04 + 0.155 * crouch),
        0.089 - 0.115 * crouch,
        0.084,
        0xb69875,
      )
      rod(jaw + 0.011, j * 0.166, nose + 0.061, 0.186, j * 0.021, -0.175, 0.096, bone)
    }
    const paw = standing ? 0.56 : 0.311 - gait * j * 0.229 + (strike ? 0.245 : 0) + 0.23 * crouch
    const up = standing ? 0.904 + Math.max(0, j * spring) * 0.302 : Math.max(0, -gait * j * 0.154)
    const elbow = standing ? 0.143 : 0.282 - gait * j * 0.12
    const h = standing ? 0.714 : shoulder * 0.47
    rod(chest, side, shoulder, elbow - chest, 0, h - shoulder, wolf ? 0.197 : 0.117, coat)
    rod(elbow, side, h, paw - elbow, 0, up + 0.045 - h, wolf ? 0.134 : 0.084, coal)
    box(paw + 0.035, side, up, 0.177, 0.119, 0.109, coal)
    if (standing)
      for (let k = -1; k <= 1; k++)
        rod(paw + 0.09, side + k * 0.044, up + 0.083, 0.13, 0, -0.08, 0.044, bone)
    const heel = -0.371 + gait * j * 0.258
    rod(-0.313, side, hips, heel + 0.258, 0, 0.24 - hips, wolf ? 0.216 : 0.141, coat)
    rod(heel - 0.055, side, 0.27, 0.066, 0, -0.223, wolf ? 0.114 : 0.091, coal)
    box(heel + 0.039, side, 0.007, 0.163, 0.123, 0.099, coal)
    if (wolf) {
      for (let k = 0; k < 3; k++)
        rod(
          chest - k * 0.056,
          side,
          shoulder + 0.239,
          -0.173,
          j * 0.117,
          0.139 - k * 0.073,
          0.121,
          coal,
        )
      box(chest + 0.031, j * 0.243, shoulder + 0.161, 0.198, 0.1, 0.127, scarf)
    } else {
      // 鉄輪と肋骨は赤茶の革帯に重ならない位置に置く。
      const neck = chest + 0.125
      if (attack) {
        rod(neck + 0.086, 0, shoulder + 0.31, 0, j * 0.219, -0.06, 0.132, steel)
        rod(neck + 0.086, j * 0.219, shoulder + 0.25, 0.042, j * 0.057, -0.264, 0.109, 0xe3dfc3)
      }
      rod(neck, side, shoulder + 0.25, 0.057, j * 0.061, -0.316, 0.094, steel)
      box(neck + 0.059, side + j * 0.049, shoulder - 0.135, 0.127, 0.082, 0.132, iron)
      box(chest - 0.122, 0.176 * j, shoulder - 0.169, 0.107, 0.071, 0.398, beam)
      box(chest - 0.112, 0.213 * j, shoulder + 0.015, 0.087, 0.059, 0.105, brass)
      if (!far)
        for (let k = 0; k < 3; k++)
          rod(-0.161 + k * 0.098, 0.151 * j, hips + 0.13, -0.034, j * 0.032, -0.217, 0.056, bone)
    }
  }
  if (wolf) {
    box(chest + 0.093, 0, shoulder + 0.252, 0.171, 0.487, 0.107, scarf)
    rod(chest - 0.033, 0.168, shoulder + 0.253, -0.444, 0.197, -0.198, 0.113, scarf)
  } else box(chest + 0.127, 0, shoulder + 0.188, 0.139, 0.382, 0.084, steel)
}

function lizard({ box, rod }: Shape, a: Actor, t: number, far: boolean, hit: boolean) {
  const staring = !!a.combat?.stare
  const warn = a.combat?.special === 'gaze'
  const raised = staring ? 1 : warn ? 1 - (a.windup ?? 0) / 24 : 0
  const step = a.moving ? Math.sin(t * 1.07) : 0
  const skin = hit ? 0xbe493c : 0x617144
  const jaw = 1.012 - raised * 0.177,
    h = 0.43 + raised * 0.717
  box(0, 0, 0.139, 1.215, 0.51, 0.322, skin)
  box(-0.098, 0, 0.339, 0.758, 0.391, 0.19, 0x3f5534)
  rod(0.392, 0, 0.313, jaw - 0.389, 0, h - 0.298, 0.387, skin)
  box(jaw, 0, h - 0.14, 0.438, 0.517, 0.398, skin)
  box(jaw + 0.287, 0, h - 0.136, 0.336, 0.413, 0.192, 0x465439)
  box(jaw + 0.273, 0, h - (a.windup && !warn ? 0.297 : 0.199), 0.342, 0.352, 0.096, 0xb7a769)
  for (let j = 0; j < 5; j++)
    rod(
      0.54 - 0.204 * j,
      0,
      0.438,
      -0.109,
      0,
      0.291 - 0.033 * j,
      0.137,
      j < 2 ? 0xb5ac58 : 0x8a953d,
    )
  let u = -0.393,
    v = 0
  for (let k = 0; k < 7; k++) {
    const side = (0.313 + 0.141 * step) * Math.sin(k * 0.587) * Math.sin(k * 0.43)
    rod(
      u,
      v,
      0.319 - k * 0.029,
      -0.224,
      side - v,
      -0.029,
      0.364 - 0.042 * k,
      k % 2 ? 0x3c532f : skin,
    )
    u -= 0.224
    v = side
  }
  for (const j of sides) {
    for (const f of sides) {
      const paw = 0.408 * f + step * j * f * 0.135
      rod(0.361 * f, 0.167 * j, 0.296, 0.097 * f, 0.271 * j, -0.109, 0.168, skin)
      rod(0.458 * f, 0.438 * j, 0.194, paw - 0.458 * f, 0.11 * j, -0.133, 0.124, skin)
      if (!far)
        for (const k of sides) rod(paw, 0.542 * j, 0.059, 0.179, 0.076 * k, -0.026, 0.052, 0xd0b87d)
    }
    const eye = staring ? 0.229 : warn ? 0.071 + raised * 0.128 : 0.06
    box(jaw + 0.119, 0.227 * j, h + 0.051, 0.201, 0.135, eye, warn || staring ? 0xe0fbff : coal)
    rod(jaw - 0.107, 0.211 * j, h + 0.178, -0.152, 0.116 * j, 0.262, 0.094, 0x9ea45d)
    if (staring) box(jaw + 0.192, 0.301 * j, h + 0.1, 0.068, 0.042, 0.126, 0x6ba5a1)
  }
}
function rabbit({ box, rod }: Shape, t: number, a: Actor, flash: boolean) {
  // 点滅を切っても耳を伏せ、後ろ足を蹴り出す形を残す。
  const struck = !!a.hit
  const hop = struck ? 0.09 : a.moving ? Math.abs(Math.sin(t * 1.28)) * 0.161 : 0
  box(0, 0, 0.044 + hop, 0.311, 0.217, 0.217, flash ? 0xd05c40 : 0xb39773)
  box(0.142, 0, 0.146 + hop, 0.165, 0.144, 0.149, flash ? 0xe5936c : 0xc7b49b)
  box(-0.164, 0, 0.122 + hop, 0.118, 0.125, 0.107, cream)
  for (const j of sides) {
    rod(
      0.113,
      0.047 * j,
      0.258 + hop,
      struck ? -0.235 : -0.07,
      0.033 * j,
      struck ? 0.048 : 0.201,
      0.063,
      0xb08e7c,
    )
    box(0.195, 0.075 * j, 0.212 + hop, 0.039, 0.04, 0.045, coal)
    if (struck) rod(-0.098, 0.081 * j, hop + 0.092, -0.202, 0.044 * j, -0.12, 0.078, 0x8a6b54)
    else box(-0.063, 0.095 * j, hop, 0.187, 0.076, 0.084, 0x8a6b54)
  }
}

export function animal(
  p: Paint,
  g: Game,
  a: Actor,
  x: number,
  y: number,
  far: boolean,
  blood: boolean,
) {
  const rig = shape(p, a, x, y),
    { ground, box, rod } = rig
  const horse = a.name.includes('馬'),
    hare = a.name === '兎'
  const hit = p.flash && !!a.hit
  if (a.hp <= 0) {
    if (hare) {
      // 横臥。耳は地面に沿わせ、腹と尾を明るくして茂みでも狩りの跡が読めるようにする。
      if (blood) p.ground(a.x, a.y, 0.087, 0.49, 0.36, 0x63281e, mat.leaf, a.angle)
      box(-0.04, 0, 0.021, 0.32, 0.208, 0.148, 0x947056)
      box(-0.04, 0.081, 0.018, 0.307, 0.091, 0.09, 0xdac6a5)
      box(-0.219, 0, 0.04, 0.114, 0.127, 0.122, cream)
      box(0.164, 0.04, 0.025, 0.151, 0.152, 0.121, 0xc7b49b)
      for (const j of sides) {
        rod(0.139, -0.022, 0.093, -0.061 + 0.051 * j, -0.197, -0.043, 0.073, 0xb08e7c)
        rod(-0.095 * j, 0.088, 0.081, 0.079, 0.145, -0.047, 0.068, 0x8a6b54)
      }
      return
    }
    const length = horse ? 1.99 : 1.18,
      w = horse ? 0.71 : 0.482
    const coat = horse ? 0x453532 : a.name === 'バジリスク' ? 0x525f35 : 0x564742
    if (blood) p.ground(a.x, a.y, 0.087, length * 1.14, w * 1.53, 0x63281e, mat.leaf, a.angle)
    box(0, 0, 0.032, length, w, w * 0.51, coat)
    for (const f of sides)
      rod(length * f * 0.318, 0.022, w * 0.39, 0.126 * f, w, 0.028 - w * 0.39, w * 0.19, coal)
    if (a.name !== '首のない軍馬')
      box(length * 0.549, 0.094, 0.027, w * 0.79, w * 0.638, w * 0.484, coat)
    return
  }
  const t = Math.floor(p.seconds * (a.windup || a.combat?.dash ? 15 : far ? 5 : 10))
  if (
    a.name === '水馬' &&
    !a.windup &&
    !a.hit &&
    !a.cooldown &&
    g.time % 86400 >= 21600 &&
    g.time % 86400 < 68400 &&
    shallows(g, a)
  ) {
    // 水門の黒い枠に重なりやすい。昼も腰と肩にだけ濡れた筋を残す。
    const rise = 0.024 * Math.sin(t * 0.29)
    for (const j of sides) {
      const spread = 0.412 - rise * 2
      rod(-0.814, 0.138 * j, 0.021, 0.442, (spread - 0.138) * j, 0, 0.079, 0xa9c2ab)
      rod(0.118, spread * j, 0.029, 0.527, -0.129 * j, 0, 0.069, 0xa9c2ab)
    }
    box(0, 0, 0, 1.421, 0.513, 0.121 + rise, 0x1a322f)
    box(0.021, 0, 0.09 + rise, 1.085, 0.398, 0.106, 0x345552)
    for (const j of sides) {
      box(0.466 * j, 0, 0.18 + rise, 0.305, 0.301, 0.057, 0x42655f)
      box(0.453 * j, 0.048, 0.233 + rise, 0.279, 0.093, 0.026, 0x91b5a8)
    }
    return
  }
  const size = hare ? 0.53 : horse ? 2.411 : 1.59
  ground(0.08, 0, 0.012, size, size * 0.416, 0x4a3c2d, mat.leaf)
  if (hare) rabbit(rig, t, a, hit)
  else if (horse) mount(rig, a, t, far, hit)
  else if (a.name === 'バジリスク') lizard(rig, a, t, far, hit)
  else canine(rig, a, t, far, hit)
}

const surfaced = new WeakMap<Actor, number>()
// 水面の綱だけ → 綱を張る → 泥から手が出る。攻撃中は必ず全身を見せる。
export function towline(p: Paint, g: Game, a: Actor, x: number, y: number) {
  const { box, rod } = shape(p, a, x, y)
  const ford = shallows(g, a)
  const awake = !ford || !!(a.windup || a.cooldown || a.hit || a.search)
  if (!awake) surfaced.set(a, g.tick)
  const ticks = g.tick - (surfaced.get(a) ?? -100)
  const under = ford && !a.windup && !a.cooldown && !a.hit && (!awake || ticks < 13)
  const pull = under ? (awake ? ticks / 13 : 0) : 1
  const h = under ? 0.019 + pull * 0.13 : 0
  const line = 0xe4bc76
  const target = a.windup && ford ? 1.28 : 0.79
  const tip = under ? 0.16 + pull * 0.544 : target
  const loop = under ? 0.884 - 0.285 * pull : 0.649
  // 麻縄を発光する警戒線と混同させない。水面の照度に従う撚り糸で輪を作る。
  const width = loop * 0.52,
    depth = 0.351 - 0.171 * pull
  let offsetX = width,
    offsetY = 0
  for (let i = 1; i <= 14; i++) {
    const theta = (i * tau) / 14,
      du = width * Math.cos(theta),
      dv = depth * Math.sin(theta)
    rod(
      tip + offsetX,
      0.09 + offsetY,
      h + 0.018,
      du - offsetX,
      dv - offsetY,
      0,
      0.131,
      i % 3 ? line : 0x92532c,
    )
    offsetX = du
    offsetY = dv
  }
  box(tip - loop * 0.446, 0.091, h + 0.008, 0.193, 0.189, 0.113, 0x906332)
  if (under) {
    rod(tip - loop * 0.39, 0.086, h + 0.032, -0.356, 0.195, -0.084, 0.114, line)
    if (ticks > 5) {
      box(0.027, 0.25, 0.008, 0.192, 0.168, pull * 0.31, 0x919278)
      for (let j = 0; j < 3; j++)
        rod(0.055 + j * 0.058, 0.241, pull * 0.24, 0.09, 0, 0.16, 0.074, 0xbac4a1)
    }
    return true
  }
  const u = a.windup ? 0.01 : 0.61,
    v = 0.33,
    w = a.windup ? 1.6 : 1.08
  rod(u, v, w, 0.316, 0.021, -0.318, 0.078, line)
  rod(
    u + 0.316,
    v + 0.021,
    w - 0.318,
    tip - loop * 0.39 - u - 0.316,
    -0.261,
    0.394 - w,
    0.069,
    line,
  )
  for (let j = 0; j < 3; j++) rod(-0.201, -0.203, 0.763 + j * 0.113, 0.451, 0, -0.177, 0.072, line)
  return false
}
