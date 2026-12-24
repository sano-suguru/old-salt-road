import { height } from '../world/elevation'
import { cosB, sinB } from './projection'
import type { Pos, Prop } from '../game/model'
import { mat, noise } from './palette'
import { grain, tint } from './anatomy'
import { once } from './carvings'
import { frame } from './rig'
import { ball, carved, limb, mottle, sculpt, type Layer } from './sculpt'
import { type Paint, beam, dark, tau, tone } from './paint'

// 枝先に寄ったしなびた実。葉と短い柄を付け、採れる木だと分かる大きさにする。
export const cluster = (summer: boolean, kind: number) =>
  once(['apples', summer, kind].join('/'), () => {
    const layers: Layer[] = []
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + kind,
        r = i ? 0.12 + noise(kind, i) * 0.05 : 0
      const x = r * Math.cos(a),
        y = r * Math.sin(a),
        z = -0.13 - noise(kind, i + 7) * 0.16
      const size = 0.066 + noise(kind, i + 13) * 0.014
      const rot = noise(kind, i + 31) > 0.68
      layers.push(
        { field: limb(x * 0.4, y * 0.4, 0.05, x, y, z + size, 0.012), ink: tint(0x2f261d, 1) },
        {
          field: carved(
            ball(x, y, z, size, size, size * 0.92),
            ball(x, y, z + size * 1.15, size * 0.4),
          ),
          ink: (u, v, w, depth) => {
            const blush = mottle(u, v, w, 16, i + 7 * kind)
            const c = rot ? 0x4b3524 : blush > 0.52 ? 0x8c3f2c : summer ? 0x9c8c4e : 0x93603a
            return tint(c, (depth < 0.012 ? 0.9 : 0.7) + blush * 0.25, rot ? 1 : 2)
          },
        },
        {
          field: ball(x * 0.8 + 0.03, y * 0.8 - 0.03, z + size + 0.05, 0.07, 0.05, 0.016),
          ink: tint(0x4d4731, 0.8 + noise(kind, i) * 0.4),
        },
      )
    }
    return sculpt(grain, [-0.27, -0.27, -0.38], [0.27, 0.27, 0.07], layers)
  })
function fruit(p: Paint, x: number, y: number, z: number, summer: boolean) {
  const turn = noise(Math.floor(x * 32), Math.floor(y * 32))
  p.volumes.put(
    cluster(summer, Math.floor(turn * 3)),
    frame(x, y, z + 0.16 + (p.hills ? height(x, y) : 0), turn * tau),
  )
}

// 手前にある枝のうち、実際に人に重なる範囲だけを抜く。元の葉の模様と座標を残す。
export function aperture(p: Paint, focus: Pos, threats: readonly Pos[]) {
  const base = p.hills ? height(focus.x, focus.y) : 0
  const lateral = (x: number, y: number) => (x - focus.x) * p.cos - (y - focus.y) * p.sin
  const ahead = (x: number, y: number) => (x - focus.x) * p.sin + (y - focus.y) * p.cos
  const up = (x: number, y: number, z: number) =>
    (z + (p.hills ? height(x, y) - base : 0)) * cosB - ahead(x, y) * sinB
  // 幹が人物の奥にある時は、奥の幹と枝を残して手前に張り出した分だけを退ける。
  let rear = -0.36
  let l = -0.58,
    r = 0.58,
    b = 0.22,
    t = 1.88
  // 見えている相手がこの木の下で攻撃を構えた場合は、そちらへも広げる。
  for (const a of threats) {
    rear = Math.min(rear, ahead(a.x, a.y) - 0.42)
    const u = lateral(a.x, a.y),
      v = up(a.x, a.y, 0)
    l = Math.min(l, u - 0.74)
    r = Math.max(r, u + 0.74)
    b = Math.min(b, v + 0.16)
    t = Math.max(t, v + 2.06)
  }
  // 人物の幅だけで枝を切ると、寝台より下の枝まで浮く。画面上で重なる区間だけを除く。
  function twig(
    x: number,
    y: number,
    z: number,
    xx: number,
    yy: number,
    zz: number,
    thick: number,
    c: number,
  ) {
    const segment = (from: number, to: number) => {
      if (from >= to) return
      const len = to - from
      p.rod(
        x + (xx - x) * from,
        y + (yy - y) * from,
        z + (zz - z) * from,
        (xx - x) * len,
        (yy - y) * len,
        (zz - z) * len,
        thick,
        c,
      )
    }
    let enter = 0,
      exit = 1
    function clip(start: number, end: number, low: number, high: number) {
      const span = end - start
      if (!span) return start >= low - thick && start <= high + thick
      const a = (low - thick - start) / span,
        d = (high + thick - start) / span
      enter = Math.max(enter, Math.min(a, d))
      exit = Math.min(exit, Math.max(a, d))
      return enter < exit
    }
    if (clip(lateral(x, y), lateral(xx, yy), l, r) && clip(up(x, y, z), up(xx, yy, zz), b, t)) {
      segment(0, enter)
      segment(exit, 1)
    } else segment(0, 1)
  }
  function blocks(x: number, y: number, z: number, margin: number, vertical = margin) {
    const off = lateral(x, y),
      rise = up(x, y, z)
    return off + margin > l && off - margin < r && rise + vertical > b && rise - vertical < t
  }
  function fringe(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    c: number,
    material: number,
  ) {
    const left = lateral(x, y) - w / 2,
      top = up(x, y, z + h),
      right = left + w,
      bottom = top - h * cosB
    if (right <= l || left >= r || bottom >= t || top <= b) {
      p.sprite(x, y, z, w, h, c, material)
      return
    }
    function portion(lowU: number, highU: number, lowV: number, highV: number) {
      if (lowU >= highU || lowV >= highV) return
      const off = (lowU - 0.5) * w
      const width = (highU - lowU) * w
      p.quad(
        x + p.cos * off,
        y - p.sin * off,
        z + (1 - lowV) * h,
        p.cos * width,
        -p.sin * width,
        0,
        0,
        0,
        -h * (highV - lowV),
        c,
        material,
        highU - lowU,
        highV - lowV,
      )
      for (let i = (p.count - 1) * 28; i < p.count * 28; i += 7) {
        p.data[i + 5] = p.data[i + 5]! + lowU
        p.data[i + 6] = p.data[i + 6]! + lowV
      }
    }
    const u = Math.max(0, (l - left) / w),
      v = Math.min(1, (r - left) / w)
    portion(0, u, 0, 1)
    portion(v, 1, 0, 1)
    portion(u, v, 0, (top - t) / (h * cosB))
    portion(u, v, (top - b) / (h * cosB), 1)
  }
  return { fringe, blocks, twig, before: (x: number, y: number) => ahead(x, y) > rear }
}
export function appleTree(
  p: Paint,
  b: Prop,
  ripe: boolean,
  cut: boolean,
  focus: Pos,
  threats: readonly Pos[] = [],
) {
  const gap = cut ? aperture(p, focus, threats) : null
  const { x, y } = b
  const seed = Math.floor(x * 16) + 17 * Math.floor(y * 8)
  const opening = noise(seed, 21) * tau
  const wide = b.id.startsWith('A-') || b.id.startsWith('C-')
  const bank = b.id.startsWith('F-')
  const h = 3.11 + noise(seed, 93) * 1.09 - (wide ? 0.18 : 0)
  const leaf = tone(bank ? 0x4a4733 : wide ? 0x4d4731 : 0x4a412c, 0.85 + noise(seed, 29) * 0.18)
  const trunk = gap?.blocks(x, y, 0.73, 0.55) ? 0.44 : 0.98 + noise(seed, 56) * 0.25
  const bend = wide ? 0.28 : 0.12
  const u = Math.cos(opening) * bend,
    v = Math.sin(opening) * bend
  const bark = tone(beam, 0.94 + noise(seed, 63) * 0.29)
  // 根と幹は採った後も同じ位置に残す。整枝した木には藁の帯を巻く。
  p.ground(x, y, 0.011, 1.37, 1.24, 0x816537, mat.leaf, opening)
  p.box(x, y, 0, 0.3, 0.29, trunk, bark, mat.wood, opening)
  if (!cut) p.rod(x, y, trunk - 0.18, u, v, 0.54, 0.23, bark)
  const fork = trunk + 0.28
  for (let j = 0; j < 5; j++) {
    const a = opening + (tau * j) / 5
    const reach = 0.46 + noise(seed, j + 47) * 0.17
    p.rod(
      x,
      y,
      0.32,
      reach * Math.cos(a),
      reach * Math.sin(a),
      -0.31,
      0.11,
      tone(bark, j % 2 ? 0.75 : 1.28),
    )
  }
  if (!wide && !bank && trunk > 0.6) {
    p.box(x, y, 0.49, 0.315, 0.3, 0.075, 0xa9905b, mat.wood, opening)
  }
  if (gap) {
    gap.fringe(x + u, y + v, h - 2.5, 5.9, 4.73, tone(leaf, 1.14), mat.fringe)
    gap.fringe(x + u, y + v, h + 0.15, 3.25, 1.53, tone(leaf, 1.38), mat.fringe)
  }
  const edge = mat.leaf
  const far = p.simple && p.k <= 24
  const count = wide ? 7 : 6
  for (let i = 0; i < count; i++) {
    const a = opening + (tau * i) / count
    const dx = Math.cos(a),
      dy = Math.sin(a)
    // 六方に伸ばした半径1.76 m以上の枝先なら、どの角度からでも両側へ1.52 m以上張り出す。
    const r = Math.max(1.3, (wide ? 1.53 : 1.37) + (noise(seed, i + 38) - 0.5) * 0.42)
    const sun = -dx * 0.18 + dy * 0.1
    const px = x + u + dx * r,
      py = y + v + dy * r
    const base = h - 1.55 + noise(seed, 3 + i) * 0.74
    // 視線の両脇に伸びる枝先を残す。
    if (gap) {
      const lateral = Math.abs(dx * p.cos - dy * p.sin)
      if (lateral * (r + 0.46) < 1.52) continue
      const tipX = px + dx * 0.46,
        tipY = py + dy * 0.46
      const midX = x + (tipX - x) * 0.66,
        midY = y + (tipY - y) * 0.66
      gap.twig(x, y, trunk - 0.08, midX, midY, base + 0.12, 0.095, bark)
      gap.twig(midX, midY, base + 0.12, tipX, tipY, base + 0.18, 0.079, dark)
      gap.fringe(midX, midY, base - 0.16, 1.31, 1.29, tone(leaf, 0.99 + sun), mat.leaf)
      gap.fringe(midX + u, midY + v, base + 0.35, 1.48, 1.31, tone(leaf, 1.21 + sun), mat.leaf)
      gap.fringe(
        px + dx * 0.52,
        py + dy * 0.52,
        base + 0.56,
        1.4,
        1.33,
        tone(leaf, 1.26 + sun),
        mat.fringe,
      )
      gap.fringe(
        px + dx * 0.58,
        py + dy * 0.58,
        base - 0.01,
        1.23,
        1.37,
        tone(leaf, 0.92 + sun),
        mat.leaf,
      )
      if (ripe && !gap.blocks(tipX, tipY, base, 0.16)) fruit(p, tipX, tipY, base, i % 3 === 0)
      continue
    }
    const forkLength = 0.62
    p.rod(
      x + u,
      y + v,
      fork,
      dx * r * forkLength,
      dy * r * forkLength,
      (base - fork + 0.19) * forkLength,
      0.155,
      bark,
    )
    if (!far) {
      p.rod(
        x + u + dx * r * 0.62,
        y + v + dy * r * 0.62,
        fork + (base - fork + 0.19) * 0.62,
        dx * r * 0.56,
        dy * r * 0.56,
        (base - fork) * 0.38 + 0.31,
        0.1,
        dark,
      )
      p.ground(px, py, base + 0.76, 1.83, 1.76, tone(leaf, 0.92 + sun), mat.leaf, a)
    }
    const span = 1.98 + 0.57 * noise(seed, 26 + i)
    p.sprite(px, py, base, span, 1.46, tone(leaf, 0.78 + sun), edge)
    p.sprite(
      px + dx * 0.14,
      py + dy * 0.14,
      base + 0.5,
      span * 0.91,
      1.33,
      tone(leaf, 1.09 + sun),
      edge,
    )
    if (!far)
      p.sprite(
        px - dy * 0.43,
        py + dx * 0.43,
        base + 1.04,
        1.47,
        1.01,
        tone(leaf, 1.28 + sun),
        edge,
      )
    p.sprite(px + dx * 0.4, py + dy * 0.4, base + 0.073, 0.86, 0.87, tone(leaf, 0.84 + sun), edge)
    if (ripe) fruit(p, px + dx * 0.46, py + dy * 0.46, base, i % 3 === 0)
  }
  if (!cut) {
    p.ground(x + u, y + v, h - 0.34, 2.84, 2.52, tone(leaf, 0.97), mat.leaf, opening)
    p.sprite(x + u, y + v, h - 1.3, 3.03, 2.65, tone(leaf, 1.11), mat.leaf)
    for (let i = 0; i < 4; i++) {
      const a = opening + (i * tau) / 4
      const dx = Math.cos(a) * 0.63,
        dy = Math.sin(a) * 0.63
      p.sprite(
        x + u + dx,
        y + v + dy,
        h - 0.41 + 0.36 * noise(i, seed),
        1.85,
        1.54,
        tone(leaf, 1.29 - dx * 0.15 + dy * 0.064),
        mat.leaf,
      )
    }
  }
}
