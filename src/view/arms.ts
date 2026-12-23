import { poseTick } from './motion'
import { lift, recovery as settle } from '../game/masonry'
import { tempo } from '../game/combat'
import design from '../../data/design.json' with { type: 'json' }
import type { Player, Actor } from '../game/model'

// 両手の間隔を固定し、体が人の1.25倍でも斧の先を2.3 mに収める。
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
    } else if ('name' in a) {
      // 敵は構えの八割をかけて得物を引き上げ、残りは震えを止めて溜める。
      const whole = tempo(a.name)?.windup ?? a.windup
      const up = Math.min(1, poseTick(whole - a.windup) / (whole * 0.8))
      const e = up * up * (3 - 2 * up)
      az = 0.16 + ((thrust ? 0 : -arc / 2) - 0.16) * e
      rise = 0.52 + ((thrust ? 0.18 : 0.83) - 0.52) * e
      x = 0.21 - 0.33 * e
      z = 0.96 + ((thrust ? 1.14 : 1.56) - 0.96) * e
    }
  } else if ('name' in a && a.cooldown && spec) {
    // 振り下ろした勢いで反対の腰まで流れ、重そうに戻る。
    const since = poseTick((tempo(a.name)?.recovery ?? a.cooldown) - a.cooldown)
    const fall = Math.min(1, (since + 1) / 5)
    const back = Math.max(0, Math.min(1, (since - 9) / 18))
    const swept = thrust ? 0 : arc * (fall - 0.5)
    az = swept + (0.16 - swept) * back
    x = 0.42 + (0.21 - 0.42) * back
    y = (thrust ? 0.2 : 0.34 * Math.cos(swept) - 0.1) * (1 - back) + 0.34 * back
    z = 1.02 - 0.14 * fall + 0.08 * back
    rise = -0.25 + 0.77 * back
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
  return { at }
}
