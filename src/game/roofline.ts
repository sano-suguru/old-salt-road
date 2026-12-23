import { noise } from '../world/noise'
import { sideways } from '../world/frontage'
import type { House, Prop } from './model'

// 軒から棟までの高さと棟の向き。雨・射線・降下・描画で共通の寸法を使う。
export const wallTop = 2.6
export const standing = 1.8
// 身廊の中心を原点とした鐘楼の位置と、緑青の尖塔の軒高。
export const steeple = { x: -3, y: -1, eave: 11.11 } as const
const profiles: Record<string, [number, boolean]> = {
  小屋: [1.88, false],
  猟師宅: [2.93, true],
  製材所: [1.52, false],
  兵舎: [2.57, false],
  塔: [0, false],
  門楼: [0, false],
  作業場: [1.85, true],
  坑夫宅: [1.82, true],
  工房: [2.15, false],
  炉屋: [1.56, false],
  農家: [2.74, false],
  納屋: [3.47, true],
  詰所: [2.89, true],
  粉屋: [2.83, false],
  施療棟: [3.8, false],
  家屋: [3.34, true],
  店: [2.77, false],
  倉庫: [2.76, true],
  漁師宅: [2.24, false],
  舟小屋: [1.81, true],
  渡守小屋: [3.14, true],
  教会: [5.61, true],
}
const upper = new Set(['家屋', '店', '倉庫', '粉屋'])
// 同じ職の家でも、棟の向きと階数は一軒ずつ違う。
export function roofProfile(h: House): readonly [steep: number, along: boolean] {
  const [steep, along] = profiles[h.name] ?? profiles['農家']!
  const turned =
    ['家屋', '店', '農家', '坑夫宅', '小屋', '倉庫'].includes(h.name) &&
    noise(h.x * 3 + 11, h.y * 3) < 0.36
  return [steep, along !== turned]
}
export function storeys(h: House) {
  if (!upper.has(h.name)) return 1
  const r = noise(h.x * 5, h.y * 5 + 3)
  if (h.id[0] !== 'E') return r < 0.3 ? 1 : 2
  return r < 0.16 ? 1 : r < 0.68 ? 2 : 3
}

export function roofline(h: House) {
  const [steep, along] = roofProfile(h)
  // 棟の向きは戸口を基準に決まる。東西を向く家では世界の軸に対して入れ替わる。
  const north = along !== sideways(h)
  const floors = storeys(h)
  const tall = floors > 1
  const thatch = ['納屋', '漁師宅', '渡守小屋'].includes(h.name)
  const width = north ? h.h : h.w,
    depth = north ? h.w : h.h
  const church = h.name === '教会'
  const z = church
    ? 3.35
    : h.name === '門楼'
      ? 4.44
      : h.name === '塔'
        ? h.id === 'B-h1'
          ? 5.91
          : 7.92
        : tall
          ? 1.28 + floors * 1.32
          : 2.58
  const w = width + (!steep ? 0.59 : tall ? 1.3 : 0.94),
    run = depth / 2 + (!steep ? 0.295 : church ? 0.43 : thatch ? 0.66 : tall ? 0.64 : 0.48)
  const rise = church || !steep ? steep : steep + (noise(h.x, h.y) - 0.5) * 0.58,
    peak = z + rise
  return { z, w, run, rise, peak, north, tall, floors, thatch, width, depth }
}

// 教会は身廊と左右の低い差し掛けに分ける。
export function roofSections(h: House) {
  const main = roofline(h)
  if (h.name !== '教会' || main.run <= 3.55) return [main]
  const rise = (1.36 * main.run) / (main.run - 3.15)
  return [
    { ...main, run: 3.55, rise: 3.56 },
    { ...main, rise, peak: main.z + rise },
  ]
}
export function roofHeight(h: House, x: number, y: number) {
  const dx = Math.abs(x - h.x),
    dy = Math.abs(y - h.y)
  let top = 0
  for (const { w, run, rise, peak, north } of roofSections(h)) {
    const u = north ? dy : dx,
      v = north ? dx : dy
    if (u <= w / 2 && v <= run) top = Math.max(top, peak - (rise * v) / run)
  }
  return top
}

export function elevation(b: Prop) {
  return b.name === '回廊の屋根' ? 3.46 : b.name === '街道の庇' ? 3.17 : 2.625
}

// 梁や切り欠きがある場合も、支柱単体を矢が越える高さは表示中の切取に依存しない。
export function postHeight(b: Prop) {
  switch (b.name) {
    case '軒柱':
      return 3.25
    case '厩の梁柱':
    case '庇の柱':
      return 2.47
    case '回廊の柱':
      return 2.41
    case '白布の杭':
      return 2.65
    case '坑道の遮蔽板':
      return 2.275
    case '梁受けの柱':
    case '坑道の支柱':
      return 2.74
    default:
      return 2.59
  }
}
