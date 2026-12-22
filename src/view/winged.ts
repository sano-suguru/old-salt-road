import type { Flight } from '../game/flight'
import type { Actor, Game } from '../game/model'
import { mat } from './palette'
import { type Paint, iron, cream, tone, tau, white } from './paint'

type Phase = Flight['phase']
const signs = [-1, 1]
const distant = new WeakSet<Actor>()
// 落下は直前に描画した姿からだけ補間し、地上の死体や回収物の位置は変えない。
const airborne = new WeakMap<Actor, { x: number; y: number; z: number; tick: number }>()
function phaseOf(a: Actor): Phase {
  if (a.hp <= 0) return 'land'
  const state = a.combat
  if (state?.flight) return state.flight.phase
  if (state?.special === 'climb') return 'climb'
  if (state?.special === 'dive' && a.windup) return 'warn'
  if (state?.dash) return 'dive'
  return a.z ? (a.moving ? 'cruise' : 'perch') : 'land'
}

// 遠方は八方位、四つの羽ばたき。境界を往復しても攻撃中は近景のまま。
function reduced(g: Game, a: Actor, phase: Phase) {
  if (
    a.hp <= 0 ||
    a.windup ||
    a.cooldown ||
    phase === 'warn' ||
    phase === 'dive' ||
    phase === 'climb' ||
    phase === 'rise' ||
    phase === 'glide'
  )
    return false
  const d = Math.hypot(g.player.x - a.x, g.player.y - a.y)
  if (d <= 18) distant.delete(a)
  if (d > 22) distant.add(a)
  return distant.has(a)
}
type Joint = [forward: number, side: number, height: number]
const wingCycle = [0, 0.8, 0.35, -0.7]
const shale = 0x879894,
  ivory = 0xe5d6aa,
  slate = 0x344344,
  scales = 0x336560,
  crest = 0xd1934d
function forecast(p: Paint, a: Actor, phase: Phase, large: boolean, progress: number) {
  const dash = a.combat?.dash
  const width = large ? 1 : 0.5
  if (phase === 'climb' || !(phase === 'warn' || phase === 'dive' || a.windup)) return
  const dx = Math.cos(a.angle),
    dy = Math.sin(a.angle)
  const distance = dash ?? 1
  const tx = a.x + distance * dx,
    ty = a.y + distance * dy
  const warn = 0xffdb75
  for (const s of signs) {
    p.rod(
      tx,
      ty,
      0.163,
      -0.31 * dx - 0.24 * s * dy,
      -0.31 * dy + 0.24 * s * dx,
      0,
      0.127,
      warn,
      mat.warning,
    )
    if (dash) {
      const midX = a.x + distance * dx * 0.5 - s * dy * width,
        midY = a.y + distance * dy * 0.5 + s * dx * width
      p.ground(midX, midY, 0.126, distance, 0.25, 0x76331e, 0, a.angle)
      p.ground(midX, midY, 0.14, distance, 0.122, warn, mat.warning, a.angle)
    }
  }
  p.ground(tx, ty, 0.136, 2 * width, 2 * width, warn, mat.ring)
  if (phase === 'warn' && dash) {
    const u = dash * progress
    p.ground(
      a.x + u * dx,
      a.y + u * dy,
      0.152,
      large ? 3.7 : 1.6,
      large ? 3.21 : 1.24,
      0x342420,
      mat.beastShadow,
      a.angle,
    )
  }
}

export function winged(
  p: Paint,
  g: Game,
  a: Actor,
  anchorX: number,
  anchorY: number,
  blood: boolean,
) {
  const dead = a.hp <= 0
  const large = a.name === 'ワイバーン'
  const phase = phaseOf(a),
    wind = phase === 'warn',
    dive = phase === 'dive',
    climb = phase === 'climb'
  const perched = phase === 'perch'
  const glide = phase === 'cruise' || phase === 'rise' || phase === 'glide'
  const rest = phase === 'land'
  const far = reduced(g, a, phase)
  const angle = far && glide ? (Math.round((a.angle * 8) / tau) * tau) / 8 : a.angle
  const c = Math.cos(angle),
    s = Math.sin(angle)
  let x = anchorX,
    y = anchorY,
    z = dead ? 0 : (a.z ?? 0)
  const previous = airborne.get(a)
  if (!dead && z > 0) {
    const position = previous ?? { x, y, z, tick: g.tick }
    position.x = x
    position.y = y
    position.z = z
    position.tick = g.tick
    if (!previous) airborne.set(a, position)
  } else if (dead && previous && a.diedAt !== undefined && g.tick - previous.tick <= 35) {
    const elapsed = (g.time - a.diedAt) / 24
    const fraction = Math.min(1, elapsed / Math.sqrt(previous.z / 4.905))
    x = previous.x + (anchorX - previous.x) * fraction
    y = previous.y + (anchorY - previous.y) * fraction
    z = previous.z * (1 - fraction * fraction)
    if (fraction === 1) airborne.delete(a)
  } else if (previous) airborne.delete(a)
  const struck = !dead && p.flash && !!a.hit
  const progress = wind ? Math.max(0, 1 - (a.windup ?? 0) / (large ? 48 : 27)) : 0
  const t = Math.floor(p.seconds * (wind || dive ? 15 : 10))
  const beat = far ? wingCycle[(t >> 1) % 4]! : Math.sin(t * 0.79)
  const breath = dead ? 0 : Math.sin(t * 0.32 + (a.id.charCodeAt(a.id.length - 1) || 0))
  // ワイバーンは翼を畳み、ガーゴイルは開く動きで降下を知らせる。
  let extension = 0
  if (dead) extension = 0.49
  else if (wind) extension = large ? 1 - progress * 0.86 : 0.21 + progress * 0.79
  else if (dive) extension = large ? 0.34 : 1
  else if (glide) extension = 1
  else if (rest && large) extension = Math.max(0.16, ((a.cooldown ?? 0) - 70) / 24)
  const height = dead ? 0.27 : large ? 1.09 : 0.78
  const base = z + 0.087
  // 腰の捻りと左右の肘を一つの足元に載せ、羽ばたきだけをコマ送りにする。
  function box(u: number, v: number, h: number, w: number, d: number, r: number, color: number) {
    p.box(x + c * u - s * v, y + s * u + c * v, base + h, w, d, r, color, mat.flat, angle)
  }
  function rod(
    u: number,
    v: number,
    h: number,
    du: number,
    dv: number,
    dh: number,
    w: number,
    color: number,
  ) {
    p.rod(
      x + c * u - s * v,
      y + s * u + c * v,
      base + h,
      c * du - s * dv,
      s * du + c * dv,
      dh,
      w,
      color,
    )
  }
  function panel(
    root: Joint,
    tip: Joint,
    side: number,
    chord: number,
    tilt: number,
    layer: number,
    tint: number,
  ) {
    const [u, v, h] = root,
      du = tip[0] - u,
      dv = (tip[1] - v) * side
    p.quad(
      x + c * u - s * v * side,
      y + s * u + c * v * side,
      base + h,
      -c * chord,
      -s * chord,
      tilt,
      c * du - s * dv,
      s * du + c * dv,
      tip[2] - h,
      tint,
      layer,
      1,
      1,
    )
  }
  if (!dead) {
    if (!perched && !climb && !(wind && a.combat?.dash))
      p.ground(
        x,
        y,
        0.09,
        large ? 5.58 : 1.8,
        large ? 1.84 + 7.13 * extension : 1.13 + 2.41 * extension,
        0x40372c,
        mat.beastShadow,
        angle,
      )
    forecast(p, a, phase, large, progress)
  } else if (z > 0)
    p.ground(x, y, 0.091, large ? 5.58 : 1.8, large ? 4.3 : 1.6, 0x40372c, mat.beastShadow, angle)
  else if (large && blood) p.ground(a.x, a.y, 0.088, 2.73, 1.78, 0x6a2a1f, mat.leaf, angle)

  const flap = glide ? beat : 0
  const accent = struck ? 0xcb5026 : large ? scales : shale
  if (large) {
    // 長い顎と胸骨から背の鱗を重ね、尾を細く曲げる。
    const feeding = !dead && !!a.combat?.feast
    const h = height + (glide ? flap * 0.084 : 0)
    const bite = feeding ? 0.39 + Math.max(0, Math.sin(t * 1.32)) * 0.35 : 0
    let hd = 1.49 + breath * 0.052
    if (dead) hd = 0.32
    else if (feeding) hd = bite
    else if (dive) hd = 0.74
    else if (glide) hd = 1.39
    else if (wind) hd = 1.76
    const snout = dead ? 2.02 : dive || glide ? 1.94 : 1.59
    const yaw = dead ? 0.47 : perched ? breath * 0.12 : 0
    box(-0.19, 0, h * 0.49, 1.63, 0.82, h * 0.69, accent)
    box(0.31, 0, h * 0.63, 0.82, 1.01, h * 0.61, tone(accent, 0.89))
    box(0.16, 0, h * 1.07, 0.94, 0.57, h * 0.26, tone(accent, 1.14))
    box(0.13, 0, h * 0.45, 0.94, 0.61, 0.26, 0xb28157)
    box(-0.79, 0, h * 0.58, 0.79, 0.73, h * 0.43, 0x29504c)
    rod(0.49, 0, h, snout - 0.67, yaw, hd - h, dead ? 0.31 : 0.55, accent)
    if (!dead)
      rod(0.52, 0, h * 1.19, snout - 0.67, yaw, hd - h * 1.19 + 0.18, 0.171, tone(accent, 1.29))
    rod(0.57, 0, h * 0.82, snout - 0.56, yaw, hd - h * 0.82 - 0.13, 0.28, crest)
    box(snout, yaw, hd - 0.16, 0.71, 0.59, dead ? 0.25 : 0.44, accent)
    if (!dead) box(snout + 0.13, yaw, hd + 0.21, 0.41, 0.43, 0.11, tone(accent, 1.21))
    box(snout + 0.41, yaw, hd - 0.131, 0.54, 0.38, 0.22, 0x244541)
    box(snout + 0.34, yaw, hd - (wind || bite > 0.51 ? 0.36 : 0.201), 0.55, 0.36, 0.091, crest)
    const curl = glide ? 0.42 * (far ? beat : Math.sin(t * 0.44)) : dead ? 0.23 : 0.77
    let tail: Joint = [-0.88, 0, h * 0.8]
    for (let j = 1; j <= 6; j++) {
      const q = j / 6
      const next: Joint = [
        -0.88 - q * (glide || dive ? 2.69 : 2.14),
        curl * q * q * 1.73,
        dead ? 0.11 : h * (0.81 - 0.53 * q) + (glide ? 0.38 * q : 0),
      ]
      rod(
        ...tail,
        next[0] - tail[0],
        next[1] - tail[1],
        next[2] - tail[2],
        0.51 - q * 0.39,
        j % 2 ? 0x264643 : accent,
      )
      tail = next
    }
    rod(...tail, -0.32, 0.18, 0.08, 0.187, crest)
    if (!far && !dead)
      for (let j = 0; j < 6; j++) {
        const u = 0.59 - j * 0.271
        const along = h * (j < 4 ? 1.29 : 1.14)
        rod(u, 0, along, -0.21, 0, 0.363 - 0.038 * j, 0.155, j < 3 ? ivory : crest)
      }
    for (const side of signs) {
      const leg = side * 0.39
      box(-0.39, leg, h * 0.42, 0.51, 0.32, dead ? 0.2 : 0.59, accent)
      const foot = dead ? -0.7 : glide ? -0.91 : dive ? 0.41 : -0.11
      rod(-0.41, leg, h * 0.66, foot + 0.41, side * 0.14, 0.124 - h * 0.66, 0.24, slate)
      if (!far) {
        for (const j of signs)
          rod(foot, leg + side * 0.14, 0.125, 0.31, 0.086 * j, -0.09, 0.093, ivory)
        if (!dead) {
          rod(snout + 0.17, yaw + side * 0.25, hd + 0.237, -0.42, side * 0.17, 0.045, 0.171, slate)
          box(
            snout + 0.19,
            yaw + side * 0.31,
            hd + 0.061,
            0.143,
            0.081,
            0.109,
            wind || dive ? 0xff6124 : 0xffbe34,
          )
          rod(snout + 0.14, yaw + side * 0.24, hd + 0.228, -0.71, side * 0.29, 0.46, 0.143, ivory)
          rod(snout + 0.5, yaw + side * 0.18, hd - 0.054, 0.06, 0, -0.171, 0.062, cream)
        }
      }
      const bend = dead ? (side === 1 ? 0.35 : 0.64) : extension
      const wrist: Joint = [
        0.69 + bend * 0.52,
        0.57 + bend * 1.32,
        dead ? 0.4 : h + 0.96 - bend * 0.47 + flap * 0.62,
      ]
      const tip: Joint = [
        -1.58 + bend * 1.84,
        0.78 + bend * 3.72,
        dead ? 0.16 : Math.max(0.39, 1.11 + flap * 1.46 + (wind ? progress : 0)),
      ]
      const shoulder: Joint = [0.79, 0.16, h * 1.19]
      const chord = 1.56 + 1.27 * bend,
        tilt = dead ? -0.11 : -0.63 + 0.23 * bend
      const color = dead ? 0x856d62 : struck ? 0xff6655 : flap < 0 ? 0xdfcebf : white
      panel(shoulder, wrist, side, chord, tilt, mat.arm, color)
      panel(wrist, tip, side, chord, tilt, mat.fan, color)
      if (!far) {
        rod(
          0.42,
          0.21 * side,
          shoulder[2],
          wrist[0] - 0.42 - chord * 0.1,
          (wrist[1] - 0.21) * side,
          wrist[2] - shoulder[2],
          0.16,
          slate,
        )
        rod(wrist[0] - 0.15, wrist[1] * side, wrist[2], 0.17, side * 0.18, 0.143, 0.103, ivory)
      }
    }
    return
  }

  // 石樋を抱く獣。伏せた顔の下でも喉だけは呼吸に合わせて膨らむ。
  const crown = dead ? 0.36 : perched ? 1.03 : wind ? 1.43 : 1.24
  box(-0.08, 0, height * 0.47, 0.59, 0.67, height * 0.73, accent)
  box(0, 0, height * 0.89, 0.63, 0.84, height * 0.49, tone(accent, 0.87))
  const head = dead ? 0.68 : perched ? 0.4 : 0.27
  box(head, 0, crown - 0.126, 0.51, 0.57, dead ? 0.22 : 0.39, accent)
  box(head + 0.28, 0, crown - 0.1, 0.31, 0.34, 0.182, slate)
  if (!dead) box(head + 0.12, 0, crown - 0.36, 0.37 + breath * 0.17, 0.32, 0.233, 0xbbb69e)
  for (const side of signs) {
    const reach = climb ? 0.42 : dive ? 0.73 : !dead && a.windup && !wind ? 0.67 : 0.36
    const claw = dead ? 0.07 : climb ? 1.37 + side * beat * 0.19 : dive ? 0.43 : 0.12
    box(-0.13, side * 0.29, 0.09, 0.33, 0.272, dead ? 0.2 : 0.49, accent)
    rod(
      0.13,
      side * 0.34,
      height * 1.2,
      reach - 0.13,
      side * 0.07,
      claw - height * 1.2,
      0.189,
      shale,
    )
    if (!far) {
      box(reach, side * 0.4, claw - 0.053, 0.27, 0.17, 0.16, 0xb8baac)
      for (const f of signs)
        rod(reach + 0.059, side * 0.41, claw, 0.169, f * 0.072, -0.11, 0.071, cream)
      if (!dead) {
        rod(head, side * 0.19, crown + 0.18, -0.23, side * 0.13, 0.33, 0.118, 0x5d7377)
        box(
          head + 0.251,
          side * 0.184,
          crown + 0.057,
          0.152,
          0.131,
          0.077,
          perched ? iron : 0xffb13f,
        )
        if (perched)
          for (let j = 0; j < 5; j++)
            box(
              0.23 + j * 0.093,
              side * (0.35 + Math.sin(j) * 0.13),
              0.009,
              0.068,
              0.078,
              0.039,
              ivory,
            )
      }
    }
    const shoulder: Joint = [0.12, 0.18, height * 1.26]
    const tip: Joint = [
      -0.64 + extension * 0.51,
      0.72 + extension * 1.13,
      dead ? 0.15 : 2.02 - extension * 0.66 + flap * 0.49,
    ]
    panel(
      shoulder,
      tip,
      side,
      1.17 + extension * 0.23,
      dead ? -0.1 : -0.57,
      mat.carving,
      dead ? 0x958b78 : white,
    )
  }
}
