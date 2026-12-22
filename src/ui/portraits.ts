import type { Job } from '../game/model'

// 旅支度の木版画。空と稜線の上に、肩袋、身なり、手にする武具の順で重ねる。
const ink = '#182025',
  iron = '#647681',
  shine = '#e4e9d3',
  gold = '#e9b65c',
  bronze = '#a67539'
const leather = '#734128',
  oak = '#af6f37',
  red = '#b7422b',
  thread = '#edcf94'
const ground = {
  従士: ['#765450', '#b07656', '#dda361', '#ffdc8f', '#965742', '#563f40', '#342d34'],
  弓兵: ['#324c55', '#557177', '#8e9b88', '#d5c594', '#576c60', '#304e49', '#1b3432'],
  工兵: ['#77564a', '#ac7756', '#ce935d', '#fbd884', '#985b46', '#64413b', '#3d2c2e'],
  修道騎士: ['#424452', '#75717a', '#ae8b80', '#f8b573', '#80575c', '#4e3d50', '#302939'],
} as const
export function portrait(job: Job) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 64
  canvas.setAttribute('aria-hidden', 'true')
  const c = canvas.getContext('2d')!
  const archer = job === '弓兵',
    monk = job === '修道騎士',
    worker = job === '工兵'
  if (worker || monk) {
    c.translate(96, 0)
    c.scale(-1, 1)
  }
  function rect(color: string, x: number, y: number, w = 1, h = 1) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function line(color: string, x: number, y: number, u: number, v: number, thick = 1) {
    const count = Math.max(1, Math.abs(x - u), Math.abs(y - v))
    for (let i = 0; i <= count; i++)
      rect(color, x + ((u - x) * i) / count, y + ((v - y) * i) / count, thick, thick)
  }
  // 整数の走査線で塗り分け、斜めの縁にも中間色を入れない。
  function shape(color: string, ...xy: number[]) {
    const edge: number[] = []
    for (let y = 0; y < 64; y++) {
      edge.length = 0
      for (let i = 0; i < xy.length; i += 2) {
        const j = (i + 2) % xy.length
        const a = xy[i + 1]!,
          b = xy[j + 1]!
        if (a > y === b > y) continue
        edge.push(Math.round(xy[i]! + ((xy[j]! - xy[i]!) * (y - a)) / (b - a)))
      }
      edge.sort((a, b) => a - b)
      for (let x = 0; x + 1 < edge.length; x += 2) rect(color, edge[x]!, y, edge[x + 1]! - edge[x]!)
    }
  }
  const [cloud, sky, haze, light, ridge, trees, bark] = ground[job]
  rect(cloud, 0, 0, 96, 64)
  rect(sky, 0, 7, 96, 55)
  rect(haze, 0, 17, 96, 42)
  rect(light, 0, 26, 96, 36)
  for (let y = -8; y <= 8; y++) {
    const w = Math.round(Math.sqrt(72 - y * y))
    rect('#ffe6a3', 72 - w, 18 + y, w * 2)
  }
  for (let i = 0; i < 32; i++) {
    const y = (i * 17) % 25
    rect(
      y < 6 ? sky : y < 13 ? cloud : y < 22 ? sky : light,
      ((i * 71) % 106) - 8,
      y,
      3 + ((i * 11) % 23),
    )
  }
  shape(ridge, 0, 23, 10, 27, 19, 22, 30, 31, 47, 28, 55, 30, 84, 19, 96, 22, 96, 68, 0, 68)
  shape(trees, 0, 26, 18, 31, 38, 42, 59, 39, 86, 26, 96, 26, 96, 68, 0, 68)
  for (let i = 0; i < 31; i++) {
    const x = (i * 37) % 98,
      y = 42 - Math.floor(Math.abs(x - 45) * 0.25) + (i % 6)
    const height = archer ? 11 + ((x * 7) % 16) : 6 + ((x * 7) % 9)
    const pine = i % 4 ? trees : bark
    rect(pine, x, y - height, 1, height + 6)
    for (let j = 1; j < height; j += 3)
      shape(
        pine,
        x,
        y - height + j - 1,
        x + j * 0.26 + 1,
        y - height + j + 3,
        x - j * 0.28,
        y - height + j + 4,
      )
  }
  if (monk) {
    rect(bark, 72, 21, 11, 22)
    shape(bark, 77, 5, 85, 23, 70, 23)
    line(bark, 77, 3, 77, 10)
    rect(bark, 75, 5, 5)
    for (const x of [74, 79]) rect(light, x, 24, 2, 4)
  } else if (worker) {
    rect(bark, 13, 13, 3, 27)
    line(bark, 11, 16, 33, 9, 3)
    line(bark, 14, 26, 27, 12, 2)
    rect(bark, 29, 10, 1, 15)
    rect(bark, 27, 23, 5, 3)
  } else if (!archer) {
    rect(bark, 74, 21, 14, 20)
    for (let i = 74; i < 87; i += 5) rect(bark, i, 18, 4, 4)
    rect(bark, 79, 6, 1, 18)
    shape(red, 80, 6, 94, 9, 90, 10, 94, 13, 80, 11)
    rect(haze, 81, 25, 1, 4)
  }
  for (const x of [9, 17, 63]) {
    const y = (x % 8) + 5
    line(ridge, x, y, x + 2, y + 1)
    line(ridge, x + 3, y + 1, x + 5, y - 1)
  }
  if (archer) {
    for (const i of [0, 1, 2, 3]) {
      const x = 16 + i * 4,
        y = 9 + (i % 2) * 4
      line(ink, x, y, 35 + i, 41, 2)
      line(oak, x, y, 35 + i, 41)
      line(thread, x, y, x + 4, y + 7, 2)
      line('#86372b', x + 1, y + 5, x + 4, y + 8)
    }
    shape(ink, 18, 24, 33, 20, 43, 44, 26, 49)
    line(bronze, 20, 25, 33, 22, 2)
  }
  // 絎い目と、肩袋の帯。色はゲーム内の麻服や上着に合わせる。
  const [dark, cloth, lit, fold] = archer
    ? (['#133233', '#275441', '#477353', '#7a984f'] as const)
    : monk
      ? (['#493b3e', '#877364', '#cab58c', '#f6dfa7'] as const)
      : worker
        ? (['#623426', '#ae592b', '#d78c3c', '#f5bc58'] as const)
        : (['#162c3d', '#234359', '#316a81', '#5c9a9d'] as const)
  shape(ink, 13, 64, 20, 44, 23, 40, 38, 34, 42, 27, 55, 30, 59, 36, 70, 41, 75, 64)
  shape(dark, 15, 64, 22, 44, 29, 39, 42, 35, 55, 33, 69, 42, 73, 65)
  shape(cloth, 20, 64, 25, 43, 32, 39, 45, 37, 64, 41, 71, 65)
  shape(lit, 39, 62, 42, 40, 58, 38, 64, 43, 64, 62)
  shape(fold, 46, 44, 55, 41, 64, 40, 67, 43, 56, 44, 51, 47)
  shape(lit, 24, 42, 39, 38, 36, 44, 27, 47, 21, 56)
  line(dark, 32, 49, 29, 63, 2)
  if (worker) {
    shape(leather, 37, 47, 63, 44, 67, 64, 31, 64)
    rect('#482d27', 39, 54, 19, 7)
    line('#ad6640', 39, 53, 58, 53, 2)
    line(leather, 58, 39, 59, 48, 3)
    rect(gold, 60, 46, 2, 2)
  } else if (!archer) {
    for (let i = 0; i < 4; i++) {
      line(cloth, 48 + i * 5, 46, 41 + i * 5, 63)
      line(cloth, 39 + i * 6, 48, 49 + i * 6, 63)
    }
  }
  line(ink, 31, 39, 47, 63, 6)
  line(leather, 31, 39, 47, 63, 5)
  line(oak, 35, 40, 49, 61)
  rect(ink, 39, 49, 7, 5)
  rect(gold, 40, 49, 6, 4)
  rect(leather, 41, 50, 4, 2)
  // 面立ち。横から差す光で眉、頬、鼻梁を分ける。
  const dusk = '#803e2d',
    skin = worker ? '#cb7442' : monk ? '#bc7855' : '#dc8750'
  const cheek = worker ? '#f2a85d' : '#fab676',
    pale = '#ffe0a0'
  shape(ink, 35, 28, 36, 14, 45, 9, 55, 11, 61, 16, 60, 24, 61, 29, 55, 36, 42, 34)
  shape(dusk, 39, 28, 39, 20, 50, 14, 58, 16, 59, 26, 58, 30, 52, 35, 47, 34, 44, 39, 37, 35)
  shape(skin, 44, 18, 56, 14, 59, 18, 58, 26, 59, 29, 54, 34, 49, 33, 44, 29)
  shape(cheek, 48, 17, 58, 16, 58, 24, 55, 24, 54, 30, 51, 32, 49, 27, 45, 24)
  shape(pale, 51, 18, 57, 16, 57, 20, 54, 22)
  shape(dusk, 43, 19, 47, 20, 53, 23, 48, 25, 44, 24)
  line(ink, 46, 20, 52, 21, 2)
  rect(cheek, 47, 22, 5, 2)
  rect(ink, 49, 22, 3, 2)
  rect(shine, 49, 22)
  rect(ink, 56, 21, 4)
  rect(ink, 57, 22, 2, 2)
  line(pale, 54, 22, 56, 26)
  rect(dusk, 53, 27, 4)
  rect(ink, 55, 27)
  rect(cheek, 49, 28, 4)
  rect(dusk, 51, 30, 6)
  rect(pale, 53, 31, 3)
  rect(dusk, 38, 23, 4, 5)
  rect(cheek, 38, 23, 3, 2)
  if (archer || monk) {
    // 頭巾の折返し。弓兵は後ろへ尖らせ、施療の頭巾は肩へ垂らす。
    shape(
      ink,
      28,
      36,
      32,
      19,
      archer ? 20 : 34,
      12,
      41,
      5,
      52,
      5,
      61,
      11,
      63,
      19,
      57,
      16,
      48,
      17,
      44,
      21,
      44,
      31,
      47,
      35,
      42,
      40,
    )
    shape(
      cloth,
      30,
      37,
      34,
      19,
      archer ? 24 : 35,
      12,
      43,
      6,
      52,
      6,
      59,
      12,
      45,
      15,
      40,
      24,
      43,
      33,
      45,
      36,
    )
    shape(lit, 33, 26, 37, 13, 45, 7, 53, 7, 61, 15, 47, 14, 41, 17)
    shape(fold, 40, 16, 46, 9, 55, 10, 61, 14, 52, 13, 46, 14)
    shape(dark, 33, 37, 40, 21, 38, 32, 44, 34, 48, 41)
    line(fold, 42, 19, 52, 14)
    line(fold, 52, 14, 61, 16)
    rect(ink, 43, 20, 2, 8)
    if (monk) {
      rect(dusk, 47, 25, 1, 2)
      line('#98583b', 51, 29, 54, 28)
      line(ink, 47, 20, 51, 21, 2)
      line('#d9ae7a', 48, 17, 54, 17)
    } else {
      line('#b68d4d', 44, 20, 44, 28)
      shape('#7d452b', 41, 24, 44, 23, 44, 29, 42, 33, 45, 38, 42, 39)
    }
  } else {
    const brown = worker ? '#96532b' : '#763a22',
      lock = worker ? '#e99d43' : '#b96026'
    shape(
      '#351f20',
      34,
      31,
      35,
      25,
      32,
      26,
      34,
      20,
      31,
      17,
      35,
      14,
      34,
      10,
      42,
      10,
      39,
      6,
      47,
      8,
      52,
      5,
      53,
      8,
      59,
      7,
      58,
      10,
      65,
      13,
      61,
      14,
      62,
      19,
      56,
      14,
      56,
      17,
      53,
      16,
      50,
      20,
      48,
      16,
      43,
      24,
      42,
      22,
      40,
      24,
      38,
      24,
      39,
      28,
    )
    shape(
      brown,
      34,
      20,
      38,
      13,
      36,
      12,
      45,
      11,
      42,
      8,
      48,
      10,
      53,
      7,
      53,
      10,
      58,
      9,
      61,
      14,
      56,
      12,
      55,
      14,
      52,
      13,
      51,
      17,
      48,
      13,
      43,
      19,
      41,
      22,
      40,
      18,
    )
    line(lock, 46, 11, 50, 10, 2)
    line(lock, 52, 9, 58, 11)
    line(lock, 38, 14, 45, 13)
    line(lock, 35, 19, 39, 16)
    if (worker) {
      shape('#542d24', 33, 15, 45, 12, 60, 13, 61, 17, 49, 15, 35, 19)
      line(red, 35, 16, 46, 14, 2)
      line(red, 48, 14, 59, 15)
      shape(brown, 41, 25, 45, 26, 50, 29, 51, 31, 56, 31, 59, 28, 58, 35, 52, 39, 45, 37, 43, 32)
      line(lock, 46, 30, 49, 35)
      line(lock, 52, 35, 55, 34)
      line(brown, 50, 28, 57, 29)
      rect(ink, 51, 30, 6)
    }
  }
  const scarf = archer ? lit : worker ? leather : monk ? '#943946' : red
  shape(ink, 29, 38, 38, 31, 52, 37, 59, 33, 62, 40, 49, 48, 38, 44)
  shape(scarf, 31, 38, 38, 33, 53, 38, 60, 35, 60, 40, 49, 46, 39, 43)
  line(archer ? fold : worker ? oak : '#e57e45', 37, 34, 52, 39)
  line(dark, 44, 41, 52, 43)
  line(archer ? fold : worker ? oak : '#e57e45', 51, 43, 59, 38)
  rect(bronze, 38, 36, 5, 5)
  rect(gold, 39, 36, 3, 4)
  rect(shine, 40, 37)
  if (monk) {
    shape('#752c39', 46, 44, 53, 43, 58, 64, 45, 64)
    rect(thread, 50, 49, 2, 11)
    rect(thread, 47, 52, 8, 2)
  }
  // 前景の道具をひと目で読み取れる大きさにする。
  if (archer) {
    line(ink, 12, 4, 14, 64)
    line(thread, 13, 4, 15, 64)
    for (const [x, y, u, v] of [
      [11, 4, 15, 12],
      [15, 12, 24, 23],
      [24, 23, 28, 38],
      [28, 38, 26, 49],
      [26, 49, 24, 63],
    ] as const) {
      line(ink, x, y, u, v, 4)
      line(oak, x + 1, y, u + 1, v, 2)
      line(gold, x + 2, y, u + 2, v)
    }
    rect(leather, 25, 47, 5, 10)
    rect(thread, 25, 47, 4, 2)
    rect(thread, 24, 56, 5, 2)
    line(oak, 48, 63, 78, 21, 2)
    shape(shine, 74, 24, 82, 16, 79, 28, 78, 25, 73, 26)
    line(iron, 76, 25, 81, 18)
    line(red, 54, 56, 49, 61, 2)
  } else if (worker || monk) {
    line(ink, 12, 20, 34, 67, 7)
    line(leather, 13, 20, 35, 67, 5)
    line(oak, 16, 20, 38, 67, 2)
    if (worker) {
      shape(ink, 6, 19, 20, 14, 27, 8, 34, 22, 30, 31, 18, 30, 15, 25, 8, 26)
      shape(iron, 7, 20, 20, 15, 27, 10, 31, 20, 27, 27, 20, 28, 15, 23, 9, 25)
      shape(shine, 27, 10, 32, 21, 29, 30, 19, 29, 24, 26, 28, 21)
      line('#aec3c3', 9, 20, 21, 16)
      line('#45505b', 17, 18, 19, 24, 2)
      rect(gold, 14, 20, 2, 2)
    } else {
      shape(ink, 6, 17, 24, 8, 30, 11, 35, 22, 32, 27, 13, 35, 7, 31, 3, 23)
      shape('#434351', 7, 18, 23, 10, 28, 12, 33, 22, 31, 25, 13, 33, 8, 30, 5, 24)
      shape(iron, 7, 21, 26, 12, 29, 17, 9, 28)
      line(shine, 6, 20, 23, 12, 2)
      line('#94a6b6', 14, 32, 30, 24, 2)
      line(ink, 17, 13, 24, 27, 4)
      line(bronze, 18, 13, 25, 27, 2)
      rect(gold, 20, 17, 3, 3)
    }
    line(ink, 24, 47, 32, 62, 7)
    line(thread, 24, 48, 31, 61, 6)
    for (let i = 0; i < 4; i++) line('#a37556', 25 + i * 2, 52 + i * 4, 30 + i * 2, 49 + i * 4)
  } else {
    shape(ink, 18, 4, 22, 11, 27, 50, 20, 51, 16, 12)
    shape(iron, 18, 6, 21, 12, 26, 49, 20, 49, 17, 13)
    shape(shine, 18, 6, 20, 13, 23, 48, 20, 48, 17, 13)
    line(ink, 14, 49, 31, 47, 5)
    line(gold, 14, 49, 33, 47, 2)
    rect(bronze, 21, 50, 6, 14)
    rect(leather, 22, 52, 5, 10)
    shape(ink, 52, 43, 68, 33, 86, 39, 86, 56, 82, 66, 54, 66)
    shape(bronze, 54, 44, 69, 35, 84, 40, 84, 54, 80, 66, 56, 66)
    shape('#8e352b', 57, 46, 69, 38, 82, 42, 82, 52, 78, 66, 58, 66)
    line(gold, 54, 44, 68, 36)
    line(thread, 69, 35, 83, 40)
    for (let x = 60; x < 83; x += 5) line('#6c2a28', x, 45, x + 1, 63)
    shape(gold, 63, 52, 70, 43, 78, 50, 71, 61)
    shape(leather, 67, 52, 70, 47, 74, 51, 71, 56)
    rect(shine, 69, 50, 3, 3)
  }
  const hand = archer ? 24 : monk || worker ? 28 : 20
  shape(ink, hand - 3, 64, hand - 2, 56, hand + 3, 52, hand + 9, 54, hand + 11, 64)
  rect(dusk, hand, 56, 9, 8)
  rect(skin, hand, 55, 7, 6)
  for (const y of [55, 58, 61]) {
    rect(cheek, hand + 3, y, 5)
    rect(leather, hand + 5, y + 2, 4)
  }
  return canvas
}
