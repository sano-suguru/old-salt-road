import type { House, Prop } from '../game/model'
import { forward } from '../world/frontage'
import { type Paint, beam, dark, iron, oak, tau, tone, wood } from './paint'
import { mat, noise } from './palette'

const dried = 0x431a14,
  scab = 0x2c1512,
  rag = 0x857a63,
  tallow = 0xa89672
const sides = [-1, 1] as const

// 壁の内側に沿う面。t は壁に沿う位置、z は高さ。
type Face = (
  t: number,
  z: number,
  w: number,
  h: number,
  color: number,
  material?: number,
  lean?: number,
) => void

function facing(p: Paint, h: House, b: Prop): Face {
  const flat = b.w >= b.h
  const s = flat ? Math.sign(h.y - b.y) : Math.sign(h.x - b.x)
  // 同じ壁の跡は、描いた順に少しずつ手前へ重ねる。
  let gap = 0.13
  return (t, z, w, height, color, material = 0, lean = 0) => {
    gap += 0.006
    const decal = material === mat.leaf || material === mat.blood
    const u = decal ? 1 : w / 8,
      v = decal ? 1 : height / 8
    if (flat)
      p.quad(
        b.x + t - w / 2,
        b.y + s * (b.h / 2 + gap),
        z,
        w,
        0,
        0,
        lean,
        0,
        height,
        color,
        material,
        u,
        v,
      )
    else
      p.quad(
        b.x + s * (b.w / 2 + gap),
        b.y + t - w / 2,
        z,
        0,
        w,
        0,
        0,
        lean,
        height,
        color,
        material,
        u,
        v,
      )
  }
}

// 手をついたまま崩れ落ちた跡。四本の筋が下へ流れて途切れる。
function handprint(face: Face, t: number, z: number, seed: number) {
  face(t, z, 0.17, 0.16, dried)
  for (let i = 0; i < 4; i++) {
    const r = noise(seed, i)
    face(t - 0.075 + i * 0.05, z + 0.14, 0.034, 0.09 + r * 0.05, dried)
    face(t - 0.07 + i * 0.05, z - 0.3 - r * 0.6, 0.03, 0.32 + r * 0.6, scab, 0, 0.05 - r * 0.08)
  }
}

// 爪で掻いた跡。漆喰の下の白い地が出る。
function gouges(face: Face, t: number, z: number, seed: number) {
  for (let i = 0; i < 5; i++) {
    const r = noise(i, seed)
    if (r < 0.15) continue
    face(t + i * 0.075, z + r * 0.12, 0.022, 0.42 + r * 0.4, i % 2 ? 0x9b9079 : dark, 0, 0.16)
  }
}

// 顔だけを削られた聖人の浮き彫り。欠片は足元に落ちたまま。
function saint(face: Face, t: number, seed: number) {
  const stone = 0x8f8878
  face(t, 0.62, 0.92, 0.16, tone(stone, 0.55), mat.stone)
  face(t, 0.78, 0.78, 1.36, 0x120f0e)
  face(t, 2.1, 0.5, 0.16, 0x120f0e)
  // 裾の広い衣、肩、合わせた手。
  face(t, 0.8, 0.44, 0.24, tone(stone, 0.62))
  face(t, 0.98, 0.34, 0.58, tone(stone, 0.8))
  for (const u of [-0.1, 0.02, 0.12]) face(t + u, 0.8, 0.025, 0.6, tone(stone, 0.42))
  face(t, 1.38, 0.46, 0.24, tone(stone, 0.72))
  for (const s of sides) face(t + s * 0.1, 1.24, 0.09, 0.22, stone, 0, -s * 0.08)
  face(t, 1.62, 0.42, 0.42, 0x6d5531, mat.hoop)
  face(t, 1.62, 0.2, 0.28, tone(stone, 1.12))
  for (let i = 0; i < 6; i++)
    face(
      t - 0.09 + i * 0.034,
      1.58 + noise(seed, i) * 0.08,
      0.024,
      0.24 + noise(i, seed) * 0.1,
      i % 2 ? dark : 0x59534a,
      0,
      (noise(i, 3) - 0.5) * 0.18,
    )
}

// 壁は1 mずつの部材でできている。壊されれば、その部分の跡も一緒に消える。
function walls(p: Paint, h: House, inside: readonly Prop[]) {
  for (const b of inside) {
    if (b.kind !== 'wall' || b.hp <= 0) continue
    const flat = b.w >= b.h
    // 手前の壁は低く切って見せる。奥の二面だけに跡を描く。
    if ((flat ? (b.y - h.y) * p.cos : (b.x - h.x) * p.sin) >= 0) continue
    if (Math.max(b.w, b.h) < 0.9) continue
    const face = facing(p, h, b)
    const seed = b.x * 3.1 + b.y * 1.3
    const r = noise(seed, 1)
    if (h.name === '教会') {
      if (Math.floor(flat ? b.x : b.y) % 3 === 0) saint(face, 0, seed)
      continue
    }
    // 湿気で黒ずんだ壁の裾は、どの家にもある。
    if (noise(seed, 2) > 0.5) face(0, 0.1, 1.2, 0.8, 0x2b2722, mat.leaf)
    if (h.name === '施療棟') {
      // 病室の壁には、運び出した患者の番号が消し線とともに並ぶ。
      if (r > 0.45) tallies(face, seed, 24)
      else if (r < 0.2) handprint(face, 0, 1.1, seed)
    } else if (h.history === 'raid') {
      if (r < 0.3) face(0, 0.6, 1.1, 1.1, dried, mat.leaf)
      if (r < 0.16 || r > 0.86) handprint(face, 0.1, 1.1 + r * 0.25, seed)
      else if (r > 0.62) gouges(face, -0.2, 0.9, seed)
    } else if (h.history === 'moved') {
      // 棚や十字を外した跡だけが、煤の付かない四角で残る。
      if (r > 0.68) {
        face(0, 0.95, 0.62, 0.86, 0x8b826e, mat.plaster)
        face(0.2, 1.88, 0.03, 0.06, iron)
      }
    } else if (r > 0.72) tallies(face, seed, 8 + Math.floor(noise(seed, 9) * 18))
  }
}

// 出られない日を数えた線。五本目は斜めに消す。
function tallies(face: Face, seed: number, count: number) {
  for (let i = 0; i < count; i++) {
    const last = i % 5 === 4
    face(
      -0.36 + (i % 10) * 0.075 - (last ? 0.16 : 0),
      1.5 - Math.floor(i / 10) * 0.25 + noise(i, seed) * 0.02,
      0.025,
      0.17,
      i % 3 ? 0x1d1916 : 0xa0947b,
      0,
      last ? 0.26 : 0.01,
    )
  }
}

// 窓を塞いだ板の余りを戸口にも打ち付けた跡。破られた板が枠に残り、床へ散る。
function barricade(p: Paint, h: House, inside: readonly Prop[], seed: number) {
  if (!inside.some((b) => b.kind === 'window' && b.reinforced)) return
  const front = forward(h)
  for (const b of inside) {
    if (b.kind !== 'wall' || b.hp <= 0 || b.w < b.h) continue
    const near = (b.y - h.y) * front > 0 && Math.abs(b.x - h.x) < 1.7
    // 手前に低く切った壁では、切り口より下の一枚だけを見せる。
    const low = (b.y - h.y) * p.cos >= 0
    if (!near) continue
    const face = facing(p, h, b)
    const s = Math.sign(h.x - b.x)
    for (let i = 0; i < (low ? 1 : 4); i++) {
      const r = noise(seed + i, b.x)
      const w = 0.5 + r * 0.34,
        z = 0.2 + i * 0.47 + r * 0.1
      const t = s * (b.w / 2 - w / 2 + 0.12 + noise(b.x, i) * 0.2)
      face(t, z, w, 0.17, tone(oak, 0.8 + r * 0.5), mat.wood, (r - 0.5) * 0.12)
      // 折れ口は白く、板の端に釘の頭が二つ並ぶ。
      face(t + s * (w / 2), z + 0.03, 0.05, 0.11, 0x93805f, mat.wood)
      for (const v of [0.035, 0.1]) face(t - s * (w / 2 - 0.09), z + v, 0.035, 0.035, iron)
    }
  }
  for (let i = 0; i < 6; i++) {
    const r = noise(i, seed + 5),
      s = noise(seed + 5, i)
    p.box(
      h.x + (r - 0.5) * 1.7,
      h.y + front * (h.h / 2 - 0.45 - s * 1.2),
      0.08 + (i % 2) * 0.03,
      0.4 + s * 0.5,
      0.15,
      0.04,
      tone(oak, 0.75 + r * 0.45),
      mat.wood,
      (r - 0.5) * 2.6,
    )
  }
}

function stool(p: Paint, x: number, y: number, a: number) {
  const c = Math.cos(a),
    s = Math.sin(a)
  p.box(x, y, 0.08, 0.07, 0.42, 0.38, oak, mat.wood, a)
  for (const [u, v] of [
    [0.13, 0.08],
    [-0.13, 0.08],
    [0.02, 0.36],
  ] as const)
    p.rod(x - s * u, y + c * u, 0.1 + v, c * 0.36, s * 0.36, (v - 0.2) * 0.2, 0.055, beam)
}

function cloth(p: Paint, x: number, y: number, a: number, color: number) {
  p.ground(x, y, 0.094, 0.95, 0.62, tone(color, 0.75), mat.leaf, a)
  for (let i = 0; i < 4; i++)
    p.box(
      x + Math.cos(a) * (i - 1.5) * 0.17,
      y + Math.sin(a) * (i - 1.5) * 0.17,
      0.09,
      0.09,
      0.3 + noise(i, x) * 0.2,
      0.05 + noise(x, i) * 0.05,
      tone(color, 0.85 + (i % 2) * 0.2),
      mat.plaster,
      a + noise(y, i) * 0.7,
    )
}

function candle(p: Paint, x: number, y: number, h: number) {
  p.ground(x, y, 0.092, 0.24, 0.22, tone(tallow, 0.8), mat.leaf)
  p.box(x, y, 0.09, 0.075, 0.07, h, tallow)
  p.box(x, y, 0.09 + h, 0.018, 0.018, 0.04, dark)
}

// 床に並べた寝藁。患者の番号を書いた布が、足元の紐に残っている。
function pallet(p: Paint, x: number, y: number, a: number, seed: number) {
  const c = Math.cos(a),
    s = Math.sin(a)
  p.ground(x, y, 0.085, 2.2, 1.2, 0x5e5238, mat.leaf, a)
  p.box(x, y, 0.08, 1.8, 0.72, 0.09, 0x6b5f45, mat.straw, a)
  p.box(x + c * 0.1, y + s * 0.1, 0.17, 1.5, 0.66, 0.025, rag, mat.plaster, a)
  p.ground(x + c * (0.2 - noise(seed, 1) * 0.4), y, 0.199, 0.8, 0.5, dried, mat.leaf, a)
  // 手首を留めた革帯。片方は噛み切られている。
  for (const t of sides) {
    const u = 0.25,
      v = t * 0.4
    p.box(x + c * u - s * v, y + s * u + c * v, 0.17, 0.07, 0.24, 0.04, dark, 0, a)
  }
  const tx = x - c * 0.82,
    ty = y - s * 0.82
  p.box(tx, ty, 0.18, 0.2, 0.26, 0.02, 0xa69b82, 0, a + 0.3)
  for (let i = 0; i < 2 + Math.floor(noise(seed, 4) * 3); i++)
    p.ground(tx + (i - 1) * 0.05, ty, 0.203, 0.018, 0.15, dark, 0, a + 0.3)
}

// 通り道に面した床の空きを探す。家具には重ねない。
function spots(h: House, inside: readonly Prop[], reach: number, count: number, seed: number) {
  const found: { x: number; y: number; r: number }[] = []
  for (let i = 0; i < 40 && found.length < count; i++) {
    const x = h.x + (noise(seed + i, h.y) - 0.5) * (h.w - 1.2 - reach),
      y = h.y + (noise(h.x, seed + i) - 0.5) * (h.h - 1.2 - reach)
    if (
      inside.some(
        (b) =>
          b.hp > 0 &&
          b.kind !== 'sign' &&
          Math.abs(b.x - x) < b.w / 2 + reach &&
          Math.abs(b.y - y) < b.h / 2 + reach,
      ) ||
      found.some((f) => Math.hypot(f.x - x, f.y - y) < reach * 1.8)
    )
      continue
    found.push({ x, y, r: noise(i, seed) })
  }
  return found
}

// 住人がいなくなった時の跡。家の履歴と用途から決め、通行にも操作にも関わらない。
export function aftermath(p: Paint, h: House, visible: readonly Prop[]) {
  if (h.floor) return
  const inside = visible.filter((b) => b.house === h.id && !b.floor)
  const church = h.name === '教会'
  walls(p, h, inside)
  const seed = h.x * 1.7 + h.y * 0.9
  const front = forward(h)
  if (h.name === '施療棟') {
    for (const [i, s] of spots(h, inside, 0.95, 4, seed).entries())
      pallet(p, s.x, s.y, Math.PI / 2 + (s.r - 0.5) * 0.3, seed + i)
    for (const s of spots(h, inside, 0.4, 2, seed + 60)) {
      p.ground(s.x, s.y, 0.083, 1.3, 1.1, dried, mat.leaf, s.r * tau)
      cloth(p, s.x + 0.2, s.y, s.r * tau, 0x8a5f51)
    }
    return
  }
  if (church) {
    // 倒れた長椅子と、削られた石の粉、床に垂れた蝋。
    for (const s of spots(h, inside, 0.8, 3, seed)) {
      const a = (s.r - 0.5) * 0.9
      p.box(s.x, s.y, 0.08, 1.9, 0.09, 0.4, oak, mat.wood, a)
      p.box(
        s.x - Math.sin(a) * 0.22,
        s.y + Math.cos(a) * 0.22,
        0.08,
        1.9,
        0.4,
        0.07,
        wood,
        mat.wood,
        a,
      )
      for (let i = 0; i < 5; i++)
        candle(
          p,
          s.x + (noise(i, s.x) - 0.5) * 2,
          s.y + 0.5 + noise(s.y, i) * 0.7,
          0.05 + noise(i, s.y) * 0.16,
        )
    }
    return
  }
  if (h.history === 'raid') {
    barricade(p, h, inside, seed)
    const [pool, ...rest] = spots(h, inside, 0.55, 5, seed)
    if (pool) {
      // 血溜まりから戸口へ、引きずった筋が続く。
      p.ground(pool.x, pool.y, 0.084, 1.7, 1.4, scab, mat.leaf, pool.r * tau)
      p.ground(pool.x, pool.y, 0.086, 1.0, 0.8, dried, mat.leaf, pool.r * 9)
      const tx = h.x,
        ty = h.y + (front * h.h) / 2 - front * 0.4
      const run = Math.hypot(tx - pool.x, ty - pool.y),
        a = Math.atan2(ty - pool.y, tx - pool.x)
      for (let i = 0; i < 14; i++) {
        const t = (i + 0.5) / 14
        if (noise(i, seed) < 0.12) continue
        const w = Math.sin(t * 7 + seed) * 0.12
        for (const s of sides)
          p.ground(
            pool.x + (tx - pool.x) * t - Math.sin(a) * (w + s * 0.13),
            pool.y + (ty - pool.y) * t + Math.cos(a) * (w + s * 0.13),
            0.085,
            (run / 14) * (0.8 + noise(s, i) * 0.4),
            0.05 + noise(i, s) * 0.08,
            i % 3 ? scab : dried,
            0,
            a,
          )
      }
    }
    for (const [i, s] of rest.entries())
      if (i % 2) cloth(p, s.x, s.y, s.r * tau, i === 1 ? rag : 0x5a4338)
      else stool(p, s.x, s.y, s.r * tau)
  } else if (h.history === 'moved') {
    for (const [i, s] of spots(h, inside, 0.45, 4, seed).entries()) {
      if (i === 0) cloth(p, s.x, s.y, s.r * tau, rag)
      else if (i === 1) stool(p, s.x, s.y, s.r * tau)
      else p.ground(s.x, s.y, 0.083, 1.5, 1.1, 0x2f2922, mat.leaf, s.r * tau)
    }
    // 開いたままの戸口から、枯葉と煤が吹き込んでいる。
    for (let i = 0; i < 22; i++)
      p.ground(
        h.x + (noise(i, seed) - 0.5) * 3.2,
        h.y + front * (h.h / 2 - 0.4 - noise(seed, i) ** 2 * 2.4),
        0.088,
        0.11,
        0.08,
        i % 3 ? 0x4a3b27 : 0x1f1c1a,
        0,
        i,
      )
  } else {
    // 立てこもった人は火を囲んで眠り、骨と蝋を片付けなかった。
    const [nest, ...rest] = spots(h, inside, 0.6, 3, seed)
    if (nest) {
      p.ground(nest.x, nest.y, 0.083, 2, 1.5, 0x5e5238, mat.leaf, nest.r * tau)
      cloth(p, nest.x, nest.y, nest.r * tau, 0x6c624e)
      cloth(p, nest.x + 0.3, nest.y + 0.35, nest.r * tau + 1.1, 0x4f4a42)
    }
    for (const s of rest)
      for (let i = 0; i < 4; i++) {
        const x = s.x + (noise(i, s.x) - 0.5) * 0.8,
          y = s.y + (noise(s.y, i) - 0.5) * 0.8
        if (i % 2) candle(p, x, y, 0.04 + noise(i, i) * 0.14)
        else p.rod(x, y, 0.09, 0.2, 0.09 * (i - 1), 0.02, 0.035, 0x9a8f77)
      }
  }
}
