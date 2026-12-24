import type { Land, Plot, Pos, Prop } from '../game/model'
import { worldRoll } from './random'
import { ruinVersion } from './version'
import { centre } from './terrain'

// 標準の表示範囲に収まらない石造り。市壁、大聖堂、城塞の外壁と主塔。
// 高さはcm単位で stage に持ち、描画と射線の両方で使う。
const names = new Set([
  '城壁塔',
  '市壁',
  '城塞の壁',
  '主塔の壁',
  '聖堂の壁',
  '聖堂の柱',
  '鐘塔の壁',
])
export const monument = (b: Pick<Prop, 'kind' | 'name'>) => b.kind === 'stone' && names.has(b.name)
export const tallness = (b: Prop) => (b.stage ?? 260) / 100

type Run = {
  name: string
  // 軸に沿った壁の中心線。集落の中心からの相対値（m）。
  from: readonly [number, number]
  to: readonly [number, number]
  thick: number
  height: number
  // 道と交わる所の開口の半幅。
  gate?: number
  towers?: boolean
  // 崩れた区間の割合。
  breach?: number
}
const fortWall = { name: '城塞の壁', thick: 1.8, height: 520, breach: 0.08 }
const keepWall = { name: '主塔の壁', thick: 1.7, height: 1150, breach: 0 }
const cityWall = { name: '市壁', thick: 1.6, height: 460, breach: 0.16, gate: 2.6, towers: true }
const nave = { name: '聖堂の壁', thick: 1.2, height: 980, breach: 0.12 }
const runs: Record<string, readonly Run[]> = {
  B: [
    // 内郭。南の壁は城門の両脇から続く rampart が受け持つ。
    { ...fortWall, from: [-62, 14.4], to: [-62, -50], gate: 0.75, towers: true },
    { ...fortWall, from: [62, 14.4], to: [62, -50], gate: 0.75, towers: true },
    { ...fortWall, from: [-62, -50], to: [-31, -50] },
    { ...fortWall, from: [-9, -50], to: [62, -50] },
    // 外郭。軍道の門は扉が落ちて開いたままになっている。
    { ...fortWall, height: 360, from: [-66, 18], to: [-66, 94], breach: 0.25 },
    { ...fortWall, height: 360, from: [66, 18], to: [66, 94], breach: 0.25 },
    {
      ...fortWall,
      height: 360,
      from: [-66, 94],
      to: [66, 94],
      gate: 2.6,
      towers: true,
      breach: 0.2,
    },
    // 主塔。戸口は内郭を向く。
    { ...keepWall, from: [-31, -50], to: [-21.6, -50] },
    { ...keepWall, from: [-18.4, -50], to: [-9, -50] },
    { ...keepWall, from: [-31, -50], to: [-31, -70] },
    { ...keepWall, from: [-9, -50], to: [-9, -70], breach: 0.3 },
    { ...keepWall, from: [-31, -70], to: [-9, -70], breach: 0.2 },
    { ...keepWall, height: 420, thick: 0.9, from: [-31, -61], to: [-24, -61] },
  ],
  E: [
    { ...cityWall, from: [-92, 78], to: [-92, -46] },
    { ...cityWall, from: [-92, -46], to: [-80, -46] },
    { ...cityWall, from: [-80, -46], to: [-80, -72] },
    { ...cityWall, from: [-80, -72], to: [-34, -72] },
    { ...cityWall, from: [-34, -72], to: [-34, -80] },
    { ...cityWall, from: [-34, -80], to: [72, -80] },
    { ...cityWall, from: [72, -80], to: [72, -24] },
    { ...cityWall, from: [72, -24], to: [79, -24] },
    { ...cityWall, from: [79, -24], to: [79, 78] },
    { ...cityWall, from: [-92, 78], to: [-44, 78] },
    { ...cityWall, from: [24, 78], to: [79, 78] },
    // 身廊の両側壁と、東の内陣。南側には墓地へ出る小さな戸口がある。
    { ...nave, from: [18, -51], to: [54, -51] },
    { ...nave, from: [18, -31], to: [38, -31] },
    { ...nave, from: [40, -31], to: [54, -31] },
    { ...nave, height: 1150, breach: 0, from: [54, -51], to: [54, -31] },
    // 西の正面。二本の塔の間に扉のない大きな戸口が開く。
    { ...nave, name: '鐘塔の壁', height: 1500, breach: 0, from: [11, -52], to: [18, -52] },
    { ...nave, name: '鐘塔の壁', height: 1500, breach: 0, from: [11, -45], to: [18, -45] },
    { ...nave, name: '鐘塔の壁', height: 1500, breach: 0, from: [11, -52], to: [11, -45] },
    { ...nave, name: '鐘塔の壁', height: 760, breach: 0, from: [11, -37], to: [18, -37] },
    { ...nave, name: '鐘塔の壁', height: 760, breach: 0, from: [11, -30], to: [18, -30] },
    { ...nave, name: '鐘塔の壁', height: 760, breach: 0, from: [11, -37], to: [11, -30] },
  ],
}

type Floor = readonly [Plot['use'], x: number, y: number, w: number, h: number]
const floors: Record<string, readonly Floor[]> = {
  B: [
    ['keep', -20, -60, 20, 18],
    ['bridge', 0, 23.2, 7, 5],
  ],
  E: [
    ['nave', 36, -41, 36, 19],
    ['square', -1, -1, 19, 12],
  ],
}

// 壁に囲まれた範囲。集落の中心からの相対値で、左、右、上、下の順。
type Yard = readonly [number, number, number, number]
const cathedral: readonly Yard[] = [[11, 54, -52, -30]]
const keep: readonly Yard[] = [[-31, -9, -70, -50]]
const yards: Record<string, readonly Yard[]> = {
  B: [
    [-62, 62, -50, 16],
    [-66, 66, 16, 94],
  ],
  E: [
    [-92, -80, -46, 78],
    [-80, -34, -72, 78],
    [-34, 72, -80, 78],
    [72, 79, -24, 78],
  ],
}
// この壁の内側に立っているか。外から裏へ回った時は、壁を低く切らない。
export function enclosed(b: Pick<Prop, 'id' | 'name'>, p: Pos) {
  const area = b.id[0]!
  const town = centre(area)
  const ground =
    b.name === '主塔の壁'
      ? keep
      : b.name.startsWith('聖堂の') || b.name === '鐘塔の壁'
        ? cathedral
        : (yards[area] ?? [])
  const x = p.x - town.x,
    y = p.y - town.y
  return ground.some(([l, r, t, d]) => x > l && x < r && y > t && y < d)
}

export function monuments(g: Land, seed: number) {
  g.plots ??= []
  for (const [area, walls] of Object.entries(runs)) {
    const town = centre(area)
    const roll = (placeId: string, purpose: string, index = 0) =>
      worldRoll(seed, { version: ruinVersion, regionId: area, placeId, purpose, index })
    let serial = 0
    const put = (
      name: string,
      x: number,
      y: number,
      w: number,
      h: number,
      stage?: number,
      angle?: number,
    ) => {
      const p: Prop = {
        x: town.x + x,
        y: town.y + y,
        floor: 0,
        id: `${area}-stone-${serial++}`,
        kind: 'stone',
        name,
        w,
        h,
        hp: 1,
        items: [],
      }
      if (stage) p.stage = stage
      if (angle !== undefined) p.angle = angle
      g.props.push(p)
      return p
    }
    for (const [i, run] of walls.entries()) build(run, i)
    function build(run: Run, i: number) {
      const flat = run.from[1] === run.to[1]
      const line = flat ? run.from[1] : run.from[0]
      const ends = flat ? [run.from[0], run.to[0]] : [run.from[1], run.to[1]]
      const lo = Math.min(...ends),
        hi = Math.max(...ends)
      const holes = run.gate ? crossings(g, town, flat, line, lo, hi, run.gate) : []
      let start = lo
      for (const hole of [...holes, { from: hi, to: hi }]) {
        const length = hole.from - start
        if (length > 0.1) {
          const n = Math.max(1, Math.round(length / 4.2)),
            span = length / n
          for (let j = 0; j < n; j++) {
            const u = start + span * (j + 0.5)
            const key = `run${i}`
            // 崩れた区間は人が乗り越えられない高さの石だけが残る。
            const fallen = roll(key, 'breach', serial) < (run.breach ?? 0)
            const stage = fallen
              ? 150 + Math.round(roll(key, 'rubble', serial) * 90)
              : Math.round(run.height * (0.88 + roll(key, 'top', serial) * 0.12))
            if (flat) put(run.name, u, line, span, run.thick, stage)
            else put(run.name, line, u, run.thick, span, stage)
          }
        }
        if (hole.from !== hi && run.towers)
          for (const side of [-1, 1]) {
            const u = (side < 0 ? hole.from : hole.to) + side * 1.55
            const stage = run.height + 190 - Math.round(roll('gate' + i, 'tower', side + 1) * 240)
            if (flat) put('城壁塔', u, line, 3.1, 3.6, stage)
            else put('城壁塔', line, u, 3.6, 3.1, stage)
          }
        start = hole.to
      }
    }
    if (area === 'B') {
      for (const [x, y] of [
        [-62, -50],
        [62, -50],
        [-62, 14.4],
        [62, 14.4],
        [-66, 94],
        [66, 94],
      ] as const)
        put('城壁塔', x, y, 5, 5, 760 - Math.round(roll('tower' + x + y, 'top') * 300))
      put('瓦礫', -27, -65.5, 3.4, 2.4)
      put('瓦礫', -13, -56, 2.4, 1.8)
      put('焼けた柱', -20, -58, 0.34, 0.34)
      put('焼けた柱', -20, -64, 0.34, 0.34)
    } else {
      for (const [x, y] of [
        [-92, 78],
        [79, 78],
        [-92, -46],
        [-80, -72],
        [-34, -80],
        [72, -80],
        [79, -24],
        [79, 34],
        [-92, 34],
      ] as const)
        put('城壁塔', x, y, 5, 5, 720 - Math.round(roll('tower' + x + y, 'top') * 260))
      for (let j = 0; j < 6; j++)
        for (const side of [-1, 1]) {
          const x = 22 + j * 5.4,
            y = -41 + side * 4.7
          if (roll('nave', 'pillar' + side, j) < 0.2) put('瓦礫', x, y, 1.9, 1.5)
          else
            put(
              '聖堂の柱',
              x,
              y,
              1.15,
              1.15,
              380 + Math.round(roll('nave', 'rise' + side, j) * 460),
            )
        }
      // 控え壁は側壁の外に並ぶ。
      for (let j = 0; j < 7; j++)
        for (const side of [-1, 1]) {
          if (side > 0 && (j === 3 || j === 4)) continue
          put('聖堂の壁', 20.5 + j * 5.4, -41 + side * 11.3, 0.9, 1.5, 560)
        }
      put('祭壇', 49, -41, 1.3, 2.8)
      put('処刑台', 6.4, -5, 3.4, 2.6)
    }
    for (const [use, x, y, w, h] of floors[area]!)
      g.plots.push({
        id: `${area}-floor-${use}`,
        use,
        x: town.x + x,
        y: town.y + y,
        floor: 0,
        w,
        h,
        face: 1,
        reach: 0,
        seed: Math.floor(roll(use, 'look') * 4096),
      })
  }
}
// 壁の線と道の交点に、通れる幅の開口を取る。
function crossings(
  g: Land,
  town: Pos,
  flat: boolean,
  line: number,
  lo: number,
  hi: number,
  half: number,
) {
  const found: number[] = []
  for (const { points } of g.roads)
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!
      const [p, q, r, s] = flat
        ? [a.y - town.y, b.y - town.y, a.x - town.x, b.x - town.x]
        : [a.x - town.x, b.x - town.x, a.y - town.y, b.y - town.y]
      if ((p - line) * (q - line) > 0 || p === q) continue
      const at = r + ((line - p) / (q - p)) * (s - r)
      if (at > lo + half && at < hi - half && !found.some((v) => Math.abs(v - at) < half))
        found.push(at)
    }
  return found.toSorted((a, b) => a - b).map((at) => ({ from: at - half, to: at + half }))
}
