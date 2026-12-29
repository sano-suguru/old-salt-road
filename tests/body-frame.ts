import { stride, type Volumes } from '../src/body/core/volume.ts'

type Frame = { out: Volumes; spots: unknown }

export const numbers = ({ out, spots }: Frame) =>
  JSON.stringify([[...out.data.subarray(0, out.count * stride)], spots])

// 鬼火は消えて膜が残るまで断面がない。手足などの位置は従来どおり配列内の null も検出する。
export function finite(all: readonly Frame[], bare = false) {
  return all.every(({ out, spots }) => {
    if (!bare && !(out.count > 0)) return false
    for (let i = 0; i < out.count * stride; i++) if (!Number.isFinite(out.data[i])) return false
    return !JSON.stringify([spots]).includes('null')
  })
}
