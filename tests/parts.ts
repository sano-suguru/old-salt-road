import type { Batch } from '../src/view/batch'
import { stride, type Volume, type Volumes } from '../src/view/volume'

type Point = [number, number, number]
export type Part = {
  model: Volume
  // 部位の画素を世界の位置へ移す。表示と同じ行列を使う。
  at: (this: void, x: number, y: number, z: number) => Point
  dress: { cloth: number; gore: number; flash: number; fade: number }
}
export function parts({ models, data, count }: Volumes, from = 0): Part[] {
  return Array.from({ length: count - from }, (_, n) => {
    const i = (from + n) * stride
    const row = data.slice(i, i + stride)
    return {
      model: models[from + n]!,
      at(x, y, z) {
        const along = (j: number) =>
          row[j]! * x + row[4 + j]! * y + row[8 + j]! * z + row[4 * j + 3]!
        return [along(0), along(1), along(2)]
      },
      dress: { cloth: row[20]!, gore: row[24]!, flash: row[26]!, fade: row[19]! },
    }
  })
}
// 塗られた画素の中心が占める範囲。空の角は含めない。
export function extent(part: Part) {
  const { w, d, h, colors } = part.model
  const low: Point = [Infinity, Infinity, Infinity],
    high: Point = [-Infinity, -Infinity, -Infinity]
  for (let z = 0, i = 3; z < h; z++)
    for (let y = 0; y < d; y++)
      for (let x = 0; x < w; x++, i += 4) {
        if (!colors[i]) continue
        for (const [j, v] of part.at(x + 0.5, y + 0.5, z + 0.5).entries()) {
          low[j] = Math.min(low[j]!, v)
          high[j] = Math.max(high[j]!, v)
        }
      }
  return { low, high }
}
export const highest = (list: Part[]) => Math.max(...list.map((part) => extent(part).high[2]))
export const lowest = (list: Part[]) => Math.min(...list.map((part) => extent(part).low[2]))
export const origin = ({ at, model }: Part) => at(...model.pivot)

const ids = new WeakMap<Volume, number>()
let next = 1
// 面と断面のうち、GPUへ送る値すべて。描画内容が同じかを比べる。
export function picture(p: Batch) {
  const { models, data, count } = p.volumes
  const faces = p.data.subarray(0, p.count * 28),
    rows = data.subarray(0, count * stride)
  const all = new Float32Array(faces.length + rows.length + count)
  all.set(faces)
  all.set(rows, faces.length)
  for (let i = 0; i < count; i++) {
    const m = models[i]!
    let id = ids.get(m)
    if (!id) ids.set(m, (id = next++))
    all[faces.length + rows.length + i] = id
  }
  return all
}
