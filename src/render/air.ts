import { frames, type Sprite } from './sprites.ts'

// 宙に浮く物の並び。奥の物から順に置く。
export const airStride = 16
export type Puff = {
  tint?: readonly [number, number, number]
  alpha?: number
  // 0は周りの光を受け、1は火のように自ら光り、2は視界に関係なく見せる。
  // 3は視界に関係なく見せ、周りの光を受ける。
  glow?: 0 | 1 | 2 | 3
  // 画面の画素で測ったずれ。
  dx?: number
  dy?: number
  // 奥行きの手前寄せ（m）。体や壁に埋もれるのを防ぐ。
  near?: number
  beat?: boolean
}
const white = [1, 1, 1] as const
export class Air {
  data = new Float32Array(512 * airStride)
  count = 0
  clear() {
    this.count = 0
  }
  private row(
    x: number,
    y: number,
    z: number,
    f: readonly [number, number, number, number],
    ox: number,
    oy: number,
    p: Puff,
  ) {
    if ((this.count + 1) * airStride > this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    const [r, g, b] = p.tint ?? white
    this.data.set(
      [
        x,
        y,
        z,
        p.near ?? 0.12,
        ...f,
        r,
        g,
        b,
        p.alpha ?? 1,
        ox + (p.dx ?? 0),
        oy + (p.dy ?? 0),
        p.glow ?? 0,
        p.beat ? 1 : 0,
      ],
      this.count++ * airStride,
    )
  }
  put(name: Sprite, pose: number, x: number, y: number, z: number, p: Puff = {}) {
    const list = frames[name],
      f = list[((Math.floor(pose) % list.length) + list.length) % list.length]!
    this.row(x, y, z, [f.x, f.y, f.w, f.h], f.ox, f.oy, p)
  }
  // 歩くと炎の先が後ろへなびく。横のずれを先ほど大きくする。
  flame(
    name: 'flame' | 'candle' | 'fire',
    pose: number,
    x: number,
    y: number,
    z: number,
    lean = 0,
    p: Puff = {},
  ) {
    const list = frames[name],
      f = list[((Math.floor(pose) % list.length) + list.length) % list.length]!
    const glow = { near: 0.2, ...p, glow: p.glow ?? 1 } as Puff
    if (Math.abs(lean) < 0.5) {
      this.row(x, y, z, [f.x, f.y, f.w, f.h], f.ox, f.oy, glow)
      return
    }
    const slice = 2
    for (let i = 0; i < f.h; i += slice) {
      const up = (f.h - i) / f.h
      this.row(
        x,
        y,
        z,
        [f.x, f.y + i, f.w, slice],
        f.ox + Math.round(lean * up * up),
        f.oy + i,
        glow,
      )
    }
  }
}
