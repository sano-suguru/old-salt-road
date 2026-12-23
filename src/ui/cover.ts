// 暮れかけたアルブルック村を街道の坂から見下ろす。タイトル専用の木版画。
export function cover(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  let seed = 9367
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // 同色の枝が何度も重なる。先端の隙間は塗らず、一つの林を横一列ずつ刷る。
  const mask = new Uint8Array(640 * 360)
  let inked = ''
  function rect(color: string, x: number, y: number, w = 1, h = 1) {
    const u = Math.round(x),
      v = Math.round(y),
      a = Math.round(w),
      b = Math.round(h)
    if (inked) {
      for (let row = Math.max(0, v); row < Math.min(v + b, 360); row++)
        for (let i = Math.max(0, u); i < Math.min(u + a, 640); i++) mask[row * 640 + i] = 1
      return
    }
    c.fillStyle = color
    c.fillRect(u, v, a, b)
  }
  function print() {
    c.fillStyle = inked
    inked = ''
    for (let row = 0; row < 360; row++) {
      let j = row * 640
      const end = j + 640
      while (j < end) {
        if (!mask[j]) {
          j++
          continue
        }
        const start = j
        while (j < end && mask[j]) j++
        c.fillRect(start % 640, row, j - start, 1)
      }
    }
    mask.fill(0)
  }
  function line(color: string, x: number, y: number, u: number, v: number, t = 1) {
    const n = Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v)))
    for (let i = 0; i <= n; i++) rect(color, x + ((u - x) * i) / n, y + ((v - y) * i) / n, t, t)
  }
  function pine(x: number, y: number, height: number, col: string) {
    rect(col, x, y - height, 1, height)
    rect(col, x - height * 0.013, y - height * 0.62, Math.max(1, height * 0.035), height * 0.62)
    for (let j = 1; j < height * 0.91; j++) {
      const width = j * (0.12 + Math.sin(j * 0.44) * 0.043 + rand() * 0.088)
      line(col, x, y - height + j, x - width, y - height + j + width * 0.5, 1 + j * 0.014)
      line(col, x, y - height + j, x + width * 0.8, y - height + j + width * 0.55, 1 + j * 0.012)
    }
  }
  const sky = c.createLinearGradient(0, 0, 0, 169)
  sky.addColorStop(0, '#384854')
  sky.addColorStop(0.37, '#9a8773')
  sky.addColorStop(0.72, '#f0b86e')
  sky.addColorStop(1, '#ffde91')
  c.fillStyle = sky
  c.fillRect(0, 0, 640, 200)
  for (let y = -39; y <= 39; y++) {
    const w = Math.sqrt(39 ** 2 - y * y)
    rect('#fff0b0', 438 - w, 102 + y, 2 * w)
  }
  for (let i = 0; i < 135; i++) {
    const x = rand() * 740 - 100,
      y = rand() * 136,
      w = rand() * 98
    for (let j = 0; j < 6; j++)
      rect(y < 70 ? '#515b5d65' : '#cb856065', x + rand() * w, y + j * 2, w * rand(), rand() * 4)
  }
  for (const [layer, col] of ['#c48c65', '#a5775d', '#876451', '#5d5850', '#43494a'].entries()) {
    inked = col
    let noise = 0
    for (let x = 0; x < 640; x++) {
      noise = noise * 0.986 + rand() * 3 - 1.5
      const y =
        143 +
        layer * 20 -
        72 * Math.min(1, Math.abs(x - 440) / 260) +
        Math.sin(x * 0.025 + layer * 3) * 12 +
        noise
      rect(col, x, y, 1, 360 - y)
      if (layer > 1 && rand() < 0.28) pine(x, y + 2, rand() * (layer - 1) * 6, col)
    }
    print()
  }
  const ink = '#262e31'
  function cottage(x: number, y: number, w: number, h: number, tower = false) {
    const r = tower ? h * 0.77 : w * 0.46
    rect('#ad8661', x, y - h, w, h)
    rect('#64554a', x + w * 0.6, y - h, Math.ceil(w * 0.4), h)
    for (let i = 0; i < r; i++) {
      const d = (i * (w / 2 + 2)) / r
      rect(ink, x + w / 2 - d, y - h - r + i, 2 * d + 1)
      rect('#594438', x + w / 2 - d, y - h - r + i, d * 0.68)
    }
    rect('#302f32', x - 2, y - h, w + 4, 2)
    if (tower) {
      line(ink, x + w / 2, y - h - r - 9, x + w / 2, y - h - r)
      rect(ink, x + w / 2 - 3, y - h - r - 6, 7)
      rect('#392f2b', x + 2, y - h + 5, 2, 6)
      rect('#392f2b', x + 6, y - h + 5, 2, 6)
    } else rect(ink, x + w * 0.82, y - h - r * 0.75, 2, 5)
    for (let j = 3; j < w - 1; j += 5) rect(rand() < 0.4 ? '#ffce74' : ink, x + j, y - 6, 2, 3)
  }
  for (let i = 0; i < 22; i++) pine(328 + rand() * 244, 212, rand() * 31, '#454442')
  cottage(480, 210, 15, 48, true)
  cottage(490, 210, 30, 20)
  for (let i = 0; i < 34; i++)
    cottage(359 + rand() * 187, 213 + i * 0.56, 9 + rand() * 13, 7 + rand() * 9)
  inked = '#303c3c'
  for (let x = 0; x < 640; x++) {
    const y = 220 + Math.sin(x / 33) * 7 + rand() * 4
    rect(inked, x, y, 1, 360 - y)
    if (rand() < 0.24) pine(x, y + 2, rand() * Math.min(62, Math.abs(x - 468) * 0.46), inked)
  }
  print()
  for (let i = 0; i < 140; i++) {
    const w = 20 + i * 0.66,
      x = 446 + Math.sin(i * 0.057) * i * 0.69 - w * 0.5
    rect('#746049', x, 228 + i, w)
    for (let k = 0; k < 9; k++)
      rect(rand() < 0.55 ? '#4e4a40' : '#94704b', x + rand() * w, 228 + i, rand() * 10)
  }
  for (let i = 0; i < 2; i++) {
    const col = i ? '#141f22' : ink
    inked = col
    for (let x = 0; x < 640; x++) {
      const d = Math.min(160, Math.abs(x - 450))
      const y = 276 + 66 * i - d * (0.45 + i * 0.25) + Math.cos(x / 30) * 12 + rand() * 5
      rect(col, x, y, 1, 360 - y)
      if (d > 94 && rand() < 0.15) pine(x, y + 3, rand() * Math.max(12, d - 75) * 2, col)
      if (rand() < 0.6) line(col, x, y, x + rand() * 7 - 3, y - rand() * 13)
    }
    print()
  }
  for (let i = 0; i < 7; i++) {
    const x = 355 + rand() * 60,
      y = 75 + rand() * 39,
      d = 2 + rand() * 4
    line(ink, x - d, y - 2, x, y + 1)
    line(ink, x, y + 1, x + d, y - 1)
  }
  // 山の道が集落の灯りから手前の道標までつながる。
  for (let i = 0; i < 130; i++) {
    const half = 5 + i * 0.46,
      x = 442 + Math.sin(i * 0.065) * i * 0.38 - i * 0.22,
      y = 231 + i
    rect(i < 52 ? '#76634d' : i < 87 ? '#625646' : '#48443d', x - half, y, 2 * half)
    for (let k = 0; k < 10; k++)
      rect(
        rand() < 0.65 ? '#2d313278' : '#c28e525a',
        x - half + rand() * 2 * half,
        y,
        1 + rand() * i * 0.12,
      )
    if (rand() < 0.84)
      for (const sign of [-1, 1]) rect('#392f28ad', x + sign * half * 0.46, y, 1 + i * 0.028)
  }
  for (let i = 0; i < 9; i++) {
    const x = 471 + i * 7,
      y = 247 + i * 7
    line('#23282a', x, y, x + 2, y - 10 - i * 2, 1 + i * 0.4)
    if (i < 8) line('#292a24', x, y - 6 - i * 2, x + 7, y - 1 - i * 2, 1 + i * 0.37)
  }
  const wood = '#211f1b'
  line(wood, 542, 314, 550, 184, 8)
  line('#785135', 542, 312, 550, 185, 2)
  for (let i = -8; i <= 8; i++) line(wood, 504 + Math.abs(i), 205 + i, 573, 210 + i)
  for (let i = -6; i <= 6; i++) line('#302820', 535, 226 + i, 592 - Math.abs(i), 222 + i)
  line('#9f6c42', 512, 197, 573, 202)
  line('#9f6c42', 535, 220, 586, 216)
  rect('#aa8559', 553, 205, 2, 2)
  rect('#aa8559', 553, 224, 2, 2)
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 640,
      y = 265 + rand() * 95
    if (x < 345 || x > 533)
      line(rand() < 0.13 ? '#827045' : '#1a2523', x, y, x + rand() * 6, y - 1 - rand() * 8)
  }
}
