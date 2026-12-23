import type { Pos, Prop } from '../game/model'
import { beam, cream, dark, iron, oak, wood, type Paint } from './paint'
import { mat } from './palette'

// 両面の彫り物。裏は板を回り込んで見る。浅瀬だけは渡守の白布を付けない。
type Cut = [number, number, number]
function carve(lines: string[]) {
  const runs: Cut[] = []
  for (const [v, row] of lines.entries()) {
    for (const part of row.matchAll(/#+/g)) runs.push([part.index, 6 - v, part[0].length])
  }
  return runs
}
const rope = carve([
  '.....#...',
  '....##...',
  '...###...',
  '..##.##..',
  '.##...##.',
  '..##.##..',
  '...###...',
])
const flame = carve([
  '....#....',
  '...##....',
  '...###.#.',
  '.#.#####.',
  '.###.###.',
  '.##...##.',
  '..#####..',
])
const wheel = carve([
  '..#####..',
  '.##.#.##.',
  '.#..#..#.',
  '.#######.',
  '.#..#..#.',
  '.##.#.##.',
  '..#####..',
])
const wheat = carve([
  '....#....',
  '.##.#.##.',
  '..##.##..',
  '....#....',
  '..#.#.#..',
  '...###...',
  '....#....',
])
const boat = carve([
  '....#....',
  '....##...',
  '....###..',
  '....####.',
  '....#....',
  '#########',
  '.#######.',
])

const mortar = carve([
  '......##.',
  '.....##..',
  '#########',
  '.#######.',
  '.#######.',
  '..#####..',
  '.#######.',
])

// 手前で顔や武器を遮るときは、地面の台と顔料を塗った横木だけを残す。
export function hidesBoard(p: Paint, b: Pos, who: Pos) {
  const u = b.x - who.x,
    v = b.y - who.y
  const front = u * p.sin + v * p.cos
  return (
    front > -0.3 && front < 2.8 && Math.abs(u * p.cos - v * p.sin) < 0.48 + 0.73 * Math.abs(p.cos)
  )
}

export function placard(p: Paint, b: Prop, player: Pos, attackers?: readonly Pos[]) {
  const { x } = b
  const ford = b.id === 'F-water-note'
  const y = b.y + (ford ? 0.074 : 0)
  const fire = b.id[0] === 'A'
  const cart = b.id[0] === 'E'
  const crop = b.id === 'D-lane-note'
  const nurse = b.id === 'D-resident-note'
  const sign = nurse ? mortar : crop ? wheat : ford ? rope : fire ? flame : cart ? wheel : boat
  const ochre = 0xffbd4d
  const base = nurse
    ? 0x3a3432
    : crop
      ? 0x224127
      : ford
        ? 0x2d4a51
        : fire
          ? 0x783729
          : cart
            ? 0x62472a
            : 0x275965
  const pigment = crop || ford || fire ? ochre : cream
  const side = Math.sign(p.cos)
  // 軒先は店番の肩と並ぶ。東へ少し寄せ、頭一つ低く据える。
  const size = ford ? 1 : 0.83
  const center = ford ? x : x + 0.087
  const z = ford ? 0.49 : 0.405
  p.ground(x, b.y, 0.025, 0.92, 0.59, 0x644527, mat.leaf)
  p.box(x, b.y, 0, 0.33, 0.34, 0.19, dark)
  p.box(x, b.y, 0.19, 0.23, 0.26, 0.14, wood)
  p.box(x, b.y, 0.28, 0.264, 0.29, 0.085, iron)
  if (hidesBoard(p, b, player) || attackers?.some((a) => hidesBoard(p, b, a))) {
    p.box(x, y, 0.35, 0.74, 0.17, 0.08, oak)
    p.box(x, y, 0.43, 0.42, 0.16, 0.034, pigment)
    return
  }
  p.box(x, b.y, 0.31, 0.186, 0.18, z - 0.24, wood, mat.wood)
  p.box(x, y, z - 0.09, 0.228, 0.2, 0.12, iron)
  p.box(center, y, z, 1.34 * size, 0.13, 1, beam, mat.wood)
  p.box(center, y, z - 0.02, 1.47 * size, 0.18, 0.11, oak)
  p.box(center, y, z + 0.075, 1.23 * size, 0.15, 0.855, base)
  p.box(center, y, z + 0.93, 1.45 * size, 0.21, 0.116, oak, mat.wood)
  p.box(center - 0.04, y, z + 1.045, 1.19 * size, 0.165, 0.062, wood)
  const face = (u: number, v: number, w: number, h: number, color: number) =>
    p.quad(center + u * size, y + side * 0.085, z + v, w * size, 0, 0, 0, 0, h, color)
  for (const sx of [-1, 1]) {
    for (const dz of [0.14, 0.77]) face(0.532 * sx - 0.043, dz, 0.086, 0.079, 0xb1b0a2)
  }
  const wet = ford || sign === boat
  if (wet) {
    for (const sx of [-1, 0, 1])
      face(-0.117 + sx * 0.33, 0.13 + Math.abs(sx) * 0.037, 0.245, 0.089, 0x7fd1d0)
  }
  for (const [u, v, n] of sign)
    face(
      (u - 4.5) * 0.109,
      (wet ? 0.245 : 0.13) + v * (wet ? 0.093 : 0.108),
      n * 0.109,
      wet ? 0.094 : 0.109,
      pigment,
    )
}
