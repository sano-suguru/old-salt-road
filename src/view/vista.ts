// タイトルの夜景。tools/vista.ts が描いた絵に、鼓動に合わせて地面の下を走る光と、都の灯りを重ねる。
const W = 640,
  H = 360
export class Vista {
  readonly canvas = document.createElement('canvas')
  private pen: CanvasRenderingContext2D
  private image: ImageData
  private base: Uint8ClampedArray | undefined
  private spots = new Uint8Array(0)
  private counts = [0, 0]
  constructor() {
    this.canvas.width = W
    this.canvas.height = H
    this.pen = this.canvas.getContext('2d', { willReadFrequently: true })!
    this.image = this.pen.createImageData(W, H)
  }
  async load(base: string) {
    const [picture, data] = await Promise.all([
      fetch(`${base}packs/vista.png`).then(async (r) => createImageBitmap(await r.blob())),
      fetch(`${base}packs/vista.bin`).then((r) => r.arrayBuffer()),
    ])
    this.pen.drawImage(picture, 0, 0)
    this.base = this.pen.getImageData(0, 0, W, H).data
    const v = new DataView(data)
    this.counts = [v.getUint32(0, true), v.getUint32(4, true)]
    this.spots = new Uint8Array(data, 8)
  }
  get ready() {
    return !!this.base
  }
  // since は、最後の鼓動からの秒。光は心臓から外へ広がる。
  draw(seconds: number, since: number, flash: number) {
    if (!this.base) return
    const { data } = this.image,
      { spots } = this
    data.set(this.base)
    const wave = since * 420
    let q = 0
    for (let n = this.counts[0]!; n--; q += 5) {
      const u = wave - spots[q + 3]! * 3.9,
        lead = u > 0 ? Math.exp(-u / 330) * Math.min(1, u / 36) : 0
      const k = (spots[q + 4]! / 200) * (0.2 + (0.4 + 0.6 * flash) * lead)
      const i = (spots[q]! | (spots[q + 1]! << 8) | (spots[q + 2]! << 16)) * 4
      data[i] = data[i]! + 250 * k
      data[i + 1] = data[i + 1]! + 88 * k * k + 26 * k
      data[i + 2] = data[i + 2]! + 26 * k * k
    }
    for (let n = this.counts[1]!; n--; q += 5) {
      const kind = spots[q + 4]! >= 160,
        k = 0.66 + 0.34 * Math.sin(seconds * 1.7 + spots[q + 3]!) * flash
      const i = (spots[q]! | (spots[q + 1]! << 8) | (spots[q + 2]! << 16)) * 4
      const [r, g, b] = kind ? [236, 92, 34] : [250, 184, 92]
      data[i] = Math.max(data[i]!, r * k)
      data[i + 1] = Math.max(data[i + 1]!, g * k)
      data[i + 2] = Math.max(data[i + 2]!, b * k)
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const f = 0.12 / (1 + x * x + y * y),
            j = i + (y * W + x) * 4
          data[j] = data[j]! + r * f * k
          data[j + 1] = data[j + 1]! + g * f * k * 0.8
          data[j + 2] = data[j + 2]! + b * f * k * 0.6
        }
    }
    this.pen.putImageData(this.image, 0, 0)
  }
}
