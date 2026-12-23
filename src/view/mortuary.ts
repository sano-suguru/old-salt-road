import type { Game, Prop } from '../game/model'
import { hatchDoor, hatchFastened } from '../game/hatch'
import { type Paint, beam, cream, iron, wood } from './paint'
import { mat } from './palette'

const hemp = 0xdcb573,
  red = 0xbc4227,
  brass = 0xf9c558

// 西の戸枠の受け金具。視線のために木製ドアを低くしたときも床近くに綱口を残す。
export function hatchPin(p: Paint, b: Prop, low: boolean) {
  const x = b.x - b.w / 2 + 0.23,
    y = b.y - 0.32,
    h = low ? 0.23 : 1.04
  p.box(x - 0.12, y, 0, 0.32, 0.18, h, beam, mat.wood)
  p.box(x, y, h - 0.09, 0.24, 0.26, 0.13, iron)
  p.box(x, y, h + 0.035, 0.18, 0.18, 0.11, red)
  p.box(x, y, h + 0.14, 0.115, 0.115, 0.067, brass)
  if (hatchFastened(b)) p.rod(x, y - 0.105, h, 0, -0.24, -h + 0.025, 0.075, hemp)
}

// 横木で綱止めを押さえる。引き抜いた材は掛け台の脇に寝かせておく。
export function mortuaryBar(p: Paint, g: Game, b: Prop) {
  const x = b.x,
    y = b.y - 0.22
  const door = hatchDoor(g, b)
  const set = hatchFastened(door)
  const hook = x + 0.67
  p.box(x + 0.12, y, 0.035, 1.35, 0.43, 0.14, beam, mat.wood)
  for (const s of [-1, 1]) {
    const foot = x + 0.4 * s
    p.box(foot, y, 0.03, 0.21, 0.61, 0.48, wood, mat.wood)
    p.box(foot, y, 0.36, 0.24, 0.64, 0.135, iron)
    for (const end of [-1, 1]) p.box(foot, y + end * 0.235, 0.48, 0.18, 0.12, 0.19, iron)
  }
  const u = set ? x : x - 0.71,
    z = set ? 0.5 : 0.047,
    angle = set ? 0 : Math.PI / 2
  p.box(u, y, z, 1.31, 0.287, 0.25, 0xe6ae62, mat.wood, angle)
  for (const s of [-1, 1]) {
    const a = u + (set ? s * 0.41 : 0),
      c = y + (set ? 0 : s * 0.41)
    p.box(a, c, z - 0.006, 0.15, 0.299, 0.275, red, 0, angle)
    p.ground(a, c, z + 0.27, 0.102, 0.102, brass)
  }
  // 扉を開くと綱が張る。閉めると弛み、戸板がなくなると切れ端が垂れる。
  p.box(hook, y, 0.065, 0.19, 0.26, 0.96, beam, mat.wood)
  p.box(hook, y, 0.8, 0.26, 0.33, 0.21, iron)
  p.box(hook, y, 0.985, 0.197, 0.26, 0.129, red)
  p.box(hook, y, 1.1, 0.127, 0.178, 0.052, brass)
  p.rod(hook, y, 0.99, 0.05, 0.58, -0.36, 0.077, hemp)
  if (door?.hp) {
    const dip = door.open ? 0.75 : set ? 0.86 : 0.235
    const tip = set ? 0.81 : 0.52
    p.rod(hook, y, 0.99, -0.53, -0.06, dip - 0.99, 0.083, hemp)
    p.rod(hook - 0.53, y - 0.06, dip, -0.54, 0.06, tip - dip, 0.083, cream)
    p.box(x - 0.4, y, tip - 0.062, 0.14, 0.153, 0.111, brass)
  } else {
    p.rod(hook, y, 0.99, -0.15, -0.14, -0.48, 0.082, hemp)
    for (const s of [-1, 1])
      p.rod(hook - 0.15, y - 0.14, 0.51, s * 0.077, -0.084, -0.12, 0.042, cream)
  }
}
