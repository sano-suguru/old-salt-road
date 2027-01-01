import { bearing } from '../art/bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../art/grain.ts'
import { special, steps, tone } from '../art/tones.ts'
import type { Land } from './land.ts'
import { kinds, soil } from './soil.ts'

// 地面の表面。8 m四方を1/24 mの升に刻み、色、向き、起伏、材を決める。
export const plot = 8
export const cells = plot * 24
// 起伏の1目盛り（m）。
export const bump = 1 / 96
// 岩壁の種類。0は地面。
export const walls = { none: 0, rock: 1, block: 2, flesh: 3, bone: 4, timber: 5, dirt: 6 } as const
export type Wall = keyof typeof walls
type Turf = {
  // 1升4バイト: 色、向き、起伏、材と色違い（下位3ビットが岩壁の種類、上位5ビットが色違い）
  data: Uint8Array
  // いちばん高い起伏（m）
  tall: number
}
// 地下の空洞。d は岩までの距離で、空いている所が負。
export type Hole = {
  look: number
  wall: Wall
  tall: number
  open: (x: number, y: number) => number
  paint: (x: number, y: number, w: Float32Array) => void
  wallRange?: (x: number, y: number) => number
  wallAt?: (x: number, y: number) => Wall
}
type Cell = { t: number; s: number; z: number; flat: boolean }
const out: Cell = { t: 0, s: 0, z: 0, flat: false }
const set = (t: number, s: number, z: number, flat = false) => {
  out.t = t
  out.s = s
  out.z = z
  out.flat = flat
}
// 石の並び。いちばん近い石までの距離と、次の石との差、石の番号を返す。
const stone = { first: 0, edge: 0, id: 0 }
function pave(x: number, y: number, w: number, h: number, loose: number) {
  const cu = Math.floor(x / w),
    cv = Math.floor(y / h)
  let first = 9,
    second = 9,
    a = 0,
    b = 0
  for (let q = -1; q < 2; q++)
    for (let p = -1; p < 2; p++) {
      const u = cu + p,
        v = cv + q
      const e = (u + 0.5 + (chance(u, v, 1) - 0.5) * loose) * w - x,
        f = (v + 0.5 + (chance(u, v, 2) - 0.5) * loose) * h - y
      const d = Math.hypot(e, (f * w) / h / 1.1)
      if (d < first) {
        second = first
        first = d
        a = u
        b = v
      } else if (d < second) second = d
    }
  stone.first = first
  stone.edge = second - first
  stone.id = chance(a, b, 5)
}
// 草の葉。升ごとに立つかを決め、立てば高さを足す。
function blade(
  i: number,
  j: number,
  x: number,
  y: number,
  thick: number,
  tall: number,
  hue: 0 | 1 | 2 | 3,
) {
  // 株の中心でも生えない升は、周囲9株までの距離を求めずに済む。
  const roll = chance(i, j, 9000)
  if (roll > 0.85) return false
  const clump = cloud(x * 0.9, y * 0.9, 12) * 0.7 + cloud(x * 3.1, y * 3.1, 17) * 0.45
  const density = clamp((clump + thick - 0.95) * 1.7, 0, 0.85)
  if (roll > density) return false
  // 株の中心ほど高く密に生え、縁は低くまばらになる。
  const u = Math.floor(x / 0.34),
    v = Math.floor(y / 0.34)
  let near = 9,
    tuft = 0
  for (let q = -1; q < 2; q++)
    for (let p = -1; p < 2; p++) {
      const a = u + p,
        b = v + q
      const d = Math.hypot(
        (a + 0.2 + 0.6 * chance(a, b, 9010)) * 0.34 - x,
        (b + 0.2 + 0.6 * chance(a, b, 9011)) * 0.34 - y,
      )
      if (d < near) {
        near = d
        tuft = chance(a, b, 9012)
      }
    }
  const core = clamp(1 - near / (0.13 + 0.11 * tuft))
  if (roll > density * (0.16 + 0.84 * core)) return false
  const h =
    0.03 +
    tall *
      (0.2 + 0.8 * core) *
      (0.35 + 0.65 * chance(i, j, 9001)) *
      (0.55 + 0.6 * tuft) *
      clamp(clump + thick * 0.5, 0.2, 1)
  const dry = hue === 1 || (hue === 0 && grain(x * 0.8, y * 0.8, 31) + (tuft - 0.5) * 0.3 > 0.66)
  const lit = 0.24 + 0.42 * clamp(h / Math.max(0.1, tall)) + (chance(i, j, 77) - 0.5) * 0.14
  set(
    dry ? tone.hay : hue === 2 ? tone.ivy : hue === 3 ? tone.russet : tone.moss,
    lit * (dry ? 0.82 : hue === 3 ? 0.62 : 1),
    out.z + h,
    true,
  )
  return true
}
// 地面に近い小さな花。花びら四枚と芯を同じ高さに寝かせ、柱のように立たせない。
function bloom(x: number, y: number, base: number) {
  const size = 0.24,
    u = Math.floor(x / size),
    v = Math.floor(y / size)
  for (let q = -1; q < 2; q++)
    for (let p = -1; p < 2; p++) {
      const a = u + p,
        b = v + q,
        cx = (a + 0.15 + 0.7 * chance(a, b, 311)) * size,
        cy = (b + 0.15 + 0.7 * chance(a, b, 312)) * size
      const thick = cloud(cx * 0.55, cy * 0.55, 55) * 0.75 + cloud(cx * 1.9, cy * 1.9, 56) * 0.4
      if (chance(a, b, 313) > (thick - 0.46) * 2.6) continue
      const turn = chance(a, b, 314) * 1.57,
        dx = x - cx,
        dy = y - cy,
        e = Math.abs(dx * Math.cos(turn) + dy * Math.sin(turn)),
        f = Math.abs(dy * Math.cos(turn) - dx * Math.sin(turn)),
        far = Math.hypot(e, f),
        big = 0.055 + 0.035 * chance(a, b, 315)
      if (far > big || Math.min(e, f) > 0.03) continue
      const z = base + 0.05 + 0.05 * chance(a, b, 316)
      if (far < 0.022) set(tone.hay, 0.5, z, true)
      else
        set(
          chance(a, b, 317) < 0.16 ? tone.cloth : tone.linen,
          0.56 + 0.26 * chance(a, b, 318) - 1.6 * far,
          z,
          true,
        )
      return
    }
}
const leaf = (x: number, y: number, thick: number) => {
  const u = Math.floor(x / 0.15),
    v = Math.floor(y / 0.15)
  for (let q = -1; q < 2; q++)
    for (let p = -1; p < 2; p++) {
      const a = u + p,
        b = v + q
      if (chance(a, b, 300) > thick) continue
      const turn = chance(a, b, 303) * 3.14,
        dx = x - (a + chance(a, b, 304)) * 0.15,
        dy = y - (b + chance(a, b, 305)) * 0.15
      const e = dx * Math.cos(turn) + dy * Math.sin(turn),
        f = -dx * Math.sin(turn) + dy * Math.cos(turn)
      if ((e / 0.075) ** 2 + (f / 0.045) ** 2 > 1) continue
      const hue = chance(a, b, 301)
      set(
        hue < 0.45 ? tone.russet : hue < 0.8 ? tone.clay : tone.hay,
        0.24 + 0.32 * chance(a, b, 302) + (f > 0 ? 0.08 : 0),
        out.z + 0.03,
        true,
      )
      return
    }
}
// 材ごとの描き分け。swell はゆるい起伏、low は低さ（水の溜まりやすさ）。
function dress(
  kind: number,
  i: number,
  j: number,
  x: number,
  y: number,
  second: number,
  open: boolean,
) {
  const swell = (cloud(x * 0.35, y * 0.35, 0) - 0.5) * 0.1
  const fine = cloud(x * 3, y * 3, 1),
    broad = cloud(x * 0.7, y * 0.7, 21)
  switch (kind) {
    case soil.cobble: {
      pave(x, y, 0.46, 0.36, 0.55)
      const { edge, id } = stone,
        patch = cloud(x * 0.7, y * 0.7, 8)
      if (patch > 0.64 && id > 0.3) {
        set(tone.earth, 0.3 + fine * 0.22 + (broad - 0.5) * 0.24, swell - 0.05 + (fine - 0.5) * 0.1)
        if (patch > 0.68) blade(i, j, x, y, 0.35, 0.16, 0)
      } else {
        const worn = step(0.5, 0.72, cloud(x * 0.55, y * 0.8, 90))
        const t = id > 0.9 ? tone.sandstone : id < 0.3 ? tone.stone : tone.cobble
        const joint = edge < 0.04
        set(
          joint && cloud(x * 0.6 + 5, y * 0.6, 33) > 0.6 ? tone.moss : t,
          (joint ? 0.24 + worn * 0.14 : 0.4 + (id - 0.5) * 0.1 - (t === tone.stone ? 0.07 : 0)) +
            (chance(i, j, 41) - 0.5) * 0.07,
          swell - 0.06 + 0.045 * step(0.01, 0.08, edge) * (1 - worn * 0.8) + (id - 0.5) * 0.02,
        )
      }
      puddle(x, y, swell, 0.62)
      leaf(x, y, 0.006 + 0.09 * step(0.52, 0.74, cloud(x * 0.42 + 11, y * 0.42, 70)))
      return
    }
    case soil.tile: {
      // 大きな敷石。割れと欠けは塊で付ける。
      const row = Math.floor(y / 0.62),
        u = x / 0.78 + (row & 1) * 0.5 + chance(row, 3, 3) * 0.3,
        col = Math.floor(u),
        id = chance(col, row, 6)
      const a = fract(u) * 0.78,
        b = fract(y / 0.62) * 0.62,
        rim = Math.min(a, 0.78 - a, b, 0.62 - b)
      const gone = cloud(x * 0.5, y * 0.5, 64) > 0.68 && id > 0.35
      if (gone) set(tone.earth, 0.26 + fine * 0.24, swell - 0.07 + fine * 0.05)
      else {
        const crack = Math.abs(grain(x * 1.7 + id * 40, y * 1.7, 5) - 0.5) < 0.012 && id > 0.6
        set(
          id > 0.82 ? tone.sandstone : id < 0.25 ? tone.cobble : tone.stone,
          rim < 0.03 || crack ? 0.18 : 0.36 + id * 0.12 + (broad - 0.5) * 0.16,
          swell * 0.4 - 0.03 + (rim < 0.03 ? -0.03 : (id - 0.5) * 0.03),
        )
      }
      return
    }
    case soil.mud: {
      const rut = cloud(x * 0.9, y * 0.35, 51)
      set(
        tone.mire,
        0.3 + fine * 0.26 + (broad - 0.5) * 0.3,
        swell - 0.07 + (fine - 0.5) * 0.12 - 0.08 * step(0.55, 0.7, rut),
      )
      puddle(x, y, swell, 0.58)
      return
    }
    case soil.rock: {
      // 大きな岩の面が、不ぞろいな段と割れ目で細かく分かれる。
      pave(x + 2.2 * broad + 0.5 * fine, y + 0.7 * fine, 1.9, 1.3, 0.9)
      const slab = stone.id,
        gap = stone.edge
      pave(x * 1.1 + slab * 7 + 0.3 * fine, y + 0.9 * broad, 0.62, 0.4, 0.95)
      const { edge, id } = stone
      const split = slab > 0.4 && edge < 0.03,
        joint = gap < 0.045
      const shelf = Math.floor(cloud(x * 0.9 + slab * 5, y * 0.9, 44) * 5) / 5
      set(
        slab > 0.95 ? tone.cobble : tone.stone,
        (joint ? 0.16 : split ? 0.24 : 0.33 + (slab - 0.5) * 0.08 + (id - 0.5) * 0.13) +
          (shelf - 0.5) * 0.12 +
          (fine - 0.5) * 0.18 +
          (chance(i, j, 41) - 0.5) * 0.06,
        swell +
          (slab - 0.5) * 0.08 +
          (shelf - 0.5) * 0.07 +
          0.05 * step(0, 0.16, gap) +
          0.018 * step(0, 0.08, edge) +
          (fine - 0.5) * 0.05,
      )
      // 苔は割れ目から広がり、厚みを持って石にかぶさる。
      const lichen =
        cloud(x * 0.8, y * 0.8, 73) * 0.72 + fine * 0.3 + (joint ? 0.16 : split ? 0.07 : 0)
      if (lichen > 0.63)
        set(
          tone.moss,
          0.14 + 0.24 * fine + 0.32 * clamp((lichen - 0.63) * 2) + (chance(i, j, 42) - 0.5) * 0.12,
          out.z + 0.015 + 0.16 * clamp((lichen - 0.63) * 2.4) + chance(i >> 1, j >> 1, 43) * 0.012,
        )
      if (joint || lichen > 0.7) blade(i, j, x, y, 0.2, 0.18, 0)
      return
    }
    case soil.sand:
      set(
        tone.sandstone,
        0.4 +
          0.12 * Math.sin(y * 9 + 5 * broad + x * 1.4) * step(0.3, 0.6, broad) +
          (fine - 0.5) * 0.2,
        swell + (fine - 0.5) * 0.05,
      )
      if (chance(i >> 1, j >> 1, 19) < 0.004) set(tone.drift, 0.5, swell + 0.04)
      return
    case soil.ash:
      // 温かい灰の中に、白く焼けた所を薄く重ねる。
      set(
        broad * 0.55 + fine * 0.45 > 0.68 ? tone.pallor : tone.drift,
        0.24 + (broad - 0.5) * 0.4 + (fine - 0.5) * 0.24,
        swell - 0.03 + (fine - 0.5) * 0.09,
      )
      if (chance(i >> 1, j >> 2, 23) < 0.02) set(tone.timber, 0.08, swell + 0.04)
      return
    case soil.flesh: {
      // 折り重なった筋の間に、薄い膜と細い血の筋が通る。
      const fold = cloud(x * 0.8 + 2 * broad, y * 0.8, 11),
        line = grain(x * 1.1 + fold * 5, y * 6 + fold * 9, 3)
      const vein = Math.abs(cloud(x * 0.55, y * 0.55, 80) - 0.5)
      set(
        line > 0.78 ? tone.pallor : tone.flesh,
        0.18 + line * 0.3 + (fold - 0.5) * 0.5,
        swell + (fold - 0.5) * 0.2 + line * 0.03,
      )
      if (vein < 0.007) ooze(x, y, swell + (fold - 0.5) * 0.2 - 0.03)
      return
    }
    case soil.bone: {
      // 骨の繊維は一つの向きに走り、薄い層になって剥がれる。孔は寄り集まり、低い所には土が溜まる。
      const u = x * 0.82 + y * 0.57 + (broad - 0.5) * 0.6,
        v = y * 0.82 - x * 0.57 + (broad - 0.5) * 0.9
      const layer = cloud(u * 0.32, v * 0.85, 7) * 5,
        shelf = Math.floor(layer) / 5,
        lip = layer - Math.floor(layer),
        fibre = grain(u * 0.9, v * 9, 40),
        age = cloud(x * 0.5, y * 0.5, 41)
      const crack = rift(u * 0.5, v * 1.1, 42)
      pave(x, y, 0.17, 0.14, 0.95)
      const pore = stone.first < 0.052 * step(0.5, 0.66, cloud(x * 0.62, y * 0.62, 43)) * stone.id
      const z = swell * 1.4 + (shelf - 0.5) * 0.3 + fibre * 0.012
      const soilAt = shelf * 0.5 + (fine - 0.5) * 0.5 + 0.12 * lip
      if (
        soilAt < 0.08 ||
        (open && second < 1.9 + (fine - 0.5) * 2.6 + (chance(i, j, 45) - 0.5) * 0.7)
      ) {
        const green = cloud(x * 0.9 + 4, y * 0.9, 9) > 0.56
        set(green ? tone.moss : tone.earth, 0.22 + fine * 0.26, z - 0.02 + (fine - 0.5) * 0.06)
        if (green) blade(i, j, x, y, 0.2, 0.16, 0)
        return
      }
      if (crack < 0.035 || pore) {
        set(tone.bone, pore ? 0.12 : 0.08, z - 0.07)
        return
      }
      set(
        tone.bone,
        (open ? 0.3 : 0.17) +
          0.2 * shelf +
          0.13 * (fibre - 0.5) +
          0.16 * (age - 0.5) +
          (lip < 0.07 ? -0.12 : lip < 0.16 ? 0.1 : 0) +
          (chance(i, j, 41) - 0.5) * 0.05,
        z,
      )
      return
    }
    case soil.straw: {
      const turn = Math.floor(cloud(x * 0.9, y * 0.9, 15) * 9) * 0.7,
        e = x * Math.cos(turn) + y * Math.sin(turn),
        f = y * Math.cos(turn) - x * Math.sin(turn)
      const lay = grain(e * 2.2, f * 14, 5) * 1.2 + grain(e * 9 + 5, f * 3, 8) * 0.8 - 1
      set(tone.hay, 0.34 + lay * 0.4 + (broad - 0.5) * 0.3, swell + 0.02 + Math.max(0, lay) * 0.09)
      return
    }
    case soil.leaves: {
      // 落ち葉は吹き溜まりに寄せ、間には湿った土と苔を見せる。
      const drift = step(0.42, 0.66, cloud(x * 0.34 + 7, y * 0.34, 71))
      set(
        broad > 0.66 && drift < 0.4 ? tone.moss : tone.earth,
        (broad > 0.66 && drift < 0.4 ? 0.1 : 0.2) + fine * 0.2 + drift * 0.05,
        swell - 0.03 + (fine - 0.5) * 0.08 + drift * 0.04,
      )
      leaf(x, y, 0.05 + 0.5 * drift)
      return
    }
    case soil.flower:
      set(tone.moss, 0.26 + fine * 0.3, swell + (fine - 0.5) * 0.05)
      blade(i, j, x, y, 0.45, 0.16, 2)
      bloom(x, y, swell)
      return
    case soil.reeds:
      set(tone.mire, 0.28 + fine * 0.26, swell - 0.07 + (fine - 0.5) * 0.1)
      blade(i, j, x, y, 0.5, 0.75, grain(x * 0.6, y * 0.6, 3) > 0.55 ? 1 : 2)
      return
    case soil.wild:
      set(tone.moss, 0.18 + fine * 0.28, swell + (fine - 0.5) * 0.06)
      blade(i, j, x, y, 0.55, 0.42, 0)
      return
    case soil.heath: {
      // 枯れた草の原。株の間に黒い土がのぞき、赤く枯れた低い草がまとまって混じる。
      const red = cloud(x * 0.32 + 7, y * 0.32, 36) + (fine - 0.5) * 0.2,
        thick = cloud(x * 0.16, y * 0.16, 37)
      set(thick > 0.42 ? tone.earth : tone.moss, 0.2 + fine * 0.26, swell + (fine - 0.5) * 0.08)
      if (red > 0.62) blade(i, j, x, y, 0.62, 0.14, 3)
      else blade(i, j, x, y, 0.12 + 0.75 * thick, 0.12 + 0.6 * thick * thick, 1)
      return
    }
    case soil.gore: {
      // 地面の溝を流れる神の血。
      const wave = cloud(x * 0.4, y * 0.4, 3)
      // 岸は、血に濡れた石と土。隣の材との境をそのまま使うと縁がまっすぐになるので、ほつれさせる。
      const shore = second - 0.42 + (wave - 0.5) * 0.3 + (cloud(x * 1.7, y * 1.7, 2) - 0.5) * 0.75
      if (shore < 0) {
        pave(x + 0.3 * fine, y + 0.3 * broad, 0.34, 0.27, 0.9)
        const { edge, id } = stone,
          stain = step(-0.22, -0.02, shore + (fine - 0.5) * 0.2)
        if (edge < 0.035 || id < 0.42)
          set(tone.earth, 0.18 + fine * 0.22 - 0.1 * stain, swell - 0.1 + (fine - 0.5) * 0.08)
        else
          set(
            stain > 0.6 && id < 0.8 ? tone.gore : id > 0.86 ? tone.cobble : tone.stone,
            0.22 + (id - 0.5) * 0.2 + step(0.03, 0.12, edge) * 0.14 - 0.08 * stain,
            swell - 0.07 + 0.07 * step(0.02, 0.12, edge) + id * 0.02,
          )
        return
      }
      ooze(x, y, swell - 0.12)
      return
    }
    case soil.grass: {
      const bald = cloud(x * 0.55, y * 0.55, 62)
      // 芝は土の上に薄くかぶさり、縁がほつれる。
      const mat = 0.6 - bald + (fine - 0.5) * 0.22 + (chance(i, j, 44) - 0.5) * 0.06
      if (mat < 0) set(tone.earth, 0.3 + fine * 0.24, swell - 0.03 + (fine - 0.5) * 0.1)
      else
        set(
          tone.moss,
          0.2 + fine * 0.3 + (broad - 0.5) * 0.2 + (chance(i, j, 45) - 0.5) * 0.1,
          swell + 0.03 * clamp(mat * 8) + (fine - 0.5) * 0.07 + chance(i >> 1, j >> 1, 46) * 0.012,
        )
      blade(i, j, x, y, bald > 0.6 ? 0.12 : 0.38, 0.2 + 0.26 * step(0.52, 0.72, broad), 0)
      leaf(x, y, 0.012 * step(0.5, 0.7, broad))
      return
    }
    default: {
      set(tone.earth, 0.3 + fine * 0.22 + (broad - 0.5) * 0.24, swell - 0.04 + (fine - 0.5) * 0.11)
      // ぬかるみ。升の値をそのまま切ると縁がまっすぐになるので、ゆがめてほつれさせる。
      const sog =
        cloud(x * 0.42 + (fine - 0.5) * 0.5, y * 0.42 + (broad - 0.5) * 0.9, 40) +
        (fine - 0.5) * 0.16 -
        0.62
      if (sog > 0) {
        out.t = tone.mire
        out.s = 0.4 - 0.14 * step(0, 0.12, sog) + (fine - 0.5) * 0.24
        out.z = swell - 0.04 - 0.05 * step(0, 0.08, sog)
      }
      // 小石は寄り集まる。一様に撒くと、広い土の面が平らな砂粒に見える。
      const c = chance(i >> 1, j >> 1, 19),
        heap = step(0.52, 0.76, cloud(x * 0.5 + 31, y * 0.5, 26))
      if (c < 0.018 * heap) set(tone.drift, 0.3 + chance(i >> 1, j >> 1, 20) * 0.16, swell + 0.02)
      else blade(i, j, x, y, 0.02, 0.14, 1)
      leaf(x, y, 0.0015 + 0.05 * step(0.6, 0.8, cloud(x * 0.42 + 11, y * 0.42, 70)))
    }
  }
}
// むらの中間の値をたどる細い筋までの、おおよその距離。値だけで切ると、なだらかな所で筋が太い染みになる。
function rift(x: number, y: number, seed: number) {
  const c = cloud(x, y, seed),
    e = 0.05
  const slope = Math.hypot(cloud(x + e, y, seed) - c, cloud(x, y + e, seed) - c) / e
  return Math.abs(c - 0.5) / Math.max(slope, 0.18)
}
function ooze(x: number, y: number, z: number) {
  // 暗い血の面に、光る筋だけを細く走らせる。広く光らせると溶岩に見える。
  const thread = rift(x * 1.2, y * 1.2, 7)
  // 深い所は黒く沈み、浅い所と固まりかけた皺だけが赤い。一様な赤にすると、昼に塗り絵のように見える。
  const shallow = step(0.4, 0.68, cloud(x * 0.45 + 17, y * 0.45, 7)),
    clot = grain(x * 1.6 + shallow * 2, y * 4.2, 9)
  if (thread > 0.085)
    set(
      tone.gore,
      0.06 +
        0.07 * shallow +
        0.17 * clot * (0.4 + shallow) +
        (grain(x * 6, y * 6, 10) > 0.84 ? 0.16 : 0),
      z + clot * 0.06 + 0.03 * grain(x * 2.6 + clot, y * 7, 13),
    )
  else set(thread < 0.02 ? special.blaze : thread < 0.05 ? special.vein : special.ember, 0, z, true)
}
// 低い所には雨水が平らに溜まり、石の頭だけが出る。
function puddle(x: number, y: number, swell: number, dry: number) {
  const wet = cloud(x * 0.42, y * 0.42, 40)
  if (out.z < swell * 0.2 - 0.075 + 0.05 * step(dry - 0.1, dry + 0.12, wet) && wet > dry - 0.06)
    set(special.water, 0, Math.min(out.z, swell * 0.2 - 0.07), true)
}

const level = new Float32Array((cells + 2) ** 2),
  hue = new Uint8Array((cells + 2) ** 2),
  light = new Float32Array((cells + 2) ** 2),
  plain = new Uint8Array((cells + 2) ** 2),
  wallOf = new Uint8Array((cells + 2) ** 2)
// 範囲の左上 (x0, y0) を8の倍数で受け取る。
export function turf(
  land: Land | undefined,
  x0: number,
  y0: number,
  lookAt: (x: number, y: number) => number,
  hole?: Hole,
  // 床の下になる所。草も石も出さない。
  floored?: (x: number, y: number) => boolean,
): Turf {
  const data = new Uint8Array(cells * cells * 4),
    w = new Float32Array(kinds),
    n = cells + 2
  let tall = 0
  for (let b = 0, at = 0; b < n; b++) {
    let until = -Infinity,
      wall = 0
    for (let a = 0; a < n; a++, at++) {
      const i = Math.round(x0 * 24) + a - 1,
        j = Math.round(y0 * 24) + b - 1,
        x = (i + 0.5) / 24,
        y = (j + 0.5) / 24
      let rock = 0
      if (hole) {
        // 凹凸は最大0.11 m。切り口の境から十分遠く、壁の材も変わらない範囲はまとめて判定する。
        const inside = x < until
        const distance = inside ? 1 : hole.open(x, y)
        const d =
          distance > 0.27 || distance < -0.11
            ? distance
            : distance + (cloud(x * 1.6, y * 1.6, 91) - 0.5) * 0.22
        if (d > 0) {
          if (!inside) {
            wall = walls[hole.wallAt?.(x, y) ?? hole.wall]
            if (distance > 0.27 && hole.wallRange)
              until = x + Math.min(distance - 0.27, hole.wallRange(x, y)) - 1e-6
          }
          rock = wall
          const rough = rock === walls.block || rock === walls.timber ? 0.04 : 0.3
          wallOf[at] = rock
          hue[at] =
            d > 0.16
              ? special.cut
              : rock === walls.flesh
                ? tone.flesh
                : rock === walls.bone
                  ? tone.bone
                  : rock === walls.dirt
                    ? tone.earth
                    : tone.stone
          light[at] = 0.42
          plain[at] = d > 0.16 ? 1 : 0
          level[at] = hole.tall - rough * cloud(x * 1.3, y * 1.3, 4)
          continue
        }
        w.fill(0)
        hole.paint(x, y, w)
      } else land!.weigh(x, y, w)
      wallOf[at] = 0
      // 材の境は、位置ごとのむらでほどく。
      let best = 0,
        top = -1
      for (let k = 0; k < kinds; k++) {
        if (w[k]! <= 0.02) continue
        const v = w[k]! + (grain(x * 1.9 + k * 13, y * 1.9 + k * 7, k) - 0.5) * 0.5
        if (v > top) {
          top = v
          best = k
        }
      }
      if (floored?.(x, y)) {
        set(tone.earth, 0.3, 0, true)
        out.z = 0
      } else dress(best, i, j, x, y, w[best]!, !hole)
      // 水際は濡れて暗く、草も生えない。
      if (land && !hole) {
        const wet = land.water(x, y) - land.height(x, y)
        if (wet > -0.12) {
          if (wet > 0.05)
            set(
              out.t >= 240 ? out.t : best === soil.sand ? tone.sandstone : tone.mire,
              0.24 + cloud(x * 2, y * 2, 3) * 0.24,
              Math.min(out.z, 0.02),
            )
          else out.s *= 0.72
        }
      }
      hue[at] = out.t
      light[at] = out.s
      plain[at] = out.flat ? 1 : 0
      level[at] = out.z
    }
  }
  for (let b = 0; b < cells; b++)
    for (let a = 0; a < cells; a++) {
      const at = a + 1 + (b + 1) * n,
        to = (a + b * cells) * 4
      const t = hue[at]!,
        z = level[at]! + 0.2
      const dx = level[at - 1]! - level[at + 1]!,
        dy = level[at - n]! - level[at + n]!
      if (t >= 240) data[to] = t
      else {
        // 小さなへこみを暗く、縁を明るくする。
        const dip =
          (level[at - 1]! + level[at + 1]! + level[at - n]! + level[at + n]!) / 4 - level[at]!
        const v = light[at]! * (wallOf[at] ? 1 : clamp(1 - dip * (plain[at] ? 0.6 : 4), 0.62, 1.25))
        data[to] = t + Math.round(clamp(v) * (steps - 1))
      }
      data[to + 1] =
        t === special.water
          ? bearing(0, 0, 1)
          : bearing(clamp(dx * 12, -1.4, 1.4) * 0.6, clamp(dy * 12, -1.4, 1.4) * 0.6, 1)
      const r = clamp(z, 0, 255 * bump)
      if (r > tall) tall = r
      data[to + 2] = Math.round(r / bump)
      data[to + 3] =
        wallOf[at]! |
        (lookAt(
          x0 + a / 24 + (chance(a, b, 7) - 0.5) * 3,
          y0 + b / 24 + (chance(a, b, 9) - 0.5) * 3,
        ) <<
          3)
    }
  return { data, tall }
}
// 起伏の基準。data の起伏からこの分を引くと、地形の高さからの差になる。
export const sunk = 0.2
