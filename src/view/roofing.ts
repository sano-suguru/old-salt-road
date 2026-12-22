import { roofline, roofProfile } from '../game/roofline'
import type { House } from '../game/model'
import { centre } from '../world/terrain'
import { mat, noise } from './palette'
import { type Paint, beam, dark, oak, rock, iron, wood, tone } from './paint'

// 屋根の材、軒から棟までの高さ、棟の向き、外壁の仕上げを職と土地で決める。
type Finish = [color: number, wall: number, surface: number, skin?: number]
const plaster = mat.plaster,
  stone = mat.stone,
  board = mat.wood
const designs: Record<string, Finish> = {
  小屋: [0x62503a, 0x946842, board],
  猟師宅: [0x635740, 0x98724b, board],
  製材所: [0x89613f, 0x825a38, board],
  兵舎: [0x575b63, 0xb3ac96, stone],
  塔: [0x455466, 0xa5a190, stone],
  門楼: [0x4a5963, 0xb5a994, stone],
  作業場: [0x88553c, 0x886145, board],
  坑夫宅: [0x824833, 0xad9376, plaster],
  工房: [0x665854, 0x92694a, board],
  炉屋: [0x553e38, 0x896a59, stone],
  農家: [0xb95732, 0xe7ce9e, plaster],
  納屋: [0xc29147, 0x97603a, board],
  詰所: [0x59676f, 0xd2c5af, stone],
  粉屋: [0x9c4b34, 0xdac8a0, plaster],
  施療棟: [0x845338, 0xe2ceae, plaster],
  家屋: [0xac4f35, 0xe7c596, plaster],
  店: [0xab5133, 0xe9d4a5, plaster],
  倉庫: [0x586467, 0x9b7861, board],
  漁師宅: [0x99804b, 0x907351, board],
  舟小屋: [0x635244, 0x6b7362, board],
  渡守小屋: [0xa6894f, 0xb6aa7c, plaster],
}
const town: Finish = [0x835345, 0xc4b39b, stone]
// 水車と井戸のある中心では焼瓦が多く、外れで畑が広くなるほど自家の藁で葺く。
// 持ち出しや襲撃よりも古い地所の違い。被害が変わっても同じ屋根に修繕痕を重ねる。
const straw: Finish = [0xb79957, 0xdec28c, plaster, mat.straw]
const shakes: Finish = [0x928776, 0xcfb594, plaster, mat.shake]
const village = centre('D')
function farmhouse(h: House) {
  const field = Math.min(1, Math.hypot(h.x - village.x, h.y - village.y) / 64)
  const roof = noise(h.x + 7, h.y + 1)
  if (roof < 0.25 + field * 0.36) return straw
  if (roof > 0.76 - field * 0.1) return shakes
  return designs['農家']!
}
export function finish(h: House) {
  const [base, face, m, skin] =
    h.name === '農家'
      ? farmhouse(h)
      : h.name === '門楼' && h.id[0] === 'E'
        ? town
        : (designs[h.name] ?? designs['農家']!)
  return [base, ...roofProfile(h), face, m, skin] as const
}
const signs = [-1, 1]

function loft(p: Paint, h: House, z: number) {
  const { x, y, w, h: d } = h
  const color = h.name === '店' ? 0xf2dca7 : h.name === '倉庫' ? 0xa48666 : 0xe1b387
  p.box(x, y, 2.44, w + 0.59, d + 0.54, 0.25, beam)
  p.box(x, y, 2.69, w + 0.36, d + 0.36, z - 2.69, color, h.name === '倉庫' ? board : plaster)
  for (const s of signs) {
    for (const j of [-1, 0, 1]) {
      const u = x + j * w * 0.31,
        v = y + s * (d / 2 + 0.21)
      p.box(u, v, 2.73, 0.92, 0.16, 0.84, dark)
      for (const side of signs) p.box(u + side * 0.19, v, 2.8, 0.29, 0.18, 0.6, 0x678080)
      p.box(u, v, 2.7, 1.12, 0.3, 0.105, oak)
      p.box(u, v, 3.12, 0.88, 0.2, 0.09, beam)
      p.box(x + s * (w / 2 + 0.22), y + j * d * 0.34, 2.65, 0.17, 0.17, z - 2.65, beam)
    }
    for (const t of signs) {
      p.box(x + t * (w / 2 + 0.16), y + s * (d / 2 + 0.17), 2.61, 0.25, 0.28, z - 2.61, beam)
      const u = x + t * w * 0.155,
        v = y + s * (d / 2 + 0.23)
      p.box(u, v, 2.66, 0.16, 0.16, z - 2.66, beam)
      p.rod(x + t * (w / 2 + 0.23), y + s * d * 0.31, 2.71, 0, -s * 1.22, z - 2.78, 0.145, beam)
    }
  }
}

// 水平棟と妻入りを同じ架構で組む。屋根は斜面一枚ずつ、軒や棟木だけ厚みを付ける。
export function pitch(p: Paint, h: House) {
  const { x, y, name } = h
  const [base, , , face, m, skin] = finish(h)
  const seed = noise(x, y)
  const { z, width, depth, w, run, rise, peak, north, tall, thatch: thick } = roofline(h)
  const thatch = thick || skin === mat.straw
  const split = skin === mat.shake
  const shingle = thatch || h.id[0] === 'A' || name === '舟小屋'
  const age = noise(x + 7, y + 1)
  const color =
    name === '納屋'
      ? tone(age < 0.4 ? 0xa1844c : age < 0.68 ? 0xc59446 : 0xccac68, 0.83 + seed * 0.32)
      : tone(base, 0.8 + seed * 0.34)
  if (tall) loft(p, h, z)
  function box(
    u: number,
    v: number,
    bottom: number,
    a: number,
    b: number,
    height: number,
    c: number,
    surface = 0,
  ) {
    p.box(
      x + (north ? v : u),
      y + (north ? u : v),
      bottom,
      north ? b : a,
      north ? a : b,
      height,
      c,
      surface,
    )
  }
  function rod(
    u: number,
    v: number,
    bottom: number,
    du: number,
    dv: number,
    r: number,
    size: number,
    c: number,
  ) {
    p.rod(
      x + (north ? v : u),
      y + (north ? u : v),
      bottom,
      north ? dv : du,
      north ? du : dv,
      r,
      size,
      c,
    )
  }
  for (const s of signs) {
    const u = s * (width / 2 + (tall ? 0.14 : 0))
    box(u, 0, z - 0.12, 0.31, depth + (tall ? 0.6 : 0.26), 0.19, beam)
    for (let j = 0; j < 10; j++)
      box(
        u,
        0,
        z + (j * rise) / 10,
        0.19,
        (Math.max(0.05, 8.84 - j) * run) / 5,
        rise / 10 + 0.012,
        face,
        m,
      )
    box(u, 0, z, 0.26, 0.17, rise - 0.094, beam)
    for (const t of signs) {
      box(
        s * (width / 2 - 0.07),
        t * (depth / 2 - 0.07),
        0.08,
        0.35,
        0.35,
        2.5,
        m === stone ? rock : beam,
        m === stone ? stone : board,
      )
      rod(u + s * 0.12, 0, z + 0.1, 0, t * depth * 0.27, rise * 0.4, 0.159, beam)
      rod(s * w * 0.5, 0, peak, 0, t * run, -rise, 0.195, shingle ? dark : oak)
    }
    if (rise > 2.05) {
      // 妻壁の風窓と干し草を上げる戸。
      const barn = name === '納屋' || name === '倉庫'
      box(u + s * 0.149, 0, z + 0.17, 0.112, barn ? 1.48 : 0.79, barn ? 1.42 : 0.83, dark)
      box(u + s * 0.171, 0, z + 0.12, 0.44, barn ? 1.74 : 1.08, 0.119, oak)
      if (barn) {
        box(u + s * 0.22, 0.29, z + 0.21, 0.078, 0.72, 1.28, wood, board)
        if (h.history !== 'moved') {
          box(u + s * 0.36, -0.32, z + 0.26, 0.52, 0.63, 0.44, 0xcf9f52, mat.straw)
          box(u + s * 0.36, -0.3, z + 0.25, 0.54, 0.09, 0.48, beam)
        }
        if (name === '納屋') {
          // 持ち出し済みなら滑車に麻縄だけが残る。
          box(u + s * 0.62, 0, z + 1.62, 1.42, 0.17, 0.19, beam)
          box(u + s * 1.17, 0, z + 1.37, 0.28, 0.2, 0.29, wood)
          box(
            u + s * 1.2,
            0,
            z + (h.history === 'moved' ? 0.12 : 0.86),
            0.066,
            0.072,
            h.history === 'moved' ? 1.39 : 0.69,
            0xd0ab71,
          )
        }
      } else if (split || (thatch && name === '農家')) {
        for (let j = 0; j < 3; j++)
          box(u + s * 0.235, 0, z + 0.31 + j * 0.21, 0.11, 0.74, 0.094, j === 0 ? beam : wood)
      } else for (const t of signs) box(u + s * 0.224, t * 0.15, z + 0.29, 0.072, 0.183, 0.61, oak)
    }
    const eave = thatch ? 0.32 : 0.19
    box(0, s * run, z - eave + 0.04, w + 0.09, 0.19, eave, thatch ? color : beam, board)
    const slope = Math.hypot(run, rise)
    p.quad(
      x - (north ? 0 : w / 2),
      y - (north ? w / 2 : 0),
      peak,
      north ? 0 : w,
      north ? w : 0,
      0,
      north ? s * run : 0,
      north ? 0 : s * run,
      -rise,
      tone(color, s > 0 ? 1.08 : 0.81),
      thatch ? mat.straw : split ? mat.shake : shingle ? board : mat.tile,
      w / 8,
      slope / 8,
    )
    if (h.history === 'raid') {
      // 荒らされた時に葺き材が欠け、板で覆った面。隣家と左右の斜面で傷をずらす。
      const mark = noise(x + s * 7, y + 1)
      const from = (mark - 0.5) * w * 0.54 - 0.87
      const top = 0.23 + noise(y + s, x) * 0.27
      const boards = 4 + Math.floor(noise(x, y + 2 * s) * 5)
      for (let j = 0; j < boards; j++) {
        const q = top + noise(x + j, y + s * 2) * 0.16
        const length = 0.2 + noise(y - j, x + s) * 0.2
        const a = from + j * 0.24
        p.quad(
          x + (north ? q * run * s : a),
          y + (north ? a : q * run * s),
          peak - rise * q + 0.056,
          north ? 0 : 0.235,
          north ? 0.235 : 0,
          0,
          north ? run * s * length : 0,
          north ? 0 : run * s * length,
          -rise * length,
          j % 3 ? (mark < 0.54 ? 0x704530 : beam) : 0x443732,
          board,
          0.037,
          0.29,
        )
      }
      const tie = top + 0.184
      rod(
        from - 0.1,
        s * run * tie,
        peak - rise * tie + 0.097,
        boards * 0.24 + 0.2,
        0,
        0,
        0.114,
        0x956234,
      )
    }
    if (shingle) {
      // 木羽・葦束を棟から軒まで押さえた綱。束ごとに軒の厚さが違う。
      for (let j = -4; j <= 4; j++) {
        const a = (j * w) / 9
        rod(a, 0, peak + 0.04, 0, s * run, -rise, 0.102, thatch ? 0x845b30 : beam)
        if (thatch)
          box(
            a,
            s * run,
            z - 0.35 + noise(x, j) * 0.13,
            w / 9,
            0.24,
            0.23,
            tone(color, 0.8 + noise(y, j) * 0.32),
          )
      }
      for (const q of [0.31, 0.74])
        rod(-w / 2, s * run * q, peak - rise * q + 0.04, w, 0, 0, 0.085, thatch ? oak : dark)
    }
    if (split) {
      for (const q of [0.26, 0.79]) {
        rod(-w / 2, s * run * q, peak - rise * q + 0.084, w, 0, 0, 0.123, 0x49372b)
        for (const t of signs)
          box(t * w * 0.31, s * run * q, peak - rise * q + 0.144, 0.39, 0.31, 0.22, 0x827966, stone)
      }
    }
    if (name === '家屋') {
      for (let j = 0; j < 6; j++)
        rod(w * 0.24 + 0.29 * j, run * s, z, 0, s * 0.139, 0.4, 0.076, iron)
    }
  }
  box(
    0,
    0,
    peak - 0.08,
    w + 0.27,
    thatch ? 0.43 : 0.25,
    thatch ? 0.32 : 0.2,
    shingle ? beam : tone(color, 0.8),
    board,
  )
  if (!['納屋', '舟小屋', '倉庫', '製材所', '炉屋', '詰所'].includes(name)) {
    const u = (seed < 0.49 ? -1 : 1) * w * 0.243
    box(u, 0.83, z, 0.69, 0.68, rise + 0.54, rock, stone)
    if (name === '農家') {
      box(u, 0.83, peak + 0.19, 0.77, 0.79, 0.19, 0x754737, stone)
      box(u, 0.83, peak + 0.35, 0.71, 0.74, 0.15, 0x574236)
    }
    box(u, 0.83, peak + 0.48, 0.85, 0.84, 0.23, 0x705041)
    box(u, 0.83, peak + 0.71, 0.46, 0.45, 0.018, iron)
  }
  return peak
}
