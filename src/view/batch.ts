import { mat } from './palette'
import { Volumes } from './volume'

// 1面は四隅×（位置3、素材、色、柄2）。素材と色は4頂点で共通にする。
export const quadStride = 28
export class Batch {
  data = new Float32Array(4096 * quadStride)
  count = 0
  // 視点の標高。画面の縦位置と日影の範囲を求める。
  datum = 0
  readonly volumes = new Volumes()
  // 水面は波と反射を毎フレーム求めるため、ほかの面から分ける。
  waterFaces: Batch | undefined
  append(other: Pick<Batch, 'data' | 'count'>) {
    if (!other.count) return
    if ((this.count + other.count) * quadStride > this.data.length) {
      const a = new Float32Array((this.count + other.count) * quadStride * 2)
      a.set(this.data)
      this.data = a
    }
    const vertices = other.count * quadStride
    this.data.set(
      other.data.length === vertices ? other.data : other.data.subarray(0, vertices),
      this.count * quadStride,
    )
    this.count += other.count
  }
  quad(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    c: number,
    m = 0,
    u = 1,
    v = 1,
  ) {
    if (m === mat.water && this.waterFaces) {
      this.waterFaces.quad(x, y, z, ax, ay, az, bx, by, bz, c, m, u, v)
      return
    }
    if ((this.count + 1) * quadStride > this.data.length) {
      const d = new Float32Array(this.data.length * 2)
      d.set(this.data)
      this.data = d
    }
    const a = this.data
    const i = this.count++ * quadStride
    const slab = m === mat.plaster && !az && !bz
    // 敷石ごとに模様の別の場所を使う。同じ染みを同じ位置に並べない。
    const left = slab ? (Math.floor(x * 53 + y * 97) & 127) / 128 : 0
    const top =
      m === mat.road ? 0.5 - v * 0.5 : slab ? (Math.floor(y * 71 - x * 31) & 127) / 128 : 0
    // 4頂点の共通値を一度だけ決める。片側の辺が極端に短い面でも
    // 四隅の和の順序を揃え、隣接する面と同じ画素へ丸める。
    a[i] = x
    a[i + 1] = y
    a[i + 2] = z
    a[i + 7] = x + ax
    a[i + 8] = y + ay
    a[i + 9] = z + az
    a[i + 14] = x + bx
    a[i + 15] = y + by
    a[i + 16] = z + bz
    a[i + 21] = x + ax + bx
    a[i + 22] = y + ay + by
    a[i + 23] = z + az + bz
    a[i + 3] = a[i + 10] = a[i + 17] = a[i + 24] = m
    a[i + 4] = a[i + 11] = a[i + 18] = a[i + 25] = c
    a[i + 5] = a[i + 19] = left
    a[i + 12] = a[i + 26] = left + u
    a[i + 6] = a[i + 13] = top
    a[i + 20] = a[i + 27] = v + top
  }
}
