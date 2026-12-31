import { expect, it } from 'vitest'
import { clearance, side } from '../src/art/bake.ts'

it('斜めを含めて最も近い中身までの距離を入れ、色と面の向きを変えない', () => {
  for (const [w, d, h, points] of [
    [side, side, side, [[15, 0, 15]]],
    [
      side,
      3,
      7,
      [
        [0, 2, 0],
        [7, 1, 5],
        [15, 0, 2],
      ],
    ],
    [1, 1, 5, [[0, 0, 2]]],
    [1, 1, 1, [[0, 0, 0]]],
    [2, 3, 4, []],
  ] as const) {
    const data = new Uint8Array(2 * w * d * h)
    const index = (x: number, y: number, z: number) => 2 * (x + w * (y + d * z))
    for (const [x, y, z] of points) data.set([12, 201], index(x, y, z))
    const want = data.slice()
    for (let z = 0; z < h; z++)
      for (let y = 0; y < d; y++)
        for (let x = 0; x < w; x++) {
          const i = index(x, y, z)
          if (!data[i])
            want[i + 1] = Math.min(
              64,
              ...points.map(([a, b, c]) =>
                Math.max(Math.abs(x - a), Math.abs(y - b), Math.abs(z - c)),
              ),
            )
        }
    clearance(data, w, d, h)
    expect(data).toEqual(want)
  }
})
