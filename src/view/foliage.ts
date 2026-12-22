import { noise } from '../world/noise'

// 草の既存の枠（岸・岩用の左上16角）を残す。同じ面の上2列に下草、残りの32角に枝葉を焼く。
export function foliage(out: Uint8ClampedArray, size: number, layer: number) {
  function frame(id: number, side: number) {
    const left = (id * side) % size,
      top = Math.floor((id * side) / size) * side
    function dot(u: number, v: number, color: number) {
      const x = Math.round(u),
        y = Math.round(v)
      if (x < 1 || y < 1 || x >= side - 1 || y >= side) return
      const k = ((layer * size + y + top) * size + left + x) * 4
      out[k] = color >> 16
      out[k + 1] = (color >> 8) & 255
      out[k + 2] = color & 255
      out[k + 3] = 255
    }
    function line(x: number, y: number, u: number, v: number, color: number) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))))
      for (let i = 0; i <= n; i++) dot(x + ((u - x) * i) / n, y + ((v - y) * i) / n, color)
    }
    return { dot, line }
  }
  for (let id = 1; id < 16; id++) {
    const { dot, line } = frame(id, 16)
    const rush = id === 6 || id === 7,
      fern = id === 4 || id === 5,
      bloom = id >= 8 && id <= 10
    for (let i = 0; i < (fern ? 5 : 9); i++) {
      const r = noise(id, i),
        s = noise(i, id + 83),
        base = 6 + r * 4,
        x = 1 + s * 13,
        y = (rush ? 3 : fern ? 5 : 7) + r * 6,
        bend = (x + base) * 0.5,
        knee = (15 + y) * 0.5 - (rush ? 0 : 2)
      line(base, 15, bend, knee, bloom ? 0x607a28 : 0x7c776d)
      line(bend, knee, x, y, bloom ? 0x89a433 : r < 0.45 ? 0xfaffdb : 0xc6cead)
      if (fern)
        for (let j = 0; j < 4; j++) {
          const u = bend + ((x - bend) * j) / 4,
            v = knee + ((y - knee) * j) / 4
          dot(u - 1, v + 1, 0xd4d893)
          dot(u + 1, v - 1, 0xfafac0)
        }
    }
    if (rush || bloom || id >= 11) {
      for (let i = 0; i < 1 + (id % 3); i++) {
        const x = 3 + 4 * i + noise(id, i) * 2,
          y = 2 + noise(id + 39, i) * 5
        line(8, 15, x, y, bloom ? 0x718336 : 0xccbc79)
        if (rush || id >= 11) {
          line(x, y + 3, x - 1, y, rush ? 0x9d5a37 : 0xffefa9)
        } else {
          dot(x + 1, y, 0xdedabc)
          dot(x, y + 1, 0xa89578)
          dot(x, y, 0xffffff)
        }
      }
    }
  }
  // 樅の枝を根元から先へなで下ろす。低い枝は先が少し持ち上がり、葉の間から空が抜ける。
  for (let id = 4; id <= 6; id++) {
    const { line } = frame(id, 32)
    for (let i = 0; i < 29; i++) {
      const t = i / 28,
        x = 1 + i,
        y = 3 + 14 * t + (6 - id) * 3 * t * (1 - t) + Math.sin(t * 4 + id) * 2,
        drop = (5 + noise(id, i) * 11) * (1 - 0.72 * t)
      const tip = Math.min(30, y + drop)
      line(x, y, x + 2, tip, 0x7f8c85)
      line(x, y, x + 2, y + drop * 0.63, 0xadb79e)
      line(x, y - 0.2, x + 2, y - 2 * noise(i, id), i % 4 === 0 ? 0xfff3b4 : 0xccd8ac)
    }
  }
  // 梢の頂芽。左右の枝をわずかにずらす。
  const leader = frame(7, 32)
  leader.line(16, 1, 16, 28, 0x747969)
  for (let i = 0; i < 10; i++) {
    const d = i % 2 ? 1 : -1
    for (let j = 0; j <= 4 + i; j++) {
      const x = 16 + d * j,
        y = 2 + i * 1.94 + j * 0.73
      leader.line(x, y, x, y + 5, 0x68756a)
      leader.line(x, y, x + d * 2, y - 2, j % 3 === 0 ? 0xe8f3b8 : 0xadbc97)
    }
  }
  // 楡は一枚の球にせず、重なる小さい葉群に明暗とふちの欠けを付ける。
  for (let id = 8; id < 11; id++) {
    const { dot } = frame(id, 32)
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4 + id,
        l = 10 * Math.sqrt(i / 20),
        u = 16 + Math.cos(a) * l,
        v = 16 + Math.sin(a) * l,
        w = 4 + noise(i, id) * 4
      for (let x = -8; x <= 8; x++)
        for (let y = -7; y <= 7; y++) {
          const n = noise(u + x + id, v + y)
          if (x * x + y * y * 1.4 < (w + n * 4 - 2) ** 2) {
            const light = (n - 0.5) * 0.55 - y / w - v * 0.04
            dot(
              u + x,
              v + y,
              light < -0.9
                ? 0x778186
                : light < -0.4
                  ? 0xa6b199
                  : light < 0.15
                    ? 0xcdcfb0
                    : 0xfff3c2,
            )
          }
        }
    }
  }
  const hanging = frame(11, 32)
  for (let i = 0; i < 7; i++) {
    const height = 13 + noise(i, 7) * 17
    for (let j = 0; j <= height; j++) {
      const x = 4 + i * 3.7 + Math.sin(i + j * 0.29) * 1.2
      hanging.dot(x, j, 0x979a68)
      if (noise(i, j) > 0.45) hanging.line(x, j, x - 1, j + 2, i % 2 === 0 ? 0xfaf1c2 : 0xc4ce98)
    }
  }
  // 林床の落葉。丸い境界を作らず、外ほど土が見える。
  const duff = frame(12, 32)
  for (let y = 0; y < 31; y++)
    for (let x = 0; x < 31; x++) {
      const r = noise(x, y)
      const d = Math.hypot(x - 16, y - 16) + r * 7 + noise(x >> 2, y >> 2) * 4
      if (d < 15) duff.dot(x, y, r < 0.12 ? 0xfbd08a : r < 0.58 ? 0xbbb4a0 : 0x777774)
    }
}
