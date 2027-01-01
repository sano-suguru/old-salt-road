const W = 640,
  H = 360
// 絵に、動く光を重ねて見せる。
export class Picture {
  readonly canvas = document.createElement('canvas')
  pen: CanvasRenderingContext2D
  constructor() {
    this.canvas.width = W
    this.canvas.height = H
    this.pen = this.canvas.getContext('2d', { willReadFrequently: true })!
  }
}
export const fetchPicture = async (url: string) =>
  createImageBitmap(await (await fetch(url)).blob())
// タイトルの遠景。tools/isle.ts が描いた、光る前の絵と、光る所。
export const sights = (base: string): Promise<[ImageBitmap, ImageBitmap]> =>
  Promise.all([fetchPicture(`${base}packs/isle.png`), fetchPicture(`${base}packs/isleGlow.png`)])
