// 血を汲む塔の位置と、画面の側が毎コマ動かす部品の吊り元。z は地面からの高さ。
export const tower = {
  x: 458.62,
  y: 224.5,
  sacs: [
    { x: -1.75, y: 0.1, z: 13.1, turn: 0, late: false },
    { x: 1.75, y: -0.1, z: 13.1, turn: 2, late: true },
  ],
  bell: { x: 0.1, y: 1.72, z: 12.7 },
} as const
// 塔から出た管が通る点。塔の骨から始まり、8 mごとに柱を立て、最後の柱で袋の灯りになる。
type Run = readonly [x: number, y: number][]
const lines: readonly { from: readonly [number, number]; ways: readonly number[] }[] = [
  // 広場へ下りる線
  { from: [456.78, 227.5], ways: [2.66, 2.85] },
  // 南の家並みへ渡る線
  { from: [461.1, 226.98], ways: [1.98, 2.45] },
]
const long = 8
export const runs: readonly Run[] = lines.map(({ from, ways }) => {
  const all: [number, number][] = [[from[0], from[1]]]
  for (const a of ways) {
    const [x, y] = all[all.length - 1]!
    all.push([x + Math.cos(a) * long, y + Math.sin(a) * long])
  }
  return all
})
