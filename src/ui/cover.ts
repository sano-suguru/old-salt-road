import { settings } from './settings'

// タイトル画面。焼けた村の炉から上がる煙と、街道の入口に立つ弔い人を640×360画素で描く。
const W = 640
const H = 360
const sill = 236
type Tone = readonly [number, number, number]
const tones = (list: string[]) =>
  list.map((c): Tone => {
    const n = parseInt(c.slice(1), 16)
    return [n >> 16, (n >> 8) & 255, n & 255]
  })
const air = tones(['#141113', '#1f1a1a', '#2d2421', '#3f3028', '#553d2e', '#6e4b34', '#8a5a36'])
const soot = tones(['#0a090a', '#131011', '#1e1918', '#2c2422', '#3d322d'])
// 隣り合う段の境目を市松に散らし、帯の縁を溶かす。
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const threshold = (x: number, y: number) => (bayer[(y & 3) * 4 + (x & 3)]! + 0.5) / 16

function random(seed: number) {
  let n = seed
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
// 端がつながる濃淡。煙と靄は、この一枚を違う速さで流して重ねる。
const side = 256
function cloud() {
  const out = new Float32Array(side * side)
  const rand = random(7219)
  let gain = 0.5
  for (let cells = 4; cells <= 64; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, rand)
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const u = (x * cells) / side,
          v = (y * cells) / side
        const i = Math.floor(u),
          j = Math.floor(v)
        const a = u - i,
          b = v - j
        const s = a * a * (3 - 2 * a),
          t = b * b * (3 - 2 * b)
        const at = (p: number, q: number) => grid[((q + j) % cells) * cells + ((p + i) % cells)]!
        const top = at(0, 0) + (at(1, 0) - at(0, 0)) * s
        const low = at(0, 1) + (at(1, 1) - at(0, 1)) * s
        out[y * side + x]! += (top + (low - top) * t) * gain
      }
    gain /= 2
  }
  return out
}

function layer(draw: (pen: ReturnType<typeof brush>) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  draw(brush(c))
  return canvas
}
function brush(c: CanvasRenderingContext2D) {
  function rect(color: string, x: number, y: number, w = 1, h = 1) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
  }
  function line(color: string, x: number, y: number, u: number, v: number, t = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))))
    for (let i = 0; i <= n; i++) rect(color, x + ((u - x) * i) / n, y + ((v - y) * i) / n, t, t)
  }
  // 走査線で塗り、斜めの縁にも中間色を入れない。
  function shape(color: string, ...xy: number[]) {
    const ys = xy.filter((_, i) => i % 2)
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const edge: number[] = []
      for (let i = 0; i < xy.length; i += 2) {
        const j = (i + 2) % xy.length
        const a = xy[i + 1]!,
          b = xy[j + 1]!
        if (a > y !== b > y) edge.push(xy[i]! + ((xy[j]! - xy[i]!) * (y - a)) / (b - a))
      }
      edge.sort((a, b) => a - b)
      for (let i = 0; i + 1 < edge.length; i += 2) rect(color, edge[i]!, y, edge[i + 1]! - edge[i]!)
    }
  }
  return { rect, line, shape }
}
type Pen = ReturnType<typeof brush>

// 枯れ木。葉は一枚もなく、枝先ほど細かく折れる。
function tree(p: Pen, rand: () => number, x: number, y: number, tall: number, color: string) {
  const grow = (u: number, v: number, angle: number, length: number, thick: number) => {
    const s = u + Math.cos(angle) * length,
      t = v + Math.sin(angle) * length
    p.line(color, u, v, s, t, thick)
    if (length < 4) return
    const forks = rand() < 0.35 ? 3 : 2
    for (let i = 0; i < forks; i++)
      grow(s, t, angle + (rand() - 0.5) * 1.5, length * (0.55 + rand() * 0.25), thick * 0.6)
  }
  grow(x, y, -Math.PI / 2 + (rand() - 0.5) * 0.3, tall * 0.34, Math.max(1, tall / 22))
}
// 屋根の落ちた家。残った垂木が空に突き出す。
function ruin(
  p: Pen,
  rand: () => number,
  x: number,
  y: number,
  w: number,
  h: number,
  burnt: number,
) {
  const wall = '#14100f',
    timber = '#0b0909',
    rim = '#4a3021'
  const eave = y - h * 0.48,
    ridge = y - h
  p.shape(wall, x, y, x, eave, x + w, eave, x + w, y)
  p.shape(wall, x, eave, x + w * 0.5, ridge, x + w, eave)
  const gap = x + w * (0.25 + rand() * 0.2)
  // 焼け抜けた所を空の色へ戻さず、奥の煤で埋める。
  p.shape('#1d1715', gap, eave, gap + w * 0.18, ridge + h * 0.12, gap + w * burnt, eave)
  for (let i = 0; i <= 5; i++) {
    const u = x + (w * i) / 5,
      top = ridge + (Math.abs(i - 2.5) / 2.5) * h * 0.52
    const snapped = rand() * burnt * h * 0.3
    p.line(timber, u, eave, u + (2.5 - i) * 0.8, top - 3 + snapped, 1.6)
  }
  p.line(timber, x - 2, eave, x + w * 0.5, ridge - 1, 2)
  if (burnt < 0.5) p.line(timber, x + w + 2, eave, x + w * 0.5, ridge - 1, 2)
  // 炉の明かりが当たる側にだけ、鈍い縁を付ける。
  p.line(rim, x + w - 1, eave + 1, x + w - 1, y - 2)
  for (let i = 0; i < 3; i++)
    p.rect('#070606', x + w * (0.2 + i * 0.27), y - h * 0.3, w * 0.09, h * 0.14 + rand() * 3)
}
function church(p: Pen) {
  const black = '#0c0a0a',
    dim = '#171311',
    rim = '#5a3823'
  // 塔の頂は欠け、十字架は傾いたまま残る。
  p.shape(black, 404, 240, 404, 128, 409, 117, 413, 121, 418, 104, 424, 112, 431, 108, 436, 240)
  p.shape(dim, 407, 240, 407, 134, 430, 134, 430, 240)
  p.line(black, 417, 106, 420, 84, 2)
  p.line(black, 413, 91, 425, 94, 2)
  p.shape('#050505', 412, 160, 412, 146, 418, 139, 424, 146, 424, 160)
  // 鐘は撞木を失い、片側だけで下がっている。
  p.shape('#2a1e17', 415, 157, 417, 148, 421, 148, 424, 156)
  p.line(rim, 431, 109, 435, 236)
  p.shape(black, 436, 240, 436, 184, 474, 162, 512, 190, 512, 240)
  for (let i = 0; i < 7; i++)
    p.line('#070606', 440 + i * 11, 188, 446 + i * 9, 166 + Math.abs(i - 3) * 4, 1.4)
  p.line(rim, 474, 162, 511, 189)
  for (const x of [450, 470, 490])
    p.shape('#050505', x, 226, x, 206, x + 4, 199, x + 8, 206, x + 8, 226)
}
// 炉の煙突。村で唯一、火の入っている所。
function stack(p: Pen) {
  p.shape('#0a0808', 523, 242, 526, 150, 539, 150, 544, 242)
  p.shape('#0a0808', 523, 152, 523, 146, 542, 146, 542, 152)
  p.line('#6b3b20', 541, 153, 543, 238)
  for (let y = 160; y < 240; y += 9) p.line('#171110', 526, y, 540, y + 1)
  p.shape('#0b0909', 500, 244, 500, 216, 566, 216, 572, 244)
  p.rect('#7d3a18', 548, 226, 9, 9)
  p.rect('#c06a25', 550, 229, 5, 6)
  p.rect('#0b0909', 552, 226, 1, 9)
}
function gallows(p: Pen) {
  const wood = '#070606'
  p.line(wood, 352, 258, 352, 196, 3)
  p.line(wood, 350, 197, 384, 199, 3)
  p.line(wood, 353, 211, 365, 199, 2)
  p.line(wood, 379, 200, 379, 211)
  // 吊られた者。首は長く伸び、足先が地面を向く。
  p.rect(wood, 377, 211, 5, 5)
  p.line(wood, 379, 214, 381, 219, 2)
  p.shape(wood, 376, 219, 384, 219, 383, 234, 385, 243, 381, 243, 380, 235, 378, 244, 375, 243)
}
function pilgrim(p: Pen) {
  // 背を向けた弔い人。外套の右の縁だけが灯に浮かぶ。
  const x = 446,
    y = 330
  p.shape(
    '#060505',
    x - 7,
    y - 62,
    x - 4,
    y - 70,
    x + 3,
    y - 71,
    x + 8,
    y - 64,
    x + 9,
    y - 54,
    x - 8,
    y - 54,
  )
  p.shape(
    '#0a0807',
    x - 9,
    y - 55,
    x + 10,
    y - 56,
    x + 15,
    y - 30,
    x + 17,
    y,
    x - 15,
    y + 1,
    x - 13,
    y - 28,
  )
  p.shape('#110d0b', x - 3, y - 50, x + 5, y - 50, x + 9, y - 2, x - 7, y - 2)
  p.shape('#0c0908', x - 17, y - 42, x - 8, y - 46, x - 6, y - 26, x - 16, y - 24)
  p.line('#3a2718', x - 16, y - 41, x - 9, y - 45)
  p.line('#0a0807', x + 11, y - 50, x + 22, y - 40, 4)
  p.line('#c58a45', x + 9, y - 63, x + 10, y - 55)
  p.line('#a8713a', x + 11, y - 53, x + 17, y - 30)
  p.line('#6e4626', x + 16, y - 28, x + 18, y - 3)
  p.line('#8a6a4a', x + 22, y - 41, x + 24, y - 39, 2)
  p.rect('#d8c08a', x + 23, y - 46, 2, 6)
}
const candle = { x: 470, y: 280 }
const put = (data: Uint8ClampedArray, i: number, [r, g, b]: Tone, a = 255) => {
  data[i] = r
  data[i + 1] = g
  data[i + 2] = b
  data[i + 3] = a
}
const edge = (x: number) =>
  286 + Math.sin(x / 83) * 9 + Math.sin(x / 19) * 2 - Math.max(0, 250 - x) * 0.12

export function cover(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  const field = cloud()
  const sample = (x: number, y: number) =>
    field[(Math.floor(y) & (side - 1)) * side + (Math.floor(x) & (side - 1))]!
  const back = c.createImageData(W, H)
  // 低く垂れた煤の空。炉のある東の地平だけが、火の色に濁る。
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const low = Math.min(1, y / sill)
      const fire = Math.exp(-(((x - 520) / 190) ** 2)) * low ** 3
      const v = 0.7 + low ** 1.6 * 2.9 + fire * 2.6 + (sample(x * 0.7, y * 1.9) - 0.5) * 2.6
      const step = Math.floor(Math.max(0, Math.min(6, v)) + threshold(x, y) - 0.5)
      put(back.data, (y * W + x) * 4, air[Math.max(0, Math.min(6, step))]!)
    }
  const rand = random(40317)
  const ridge = layer((p) => {
    for (let x = 0; x < W; x++) {
      const y = 214 + Math.sin(x / 61) * 11 + Math.sin(x / 23 + 2) * 4 + rand() * 2
      p.rect('#191412', x, y, 1, H - y)
    }
    for (let i = 0; i < 26; i++) {
      const x = rand() * W
      tree(p, rand, x, 222 + Math.sin(x / 61) * 11, 16 + rand() * 20, '#14100f')
    }
  })
  const village = layer((p) => {
    for (const [x, w, h, burnt] of [
      [262, 44, 40, 0.7],
      [306, 38, 34, 0.3],
      [574, 46, 44, 0.6],
      [612, 40, 36, 0.2],
      [352, 40, 32, 0.8],
    ] as const)
      ruin(p, rand, x, 246, w, h, burnt)
    church(p)
    stack(p)
    for (let x = 0; x < W; x++) {
      const y = 243 + Math.sin(x / 47) * 3 + rand() * 2
      p.rect('#100d0c', x, y, 1, H - y)
    }
    gallows(p)
    for (let i = 0; i < 46; i++) {
      const x = 236 + rand() * 400
      p.line('#0a0808', x, 252, x + rand() * 4 - 2, 243 - rand() * 7)
    }
  })
  const near = layer((p) => {
    for (let x = 0; x < W; x++) {
      const y = edge(x) + rand() * 3
      p.rect('#0b0908', x, y, 1, H - y)
    }
    // 灯のまわりだけ、轍と石が見える。
    for (let i = 0; i < 2400; i++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand())
      const x = candle.x - 6 + Math.cos(a) * r * 96,
        y = 333 + Math.sin(a) * r * 25
      if (y < edge(x) + 4 || rand() < r * 0.85) continue
      const rut = Math.abs(((x - 380 - (y - 290) * 0.4) % 44) - 22) < 5
      const color = rut ? '#130e0b' : r < 0.35 ? '#5b4029' : r < 0.62 ? '#38281c' : '#221914'
      p.rect(color, x, y, 1 + rand() * 4, 1)
    }
    for (const [x, tall] of [
      [40, 170],
      [158, 118],
      [628, 150],
    ] as const)
      tree(p, rand, x, 312, tall, '#060505')
    // 杭に刺した道標代わりの骨と、傾いた墓標。
    for (const [x, y, lean] of [
      [214, 306, -4],
      [252, 300, 3],
      [566, 316, 5],
      [596, 312, -3],
      [536, 304, 2],
    ] as const) {
      p.line('#070606', x, y, x + lean, y - 27, 2.4)
      p.line(
        '#070606',
        x + lean * 0.7 - 7,
        y - 19 + lean * 0.4,
        x + lean * 0.7 + 8,
        y - 19 - lean * 0.4,
        2,
      )
    }
    for (let i = 0; i < 900; i++) {
      const x = rand() * W
      if (Math.abs(x - candle.x) < 52) continue
      p.line('#070606', x, edge(x) + 5 + rand() * 40, x + rand() * 6 - 3, edge(x) - rand() * 9)
    }
    pilgrim(p)
  })
  // 三本の煙。中央の炉だけが太く、村全体へ蓋をするように流れる。
  const plumes = [
    { x: 532, y: 148, width: 8, spread: 0.42, lean: -0.62, tone: 3, body: 2.3 },
    { x: 288, y: 210, width: 3, spread: 0.13, lean: -0.42, tone: 2, body: 1.7 },
    { x: 598, y: 206, width: 3, spread: 0.12, lean: -0.46, tone: 2, body: 1.7 },
  ]
  const veil = c.createImageData(W, sill)
  const veilCanvas = document.createElement('canvas')
  veilCanvas.width = W
  veilCanvas.height = sill
  const veilPen = veilCanvas.getContext('2d')!
  function smoke(t: number) {
    const { data } = veil
    data.fill(0)
    for (const { x, y, width, spread, lean, tone, body } of plumes)
      for (let v = y; v >= 0; v--) {
        const up = y - v
        const center = x + lean * up ** 1.22 * 0.42 + (sample(v * 0.9, t * 5 + x) - 0.5) * up * 0.16
        const half = width + up * spread
        for (let u = Math.max(0, Math.floor(center - half)); u < Math.min(W, center + half); u++) {
          const e = 1 - Math.abs(u - center) / half
          const n = sample((u - center) * 0.8 + x, v * 0.85 + t * 11) - 0.5
          const m = sample(u * 2.1, v * 2 + t * 19) - 0.5
          const d = e * body + n * 2.6 + m * 0.7 - up * 0.0016
          if (d < 0.42 + threshold(u, v) * 0.32) continue
          // 炉に近い煙の下側は、わずかに火の色を受ける。
          const lit = n * 5 + m * 3 + tone - 1.4 - up / 130
          const i = (v * W + u) * 4
          put(data, i, soot[Math.max(0, Math.min(4, Math.floor(lit + threshold(u, v))))]!)
          if (up < 40 && tone > 2 && e < 0.5 && u > center && threshold(u, v) > up / 40)
            put(data, i, air[5]!)
        }
      }
    veilPen.putImageData(veil, 0, 0)
  }
  const mist = c.createImageData(W, 90)
  const mistCanvas = document.createElement('canvas')
  mistCanvas.width = W
  mistCanvas.height = 90
  const mistPen = mistCanvas.getContext('2d')!
  function fog(t: number) {
    mist.data.fill(0)
    for (let y = 0; y < 90; y++) {
      const band = Math.sin((y / 90) * Math.PI)
      for (let x = 0; x < W; x++) {
        const d = sample(x * 0.55 + t * 3, y * 2.6 + 40) * band
        if (d < 0.4 + threshold(x, y) * 0.2) continue
        put(mist.data, (y * W + x) * 4, d > 0.62 ? air[3]! : air[2]!)
      }
    }
    mistPen.putImageData(mist, 0, 0)
  }
  function draw(t: number) {
    c.putImageData(back, 0, 0)
    c.drawImage(ridge, 0, 0)
    smoke(t)
    c.drawImage(veilCanvas, 0, 0)
    c.drawImage(village, 0, 0)
    fog(t)
    c.drawImage(mistCanvas, 0, 222)
    c.drawImage(near, 0, 0)
    const flicker = settings.flash ? sample(t * 90, 7) - 0.5 : 0
    const p = brush(c)
    for (let i = 5; i > 0; i--)
      for (let y = -i * 5; y <= i * 5; y++)
        for (let x = -i * 5; x <= i * 5; x++) {
          const r = Math.hypot(x, y) / (i * 5)
          if (r < 1 && threshold(candle.x + x, candle.y + y) < (1 - r) * (0.34 + flicker * 0.12))
            p.rect(i > 3 ? '#1d130d' : i > 1 ? '#3b2616' : '#7a4c24', candle.x + x, candle.y + y)
        }
    p.rect('#c8742c', candle.x - 1, candle.y - 1, 3, 4)
    p.rect('#f0c878', candle.x, candle.y - 3 - Math.round(flicker), 1, 5)
  }
  let last = -Infinity
  function loop(now: number) {
    requestAnimationFrame(loop)
    // 毎秒8枚で足りる。ゲームの描画中とタブの裏では描かない。
    if (canvas.hidden || document.hidden || now - last < 125) return
    last = now
    draw(now / 1000)
  }
  draw(0)
  requestAnimationFrame(loop)
}

// 題名。古い活字の縁を欠けさせ、下に抜けた線から蝋を垂らす。
export async function wordmark() {
  const canvas = document.createElement('canvas')
  canvas.width = 236
  canvas.height = 84
  canvas.setAttribute('aria-hidden', 'true')
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  await document.fonts.load('56px "Road Title"', '弔いの灯')
  c.font = '56px "Road Title"'
  c.textBaseline = 'top'
  c.fillText('弔いの灯', 4, 4)
  const image = c.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = image
  const rand = random(918)
  const solid = (x: number, y: number) =>
    x >= 0 && x < canvas.width && y >= 0 && y < 68 && data[(y * canvas.width + x) * 4 + 3]! > 118
  const filled = Array.from({ length: canvas.height }, (_, y) =>
    Array.from({ length: canvas.width }, (_unused, x) => solid(x, y)),
  )
  c.clearRect(0, 0, canvas.width, canvas.height)
  const p = brush(c)
  filled.forEach((row, y) =>
    row.forEach((on, x) => {
      if (!on) return
      const rim = !filled[y - 1]?.[x] || !row[x - 1] || !row[x + 1] || !filled[y + 1]?.[x]
      if (rim && rand() < 0.13) return
      const worn = rand() < 0.035
      p.rect(worn ? '#6f6350' : y < 26 + rand() * 18 ? '#cbbd9b' : '#a9977a', x, y)
      // 下へ抜けた縁の一部から、細い滴が伸びる。
      if (!filled[y + 1]?.[x] && y > 34 && rand() < 0.055) {
        const drip = 3 + Math.floor(rand() ** 2 * 15)
        for (let i = 1; i <= drip; i++) p.rect(i > drip - 2 ? '#8d7c5d' : '#a08e6d', x, y + i)
        p.rect('#8d7c5d', x, y + drip, 2, 2)
      }
    }),
  )
  return canvas
}
