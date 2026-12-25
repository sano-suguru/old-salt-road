import zlib from 'node:zlib'

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
function crc(b: Uint8Array) {
  let c = 0xffffffff
  for (const v of b) c = table[(c ^ v) & 255]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
// 8ビットの画像を書き出す。many は1画素の値の数で、3は RGB、4は透明度付き。
export function png(w: number, h: number, rgb: Uint8Array, many: 3 | 4 = 3) {
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(4),
      tail = Buffer.alloc(4),
      data = Buffer.concat([Buffer.from(type), body])
    head.writeUInt32BE(body.length)
    tail.writeUInt32BE(crc(data))
    return Buffer.concat([head, data, tail])
  }
  const size = Buffer.alloc(13)
  size.writeUInt32BE(w)
  size.writeUInt32BE(h, 4)
  size.set([8, many === 4 ? 6 : 2, 0, 0, 0], 8)
  const line = w * many,
    raw = Buffer.alloc((line + 1) * h)
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * line, (y + 1) * line), y * (line + 1) + 1)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', size),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
