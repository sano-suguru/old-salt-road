import { mottle, swell, type Field, type Ink, type Layer } from './sculpt.ts'
import { dyed, ember, glossy, slot } from './volume.ts'

// 人物は1/48 mの画素で彫る。
export const grain = 1 / 48
const scale = (c: number, v: number) =>
  (Math.min(255, ((c >> 16) & 255) * v) << 16) |
  (Math.min(255, ((c >> 8) & 255) * v) << 8) |
  Math.min(255, (c & 255) * v)
export const tint = (c: number, v: number, gloss = 0) => glossy(scale(c, v) || 1, gloss)

export const cloth = (v: number, gloss = 0) => glossy(dyed(slot.cloth, v), gloss)
export const trim = (v: number, gloss = 0) => glossy(dyed(slot.trim, v), gloss)
export const skin = (v: number, gloss = 1) => glossy(dyed(slot.skin, v), gloss)
export const hair = (v: number, gloss = 1) => glossy(dyed(slot.hair, v), gloss)

export const pit = tint(0x120a12, 1, 1)
export const gore = (v: number) => tint(0x4a1216, v, 6)
export const bone = (v: number) => tint(0x9c9076, v, 1)
export const hot = ember(0xff8a2c)
export const warm = ember(0xc83a10)
// 神の血を詰めた瓶。暗い所でも色が分かるように明るくする。
export const blood: Ink = (_x, y, z) => tint(0xb8450e, 1.35 + (z + Math.abs(y)) * 1.5, 5)

// 毛並みは下へ流し、毛先を明るくする。
export const fur =
  (v: number, seed = 1): Ink =>
  (x, y, z) => {
    const strand = mottle(Math.atan2(y, x) * 0.6, y * 1.4, z * 0.35, 34, seed)
    return tint(strand > 0.66 ? 0x594938 : strand < 0.3 ? 0x1c1612 : 0x33281f, v)
  }

// 生きた肌。むらを弱くし、鎧や布と面の静かさで分ける。
export const flesh: Ink = (x, y, z) => skin(0.98 + (mottle(x, y, z, 20, 7) - 0.5) * 0.12)

// 神の血が回った所に浮く血管。枝分かれした太い線を、肌にも袖の上にも透かす。
// 細い網にすると、画面に出る大きさでは点が散って見える。脈の合間は光を落とす。
export function veins(
  field: Field,
  seed: number,
  spread: number,
  lit: boolean,
  grow = 0.005,
): Layer {
  const dim = tint(0x8a3310, 1, 4),
    core = tint(0xc9621c, 1, 6)
  return {
    field: swell(field, grow),
    ink: (x, y, z, d) => {
      if (d > grow + 0.025) return 0
      const warp = (mottle(x, y, z, 11, seed) - 0.5) * 1.5
      const a = Math.abs(Math.sin(Math.atan2(y, x + 0.004) * 1.5 + z * 9 + warp * 2.2 + seed))
      const b = Math.abs(Math.sin((z * 1.1 + y * 0.9 - x * 0.6) * 17 + warp * 3 + seed * 2))
      const line = Math.min(a, b * 1.15 + 0.05)
      if (line > 0.12 + spread * 0.07) return 0
      return line < 0.05 + spread * 0.05 ? (lit ? hot : core) : lit ? warm : dim
    },
  }
}
