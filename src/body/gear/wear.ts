import { once } from '../core/carvings.ts'
import { tint } from '../core/ink.ts'
import { mottle } from '../core/sculpt.ts'
import { bakeVolume, type Volume } from '../core/volume.ts'

// 使い込んで傷んだ道具。刃を欠けさせ、鉄に錆を、木に黒ずみを付ける。握りの近くは手で擦れるので残す。
export const battered = (key: string, v: Volume) =>
  once(`${key}/battered`, () => {
    const { w, d, h, unit, pivot, colors, normals } = v,
      ink = new Uint32Array(w * d * h)
    for (let i = 0; i < ink.length; i++) {
      const at = i * 4,
        which = colors[at + 3]!
      if (!which) continue
      const gloss = Math.round((normals[at + 3]! * 7) / 255)
      ink[i] =
        ((which === 255 ? 0 : which) | (gloss << 3)) * 0x1000000 +
        ((colors[at]! << 16) | (colors[at + 1]! << 8) | colors[at + 2]!)
    }
    const whole = ink.slice(),
      full = (x: number, y: number, z: number) =>
        x >= 0 && y >= 0 && z >= 0 && x < w && y < d && z < h && !!whole[x + (y + z * d) * w]
    for (let z = 0; z < h; z++)
      for (let y = 0; y < d; y++)
        for (let x = 0; x < w; x++) {
          const i = x + (y + z * d) * w,
            c = whole[i]!
          if (!c || (c >>> 24) & 7) continue
          const u = (x - pivot[0]) * unit,
            v0 = (y - pivot[1]) * unit,
            t = (z - pivot[2]) * unit
          if (Math.hypot(u, v0, t) < 0.13) continue
          const metal = c >>> 27 >= 3
          if (metal) {
            // 縁の画素を、所々まとめて落とす。
            const rim = +!full(x, y + 1, z) + +!full(x, y - 1, z) + +!full(x + 1, y, z)
            if (rim && mottle(u, 0, 0, 17, y * 2 > d ? 3 : 8) > 0.6) ink[i] = 0
            else if (mottle(u, v0, t, 34, 5) > 0.55) ink[i] = tint(0x53443a, 1, 2)
          } else if (mottle(u, v0, t, 20, 7) > 0.62) ink[i] = tint(c & 0xffffff, 0.55)
        }
    return bakeVolume(w, d, h, unit, pivot, ink)
  })
