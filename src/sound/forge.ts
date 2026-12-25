import { rng } from '../core/rng.ts'
import { pulse } from './heart.ts'
import { hueRate, paint, type HueName } from './hues.ts'
import { patch, patchBed, type Grain } from './patches.ts'
import type { BedName } from './samples.ts'
import { echo, type Room } from './space.ts'
import { rate, type Wave } from './synth.ts'

// 波形の注文。計算に数十ミリ秒かかるので、ゲーム中は別スレッドで作る。
export type Order =
  | { kind: 'patch'; name: Grain; take: number }
  | { kind: 'bed'; name: BedName }
  | { kind: 'beat'; stakes: number }
  | { kind: 'hue'; name: HueName }
  | { kind: 'echo'; name: Room; rate: number }
export type Made = { rate: number; waves: Wave[] }

export function forge(order: Order): Made {
  switch (order.kind) {
    case 'patch':
      return { rate, waves: [patch(order.name, order.take)] }
    case 'bed':
      return { rate, waves: [patchBed(order.name)] }
    case 'beat': {
      const { thump, iron, ground } = pulse(order.stakes)
      return { rate, waves: [thump, iron, ground] }
    }
    case 'hue':
      return { rate: hueRate, waves: paint(order.name) }
    case 'echo':
      return { rate: order.rate, waves: echo(order.name, order.rate, rng(29, order.name)) }
    default:
      return order satisfies never
  }
}
export const labelOf = (order: Order) =>
  order.kind === 'beat'
    ? 'beat:' + order.stakes
    : `${order.kind}:${order.name}${order.kind === 'patch' ? order.take : ''}`
