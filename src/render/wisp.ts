// 鬼火の絵。破れて垂れた薄い膜の中に火がある。膜の向こうは透けて見える。
export const wispFrames = 12
// 膜の幅（画素）。
export const wispSizes = [6, 8, 11, 15, 20, 26] as const
export const wispCell = (wide: number) => ({
  w: Math.ceil(wide * 1.5) + 2,
  h: Math.ceil(wide * 2.25) + 2,
})
// 枠の下端から、火の根元までの割合（膜の幅を1とする）。
export const hem = 1.2
const round = Math.PI * 2
// 垂れた膜の裂け端。左右の位置、幅の半分、下がる長さ、揺れの遅れ、重なりの濃さ。
const tatters = [
  [-0.33, 0.13, 0.5, 0.1, 0.8],
  [-0.14, 0.15, 1.02, 0.45, 1],
  [0.05, 0.12, 0.66, 0.75, 0.7],
  [0.2, 0.14, 1.16, 0.2, 1],
  [0.36, 0.1, 0.38, 0.6, 0.8],
] as const
// 一画素の色と濃さ（0〜255）。何もなければ undefined。
export function wispAt(
  wide: number,
  pose: number,
  x: number,
  y: number,
): readonly [color: number, alpha: number] | undefined {
  const { w, h } = wispCell(wide),
    turn = pose / wispFrames,
    u = (x + 0.5 - w / 2) / wide,
    v = (h - y - 0.5) / wide - hem,
    thin = 1 / wide
  // 火。根元は丸く、先は細く長く伸びて、膜の上から漏れる。
  const up = (v + 0.08) / (0.82 + 0.1 * Math.sin(turn * 2 * round)),
    lean =
      0.09 * Math.sin((up * 0.7 - turn * 2) * round) * Math.max(0, up) ** 1.3 +
      0.03 * Math.sin((up * 1.6 - turn * 3) * round) * Math.max(0, up)
  let heat = 0
  if (up > 0 && up < 1) {
    const half = Math.max(
      0.45 * thin,
      0.17 * Math.sin(Math.min(1, up * 2.6) * 1.57) * (1 - up) ** 0.8,
    )
    heat = 1 - Math.abs(u - lean) / half
  }
  if (heat > 0.42 && up < 0.62) return [0xf2ffe9, 255]
  if (heat > 0) return [up > 0.7 ? 0x7fcfae : 0xb4ecc9, up > 0.7 ? 170 : 225]
  // 膜。片方の肩が高く、頂は火に押されて尖る。
  const open = 0.5 + 0.5 * Math.sin(turn * round),
    crest = 0.72 - 0.05 * open,
    top = crest * (1 - Math.abs(u + 0.06) ** 1.7 * 5.2) - (u > 0.1 ? 0.07 : 0),
    glow = Math.max(0, 1 - Math.hypot(u * 1.25, (v - 0.22) * 0.85) * 1.55)
  let thick = 0,
    edge = false
  if (v < top)
    for (const [from, half, long, late, dense] of tatters) {
      // 上へ行くほど一枚にまとまり、下へ行くほど細く裂ける。
      const down = Math.max(0, 0.18 - v) / (long + 0.18)
      if (down >= 1) continue
      const at =
          from * (1 + 0.12 * open - 0.25 * down) +
          0.13 * down * Math.sin((down * 0.8 - turn + late) * round),
        wideAt = Math.max(0.5 * thin, half * (1 - down) ** 0.65 * (v > 0.18 ? 1.25 : 1)),
        off = Math.abs(u - at)
      if (off >= wideAt) continue
      thick += dense * (1 - 0.45 * down)
      // 裂け端の片側だけが光を受ける。
      if (u - at > 0 === from < 0.1 && wideAt - off < thin && down > 0.05) edge = true
    }
  if (!thick) return undefined
  // 小さく描く時は膜の面がほとんど残らないので、濃くする。
  const body = wide < 12 ? 1.7 : 1.15
  const crown = top - v < 1.2 * thin && u < 0.12
  if (edge || crown) return [0x9bdcc2, Math.round((70 + 90 * glow) * body)]
  return glow > 0.42
    ? [0x86d2b4, Math.round((60 + 90 * glow) * body)]
    : [0x4f8f86, Math.round(Math.min(120, 38 * thick + 60 * glow) * body)]
}
