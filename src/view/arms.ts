import { lift, recovery as settle } from '../game/masonry'
import design from '../../data/design.json'
import type { Player, Actor } from '../game/model'
import { cream, dark, iron, oak, rock, wood } from './paint'

type Rod = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  width: number,
  dye: number,
) => void
type Box = (x: number, y: number, z: number, w: number, d: number, h: number, dye: number) => void
const steel = 0xd7dde1
const brass = 0xd99a43
const edge = 0xfffbe1

// 準備と戻りは2 tickで一コマ。掃引中は毎tickの接触位置と一致させる。
const poseTick = (elapsed: number) => 2 * Math.floor(Math.max(0, elapsed) / 2)
// 柄は両手の間隔を固定し、体が人の1.25倍でも斧の先を2.3 mに収める。
// 攻撃の前に右肩を引き、接触後は逆の肩から刃を下ろす。
export const knightScale = 1.25
// 斧の表示は最後の8 tickで加速する。命中する tick は戦闘処理が決める。
function axeSweep(a: Actor) {
  if (!a.windup) return 0
  const stroke = Math.max(0, (poseTick(30 - a.windup) - 22) / 8)
  return stroke ** 1.5
}

export function drawBack(a: Actor) {
  if (a.windup) return Math.min(1, poseTick(30 - a.windup) / 22) - axeSweep(a)
  return 0
}

function guardAxe(a: Actor) {
  const t = drawBack(a)
  const recovery = 1 - Math.min(1, poseTick(33 - (a.cooldown ?? 0)) / 32)
  const rest = a.cooldown ? recovery : axeSweep(a)
  const arcEdge = (50 * Math.PI) / 180
  const az = -0.362 * (1 - t - rest) - arcEdge * t + arcEdge * rest
  const raise = Math.sin(t * Math.PI)
  const tuck = Math.sin(rest * Math.PI)
  const x = 0.233 - 0.167 * t + 0.129 * raise + 0.097 * rest - 0.155 * tuck
  const y = 0.305 + 0.077 * t - 0.228 * rest - (a.windup ? -0.012 : 0.083) * tuck
  const z = 0.87 + 0.881 * t + 0.1 * rest
  const rise = 0.79 - 0.527 * t - 0.959 * rest
  const reach = Math.sqrt(1.36 ** 2 - rise ** 2)
  const dx = Math.cos(az) * reach,
    dy = Math.sin(az) * reach
  const left: [number, number, number] = [x + dx * 0.22, y + dy * 0.22, z + rise * 0.22]
  return { key: 'poleaxe', x, y, z, dx, dy, rise, left, guard: false, nocked: false }
}

// 構え、刃の有効区間、戻りを攻撃と同じ時計で読む。描画時刻で命中を進めない。
export function grip(a: Actor | Player, id: string) {
  if ('name' in a && a.name === '黒騎士' && id === 'poleaxe') return guardAxe(a)
  const key = id === 'crudeKnife' ? 'knife' : id === 'crudeStaff' ? 'staff' : id
  const spec = design.weapons.find((w) => w.id === key)
  const arc = ((spec?.arcDeg ?? 65) * Math.PI) / 180
  const active = a.combat?.swing
  const thrust = key === 'spear' || key === 'bill'
  const guard = 'job' in a && !!a.guard && !a.items.some((s) => s.slot === 'hand' && s.wear === 0)
  let az = guard ? -0.62 : 0.16,
    rise = guard ? 0.97 : 0.52
  let x = 0.21,
    y = 0.34,
    z = 0.96
  if ('job' in a && spec?.hands === 2 && spec.phasesS) {
    y = 0.092
    if (!guard) az = -0.089
  }
  const overhead = 'job' in a && !!a.windup && !!spec?.phasesS && !thrust && spec.hands === 2
  if (a.windup) {
    const duration = 'job' in a && spec?.phasesS ? Math.round(spec.phasesS[0]! * 30) : 0
    const t = duration
      ? Math.min(1, (poseTick(duration - a.windup) + 1) / Math.max(1, duration - 1))
      : 1
    az += ((thrust ? 0 : -arc / 2) - az) * t
    // 両手の柄はまず顔の前を通し、額より高く上げてから頭上に引く。
    rise += ((thrust ? 0.18 : overhead ? 0.319 : 0.83) - rise) * t
    if (overhead) {
      x += 0.16 * Math.sin(Math.PI * t) - 0.08 * t
      y += 0.222 * t
      z += 0.834 * t
    } else if (duration) {
      x += (thrust ? -0.14 : 0.037) * t
      y += (thrust ? 0.14 : 0.066) * t
      z += ((thrust ? 1.14 : 1.674) - z) * t
    } else {
      x = -0.12
      z = thrust ? 1.14 : 1.49
    }
  } else if (active && spec?.phasesS) {
    const elapsed = active.elapsed
    const recovering = elapsed >= active.duration
    const duration = Math.max(1, Math.round(spec.phasesS[2]! * 30))
    const recovery = recovering ? Math.min(1, poseTick(duration - (a.cooldown ?? 0)) / duration) : 0
    const sweep = ((elapsed - 0.5) / active.duration - 0.5) * arc
    az = sweep + (az - sweep) * recovery
    const reach = thrust ? 0.63 : 0.47
    x = reach * Math.cos(sweep) * (1 - recovery) + x * recovery
    y = (reach * Math.sin(sweep) + 0.061) * (1 - recovery) + y * recovery
    z = 1.14 - 0.18 * recovery
    rise = 0.051 + recovery * 0.47
  }
  if (key === 'javelin' && guard) {
    x = -0.21
    z = 1.53
    az = 0
    rise = 0.05
  }
  const bow = key === 'bow' || key === 'longbow'
  const cross = key === 'crossbow'
  if (bow || cross) {
    const stable = Math.round(
      (spec!.aimS! - ('job' in a && a.job === '弓兵' && bow ? 0.25 : 0)) * 30,
    )
    const draw = (a.combat?.aim ?? 0) >= stable ? 1 : poseTick(a.combat?.aim ?? 0) / stable
    x = guard ? (cross ? 0.08 : 0.392 - 0.353 * draw) : 0.22
    // 引き絞った指は右頬へ。矢の水平角を手の左右差で変えない。
    y = bow && guard ? 0.206 : 0.09
    z = guard ? (bow ? 1.436 : 1.29) : 0.93
  }
  if (key === 'sledge') {
    const winding = poseTick(lift - (a.windup ?? 0))
    const raised = a.windup ? Math.min(1, (lift - winding) / 5, (winding + 1) / 8) : 0
    const recoil =
      active && !a.windup ? Math.max(0, 1 - poseTick(settle - (a.cooldown ?? 0)) / settle) : 0
    x = 0.18 - 0.32 * raised + 0.25 * recoil
    y = 0.17
    z = 1 + 0.48 * raised
    az = -0.08
    rise = 0.55 + 0.45 * raised - 0.61 * recoil
  }
  const length = key === 'javelin' ? 1.48 : spec?.phasesS ? spec.rangeM : 1.3
  const reach = Math.max(0.36, length - (thrust ? 0.56 : 0.49))
  const dx = Math.cos(az) * reach,
    dy = Math.sin(az) * reach
  const support = spec?.hands === 2 || key === 'sledge'
  const span = Math.min(
    0.23,
    Math.max(0.07, ((overhead ? 0.531 : 0.73) - Math.hypot(x, y)) / reach),
  )
  const left: [number, number, number] | undefined =
    bow || cross
      ? [guard ? 0.6 : 0.47, cross || guard ? y : 0, z]
      : key === 'sling'
        ? [0.22, -0.33, 0.92]
        : support
          ? [x + dx * span, y + dy * span, z + rise * span]
          : undefined
  const nocked = bow && guard && a.items.some((s) => s.item === 'arrow')
  return { key, x, y, z, dx, dy, rise, left, guard, nocked }
}

// 右手を軸に武器と添え手を一緒に起こす。射角は実際の矢と同じ。
export function elevate(pose: ReturnType<typeof grip>, pitch: number) {
  const c = Math.cos(pitch),
    s = Math.sin(pitch)
  function at(x: number, z: number): [number, number] {
    return [
      pose.x + c * (x - pose.x) - s * (z - pose.z),
      pose.z + s * (x - pose.x) + c * (z - pose.z),
    ]
  }
  function rotate(rod: Rod): Rod {
    return (x, y, z, dx, dy, dz, width, color) => {
      const [u, h] = at(x, z)
      rod(u, y, h, c * dx - s * dz, dy, s * dx + c * dz, width, color)
    }
  }
  return { at, rotate }
}

export function carry(
  pose: ReturnType<typeof grip>,
  rod: Rod,
  box: Box,
  loaded: boolean,
  seconds: number,
) {
  const { key, x, y, z, dx, dy, rise, left, guard } = pose
  const length = Math.hypot(dx, dy),
    nx = -dy / length,
    ny = dx / length
  function along(t: number, u: number, width: number, color: number) {
    rod(
      x + dx * t,
      y + dy * t,
      z + rise * t,
      dx * (u - t),
      dy * (u - t),
      rise * (u - t),
      width,
      color,
    )
  }
  function cross(t: number, span: number, width: number, color: number) {
    rod(
      x + dx * t - nx * span,
      y + dy * t - ny * span,
      z + rise * t,
      2 * nx * span,
      2 * ny * span,
      0,
      width,
      color,
    )
  }
  const tip = x + dx,
    end = y + dy,
    h = z + rise
  switch (key) {
    case 'sword':
    case 'knife':
    case 'greatsword': {
      const heavy = key === 'greatsword',
        short = key === 'knife'
      const quillon = heavy ? 0.26 : short ? 0.12 : 0.15
      along(-0.14, quillon, 0.08, dark)
      cross(-0.14, 0.037, 0.104, brass)
      cross(quillon, short ? 0.1 : heavy ? 0.24 : 0.177, 0.085, brass)
      along(quillon, 0.88, heavy ? 0.176 : 0.12, steel)
      along(0.88, 1, 0.079, edge)
      break
    }
    case 'spear':
    case 'bill':
    case 'javelin': {
      along(key === 'javelin' ? -0.45 : -0.27, 0.82, 0.088, oak)
      along(0.74, 0.81, 0.116, dark)
      along(0.81, 0.91, 0.152, steel)
      along(0.91, 1, 0.082, edge)
      if (key === 'bill') {
        cross(0.87, 0.19, 0.12, steel)
        rod(
          tip - dx * 0.13 + nx * 0.19,
          end - dy * 0.13 + ny * 0.19,
          h - rise * 0.13,
          -dx * 0.14,
          -dy * 0.14,
          -rise * 0.14,
          0.102,
          edge,
        )
      }
      break
    }
    case 'axe':
    case 'poleaxe': {
      along(-0.18, 1, 0.113, oak)
      box(tip - 0.06 * dx, end - 0.06 * dy, h - 0.107, 0.196, 0.174, 0.21, iron)
      const width = key === 'poleaxe' ? 0.38 : 0.274
      rod(tip - 0.06 * dx, end - 0.06 * dy, h - 0.042, nx * width, ny * width, -0.078, 0.19, rock)
      rod(
        tip - 0.06 * dx + nx * width,
        end - 0.06 * dy + ny * width,
        h - 0.28,
        -0.04,
        0,
        0.39,
        0.107,
        edge,
      )
      if (key === 'poleaxe') along(1, 1.15, 0.082, steel)
      break
    }
    case 'mace':
      along(-0.14, 0.86, 0.1, dark)
      along(0.56, 0.76, 0.12, brass)
      for (let j = 0; j < 3; j++)
        cross(0.78 + 0.085 * j, j === 1 ? 0.185 : 0.132, 0.102, j === 1 ? steel : rock)
      break
    case 'sledge':
      along(-0.33, 1, 0.115, oak)
      along(0.65, 0.89, 0.14, iron)
      cross(0.94, 0.321, 0.235, rock)
      cross(0.94, 0.241, 0.257, iron)
      break
    case 'hammer':
      along(-0.14, 1, 0.104, wood)
      cross(0.94, 0.212, 0.18, steel)
      box(tip, end, h - 0.09, 0.126, 0.126, 0.184, iron)
      break
    case 'club':
      along(-0.21, 1, 0.11, oak)
      along(0.53, 0.98, 0.21, wood)
      along(0.81, 0.91, 0.232, dark)
      break
    case 'staff':
      along(-0.3, 1, 0.1, oak)
      along(-0.33, -0.27, 0.12, iron)
      along(0.93, 1, 0.12, dark)
      break
    case 'bow':
    case 'longbow': {
      const [gripX, gripY] = left!,
        span = key === 'bow' ? 0.62 : 0.87
      for (const sign of [-1, 1]) {
        rod(gripX, gripY, z, 0.021, 0, sign * span * 0.42, 0.086, wood)
        rod(gripX + 0.021, gripY, z + sign * span * 0.42, -0.201, 0, sign * span * 0.58, 0.069, oak)
        rod(
          gripX - 0.18,
          gripY,
          z + sign * span,
          x - gripX + 0.18,
          y - gripY,
          -sign * span,
          0.045,
          cream,
        )
      }
      if (pose.nocked) rod(x, y, z, 0.91, 0, 0, 0.064, cream)
      break
    }
    case 'crossbow': {
      const offset = x - (guard ? 0.08 : 0.22)
      rod(offset - 0.13, y, z, 1, 0, 0, 0.157, wood)
      for (const sign of [-1, 1]) {
        rod(offset + 0.76, y, z, -0.2, sign * 0.46, 0, 0.098, iron)
        rod(offset + 0.56, y + sign * 0.46, z, loaded ? -0.35 : 0, -sign * 0.46, 0, 0.053, cream)
      }
      if (loaded) rod(offset + 0.22, y, z + 0.1, 0.74, 0, 0, 0.075, steel)
      break
    }
    case 'sling': {
      const rotation = guard ? Math.floor(seconds * 15) * 0.91 : Math.PI
      const u = Math.sin(rotation) * 0.53,
        v = Math.cos(rotation) * 0.53
      for (const sign of [-1, 1]) rod(x, y + sign * 0.055, z, u, -sign * 0.055, v, 0.054, cream)
      box(x + u, y, z + v - 0.064, 0.17, 0.126, 0.124, dark)
      break
    }
  }
}
