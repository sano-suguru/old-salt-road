import { keysOf, tableOf } from '../core/keys.ts'
// 建物と地面の配色。暗い側は藍へ、明るい側は暖色へ色相をずらした10段の帯を並べる。
// 赤は真紅にせず、乾いた血の色にする。暗い順に、布（cloth）、血を吸った木と古い血（russet、gore）、
// 神の血と新しい血（special の vein、blaze）とし、いちばん明るい赤が必ず血になるようにする。
// 断面には色ではなく番号を持たせるので、同じ形を別の色の家として置ける。
export const steps = 10
const ramps = {
  cobble: [0x0d0f1a, 0x35373e, 0x8c8677],
  stone: [0x111319, 0x464a50, 0xa39e92],
  sandstone: [0x17131c, 0x63564a, 0xc4ae85],
  plaster: [0x1c1820, 0x6e6355, 0xcdb890],
  flesh: [0x16070c, 0x5c1f22, 0xb5654c],
  timber: [0x0d0a0e, 0x35261f, 0x7d5638],
  drift: [0x0f0e10, 0x3f3a37, 0x86796a],
  slate: [0x0d1016, 0x323a45, 0x757f88],
  clay: [0x160e0f, 0x483029, 0x845e4b],
  bone: [0x1d191a, 0x766c5c, 0xd6c8a4],
  moss: [0x0b1214, 0x293424, 0x636940],
  ivy: [0x071012, 0x17382f, 0x4f8050],
  russet: [0x120a0a, 0x371a19, 0x5e2e28],
  earth: [0x0c0a0c, 0x2a2321, 0x5c4f3e],
  mire: [0x0a0a0d, 0x221e20, 0x4c4340],
  hay: [0x17131a, 0x64533a, 0xb89a58],
  iron: [0x0d0d12, 0x35363c, 0x8d8c8e],
  rust: [0x170c13, 0x5a3024, 0xb06f41],
  cloth: [0x100709, 0x3a1618, 0x632c27],
  linen: [0x1b1819, 0x6c635a, 0xc4b697],
  pallor: [0x17171a, 0x5f6062, 0xb4aea2],
  wax: [0x38252a, 0xa88352, 0xf3e1a6],
  gore: [0x0c0507, 0x35100f, 0x6e2219],
  verdigris: [0x080f14, 0x1a3b3d, 0x4f8a78],
} as const
export type Tone = keyof typeof ramps
const names = keysOf(ramps)
export const tone = tableOf(names, (_, i) => 1 + i * steps)
// 帯に載らない色。光る物、硝子、切り口。
export const special = {
  pane: 241,
  glare: 242,
  flare: 243,
  glass: 244,
  ember: 245,
  vein: 246,
  blaze: 247,
  spark: 248,
  fire: 249,
  cut: 250,
  azure: 251,
  ruby: 252,
  gold: 253,
  water: 254,
} as const
const fixed: Record<number, readonly [color: number, gloss: number, lit: boolean]> = {
  241: [0xe08a3a, 60, true],
  242: [0xffd27c, 60, true],
  243: [0xf08c34, 60, true],
  244: [0x27304c, 220, false],
  245: [0x4a0c0c, 60, true],
  246: [0x86180e, 60, true],
  247: [0xcf4a18, 60, true],
  248: [0xffa94e, 60, true],
  249: [0xffc265, 60, true],
  250: [0x0d0b13, 0, false],
  251: [0x1d2a44, 200, false],
  252: [0x9c1f24, 200, true],
  253: [0xd08a36, 200, true],
  254: [0x1a2434, 150, false],
}
const glossy: Partial<Record<Tone, number>> = {
  cobble: 90,
  slate: 14,
  iron: 170,
  mire: 36,
  flesh: 120,
  gore: 90,
  // 角の照り返しを付けない。細かい葉ではほぼ全体に乗り、菓子のような淡い色に見える。
  russet: 0,
  moss: 0,
  ivy: 0,
  hay: 0,
  verdigris: 110,
  wax: 60,
}
// 同じ形を別の色で置くための色違い。先頭の3つは街の家、続きは地域ごとの色。
const palettes = {
  plain: {},
  // 赤い屋根と灰色の漆喰
  red: {
    slate: [0x150e10, 0x3f2d2a, 0x705549],
    plaster: [0x18181f, 0x5c5a5a, 0xb5ab98],
  },
  // 青緑の屋根と黄土の漆喰
  teal: {
    slate: [0x0b1118, 0x27353a, 0x627873],
    plaster: [0x1d1618, 0x735843, 0xc99f68],
  },
  // 村。藁と赤い屋根、藍の影
  village: {
    slate: [0x140e10, 0x3a2a27, 0x665046],
    plaster: [0x191a2a, 0x6b6660, 0xd2c3a0],
    hay: [0x1a1624, 0x6e5a3c, 0xc6a865],
    cloth: [0x0c1022, 0x2c3f6a, 0x7a92b4],
  },
  // 古戦場。赤錆と色あせた旗
  field: {
    stone: [0x150f13, 0x55453f, 0xb0a08c],
    cloth: [0x1a0a10, 0x6e2a24, 0xb06a4a],
    slate: [0x160e12, 0x4a322c, 0x8a6a52],
    timber: [0x100a0c, 0x40291f, 0x86603e],
    linen: [0x1c1618, 0x6b5a4c, 0xb8a283],
  },
  // 沼。紫の影と黄緑の水草
  marsh: {
    slate: [0x110e18, 0x393545, 0x777585],
    moss: [0x0f1214, 0x373d24, 0x7a8044],
    ivy: [0x0d1113, 0x2f4028, 0x7c8c4c],
    russet: [0x121016, 0x424829, 0x868c4e],
    plaster: [0x19162a, 0x57506a, 0x9f98a2],
    timber: [0x0e0b14, 0x332a34, 0x6f6064],
  },
  // 鉱山。黒褐色の影
  mine: {
    stone: [0x100c0e, 0x3c302c, 0x86705c],
    slate: [0x120d0d, 0x3d2f28, 0x7a5f48],
    moss: [0x100c0c, 0x3a3022, 0x6d5a34],
    plaster: [0x17100f, 0x5a4334, 0x9d7d58],
  },
  // 森。深緑の影と紅葉
  forest: {
    stone: [0x0c1414, 0x34453e, 0x82947a],
    slate: [0x0c1614, 0x2a4338, 0x628264],
    timber: [0x0c0d0c, 0x30291e, 0x72593a],
    moss: [0x0a1410, 0x28401f, 0x6c8038],
    cloth: [0x150a0c, 0x5c2a1e, 0xb0633a],
  },
  // 城塞。青灰の影、銀と骨の白
  fortress: {
    stone: [0x10141c, 0x4a525e, 0xb2b6b8],
    sandstone: [0x14171f, 0x5c626a, 0xc4c4bc],
    slate: [0x0d1119, 0x303a48, 0x73828f],
    cloth: [0x0c0f18, 0x2c3646, 0x7b8794],
    plaster: [0x16192a, 0x646a76, 0xc4c4bc],
  },
  // 花の丘。薄紅の影
  flower: {
    stone: [0x1a151b, 0x5c5254, 0xc0b0a4],
    moss: [0x141418, 0x3e4a30, 0x8a9a58],
    linen: [0x2a1c28, 0xa88a92, 0xf4e8dc],
    cloth: [0x201020, 0x74405a, 0xd094a0],
    slate: [0x17131a, 0x4b4249, 0x99898a],
  },
  // 心臓。黒ずんだ石と古い骨。赤は、肉と血だけに残す
  heart: {
    flesh: [0x12080b, 0x452123, 0x946052],
    gore: [0x0b0608, 0x2e1112, 0x5e2a24],
    stone: [0x100b0e, 0x382c2b, 0x84705f],
    sandstone: [0x150f11, 0x4a3b33, 0x9a8060],
    cobble: [0x0e0b0e, 0x322b2c, 0x766558],
    bone: [0x1a1113, 0x745d4b, 0xd6bd90],
    earth: [0x0e080a, 0x2e1e1c, 0x644638],
    slate: [0x0f0b0e, 0x33292c, 0x746059],
    moss: [0x100a0b, 0x38241f, 0x7a5240],
  },
  // 焼け跡
  burnt: {
    timber: [0x070608, 0x17141a, 0x3a3336],
    plaster: [0x100e12, 0x38322f, 0x7a6c5c],
    slate: [0x09090e, 0x20222a, 0x474a52],
    drift: [0x070609, 0x1b181c, 0x3e3838],
    hay: [0x0b0809, 0x2a2119, 0x57452c],
  },
} satisfies Record<string, Partial<Record<Tone, readonly [number, number, number]>>>
export type Look = keyof typeof palettes
export const look = tableOf(keysOf(palettes), (_, i) => i)
const looks: Partial<Record<Tone, readonly [number, number, number]>>[] = Object.values(palettes)
// 色違いごとの行。灯りの絵は、火が消えている間だけ冷えた炭の行で塗る。
export const states = 3
export const row = (tint: number, state: 'day' | 'night' | 'cold') =>
  tint * states + (state === 'cold' ? 2 : state === 'night' ? 1 : 0)
export const rows = looks.length * states
const ash: Partial<Record<number, number>> = {
  [special.flare]: 0x231c1f,
  [special.fire]: 0x3a3134,
  [special.spark]: 0x4b4142,
  [special.blaze]: 0x2c2326,
}
const mix = (a: number, b: number, t: number) => {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s
  return f(16) | f(8) | f(0)
}
// 枯れた花の丘。花の色と若い緑を抜き、枯れ草と灰の色にする。
const withered: (typeof looks)[number] = {
  ...palettes.flower,
  linen: [0x15100f, 0x40332a, 0x83705a],
  cloth: [0x130b0c, 0x40241f, 0x6e4a38],
  moss: [0x121011, 0x39322a, 0x6f6346],
  ivy: [0x0f0d0e, 0x322a22, 0x5c5038],
}
// 横256色、縦は色違い×昼・夜・火の消えた物。α は艶、255 は自ら光る色。
export function tones(wilt = false) {
  const out = new Uint8Array(256 * rows * 4)
  for (let at = 0; at < rows; at++) {
    const state = at % states
    const put = (i: number, c: number, a: number) =>
      out.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, a], (at * 256 + i) * 4)
    for (const name of names) {
      const tint = Math.floor(at / states),
        own = wilt && tint === look.flower ? withered : looks[tint]!
      const [dark, mid, light] = own[name] ?? ramps[name]
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1)
        put(
          tone[name] + i,
          t < 0.5 ? mix(dark, mid, t * 2) : mix(mid, light, t * 2 - 1),
          glossy[name] ?? 10,
        )
      }
    }
    for (const [i, [c, gloss, lit]] of Object.entries(fixed)) {
      const window = +i === special.pane || +i === special.glare
      const off = window && state !== 1,
        dead = state === 2 ? ash[+i] : undefined
      if (dead !== undefined) {
        put(+i, dead, 10)
        continue
      }
      put(+i, off ? (+i === special.pane ? 0x232b45 : 0x3a4767) : c, lit && !off ? 255 : gloss)
    }
  }
  return out
}
