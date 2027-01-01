import type { Cue, CueName } from './cue.ts'
import { creatures, said } from './creatures.ts'
import { hushed, use, vary, type Layer, type Recipe } from './layer.ts'
import { keysOf } from './table.ts'

type Stuff = readonly Layer[]
const grounds: Record<string, Stuff> = {
  earth: [use('stepEarth', 0.5)],
  mud: [use('stepMud', 0.75), use('stepEarth', 0.15, { rate: 0.85 })],
  grass: [use('stepGrass', 0.36), use('stepEarth', 0.2)],
  leaves: [use('stepGrass', 0.5)],
  straw: [use('stepStraw', 0.45), use('stepEarth', 0.15)],
  wood: [use('stepWood', 0.5)],
  stone: [use('stepStone', 0.5)],
  metal: [use('stepStone', 0.36, { rate: 1.1 }), use('plate', 0.26, { rate: 1.3, length: 0.3 })],
  water: [use('stepWater', 0.75), use('stepMud', 0.25)],
  bone: [use('stepStone', 0.4, { rate: 1.25 }), use('bone', 0.36, { rate: 1.3, length: 0.25 })],
  flesh: [use('stepMud', 0.7, { rate: 0.75 }), use('gore', 0.32, { rate: 0.8, length: 0.35 })],
  soft: [use('stepEarth', 0.34, { rate: 0.85 }), use('cloth', 0.2)],
  snow: [use('stepStraw', 0.42, { rate: 0.72, low: 3200 }), use('stepEarth', 0.18)],
  cloth: [use('stepWood', 0.24, { low: 700 }), use('cloth', 0.2, { rate: 0.9 })],
}
const same: Record<string, string> = {
  dirt: 'earth',
  soil: 'earth',
  sand: 'soft',
  rock: 'stone',
  gravel: 'stone',
  brick: 'stone',
  plank: 'wood',
  log: 'wood',
  iron: 'metal',
  steel: 'metal',
  armor: 'metal',
  mail: 'metal',
  blood: 'flesh',
  skin: 'flesh',
  hair: 'straw',
  thatch: 'straw',
  hay: 'straw',
  petal: 'grass',
  flower: 'grass',
  leaf: 'leaves',
  ice: 'stone',
  rug: 'cloth',
}
const plain = (stuff?: string) => (stuff && same[stuff]) || stuff || 'earth'
export const ground = (stuff?: string): Stuff => grounds[plain(stuff)] ?? grounds.earth!

// 当たった相手の材ごとの音。
const blows: Record<string, Stuff> = {
  flesh: [use('punch', 0.85), use('gore', 0.45, { at: 0.015, length: 0.5 })],
  soft: [use('punch', 0.7, { rate: 0.85 }), use('cloth', 0.35)],
  cloth: [use('punch', 0.5, { rate: 1.1 }), use('cloth', 0.6)],
  metal: [use('iron', 0.72), use('plate', 0.4, { at: 0.01 })],
  wood: [use('chop', 0.8), use('splinter', 0.18, { rate: 1.3, length: 0.35 })],
  stone: [use('chip', 0.75), use('iron', 0.3, { rate: 1.25, length: 0.25 })],
  bone: [use('bone', 0.8), use('punch', 0.45)],
  earth: [use('shovel', 0.35, { length: 0.25 }), use('bodyfall', 0.5, { rate: 1.2, length: 0.3 })],
  mud: [use('stepMud', 0.8, { rate: 0.7 }), use('bodyfall', 0.4)],
  water: [use('splash', 0.8), use('knock', 0.25)],
  leaves: [use('stepGrass', 0.6), use('crack', 0.35)],
  straw: [use('stepStraw', 0.7), use('punch', 0.35)],
  grass: [use('stepGrass', 0.6)],
  snow: [use('stepStraw', 0.5, { rate: 0.7 }), use('punch', 0.3)],
}
const blow = (stuff?: string): Stuff => blows[stuff ? plain(stuff) : 'flesh'] ?? blows.flesh!

type Folk = { sex: 'f' | 'm'; rate: number }
// 主人公と住民。同じ録音でも、声の高さと呼び方で本人と分かるようにする。
export const folk: Record<string, Folk> = {
  knight: { sex: 'f', rate: 0.95 },
  headsman: { sex: 'f', rate: 0.84 },
  hunter: { sex: 'f', rate: 1.02 },
  robber: { sex: 'f', rate: 1.12 },
  liese: { sex: 'f', rate: 1 },
  berta: { sex: 'f', rate: 0.86 },
  till: { sex: 'f', rate: 1.2 },
  jost: { sex: 'm', rate: 1 },
  mathis: { sex: 'm', rate: 0.84 },
}
export const heroes = new Set(['knight', 'headsman', 'hunter', 'robber'])
// 名を呼ぶ声。高さの動きと、二声か一声かを本人ごとに変える。
const calls: Record<string, Stuff> = {
  liese: [
    use('yell', 0.5, { only: 1, rate: 0.98, length: 0.5, low: 3600 }),
    use('yell', 0.65, { only: 1, at: 0.5, rate: 1.1, bend: 0.86, length: 0.9, low: 3800 }),
  ],
  berta: [use('yell', 0.8, { only: 1, rate: 0.8, bend: 0.92, length: 1.2, low: 3000 })],
  // 声変わり前の、短く跳ねる呼び方。
  till: [
    use('yell', 0.55, { only: 1, rate: 1.32, length: 0.28 }),
    use('yell', 0.6, { only: 1, at: 0.36, rate: 1.46, bend: 1.08, length: 0.45 }),
  ],
  jost: [
    use('yell', 0.8, { only: 0, rate: 1.02, length: 0.95 }),
    use('grunt', 0.15, { at: 0.02, rate: 0.6 }),
  ],
  // 岸から岸へ届かせる、長く震える声。
  mathis: [
    use('yell', 0.8, {
      only: 0,
      rate: 0.8,
      bend: 0.94,
      length: 1.7,
      shake: [5.6, 0.35],
      low: 2600,
    }),
  ],
}
const callers = Object.keys(calls)
// 真似た声。言い終わりが逆さに吸い込まれ、少しずれた声がもう一つ重なる。
function mimicry(voice: Stuff): Layer[] {
  return [
    ...vary(voice, { rate: 0.985 }),
    ...vary(voice, { rate: 1.035, gain: 0.55, at: 0.045 }),
    ...hushed(0.42, { back: true, at: 0.7, rate: 1.1 }),
    use('leather', 0.16, { at: 0.2, rate: 0.6 }),
  ]
}

function person(who: Folk, cue: Cue): Stuff | undefined {
  const { sex, rate } = who
  const f = sex === 'f'
  switch (cue.name) {
    case 'breath':
      return [use(f ? 'gasp' : 'breath', 0.24, { rate: rate * 0.84, low: 3800 })]
    case 'gasp':
      return [use('gasp', 0.5, { rate: rate * (f ? 1 : 0.8) })]
    case 'hurt':
      return [use(f ? 'grunt' : 'hurt', 0.62, { rate })]
    case 'heave':
      return [
        use('swing', 0.5, { rate: 0.7 }),
        use(f ? 'grunt' : 'hurt', 0.4, { rate: rate * 0.92, length: 0.3 }),
      ]
    case 'die':
      return f
        ? [
            use('grunt', 0.55, { only: 1, rate: rate * 0.9 }),
            use('womanMoan', 0.6, { at: 0.4, rate: rate * 0.95, bend: 0.8 }),
          ]
        : [use('deathcry', 0.5, { rate, length: 0.8 }), use('wheeze', 0.5, { at: 0.7, rate })]
    case 'moan':
      return [use(f ? 'womanMoan' : 'moan', 0.55, { rate: f ? rate * 1.1 : rate * 1.25 })]
    case 'shriek':
      return [use(f ? 'scream' : 'deathcry', 0.8, { rate: rate * (f ? 1.18 : 1.15) })]
    case 'sob':
      return f
        ? [use('sob', 0.6, { rate: rate * 1.06 })]
        : [use('manSob', 0.6, { rate: rate * 1.05 })]
    case 'laugh':
      return f
        ? [use('titter', 0.5, { rate: rate * 1.12 })]
        : [use('laugh', 0.5, { rate: rate * 1.35 })]
    case 'whisper':
      return hushed(0.5, { rate: rate * (f ? 1.16 : 1.04) })
    case 'mutter':
      return hushed(0.42, { rate: rate * 0.8 })
    case 'growl':
      return [use(f ? 'grunt' : 'hurt', 0.5, { rate: rate * 0.8 })]
    case 'chew':
      return [use('chew', 0.35, { rate: 1.2, low: 3600 })]
    case 'sniff':
      return [
        use('gasp', 0.3, { rate: 1.3, length: 0.25 }),
        use('gasp', 0.26, { at: 0.3, rate: 1.36, length: 0.25 }),
      ]
    case 'hush':
      return [use('breath', 0.3, { rate: 1.3, high: 1200 })]
    default:
      return undefined
  }
}

const prayer: Stuff = [
  use('prayer', 0.38, { low: 2100 }),
  ...hushed(0.145, { rate: 0.99, at: 0.19 }),
]
const waterPrayer: Stuff = [
  ...vary(prayer, { gain: 0.68, rate: 1.06 }),
  use('gurgle', 0.09, { at: 0.31, rate: 0.86, low: 890 }),
]

const gentle: readonly [number, number] = [0.4, 1.6]
const steady: readonly [number, number] = [-0.12, -0.04]

// 物と出来事の音。生き物の声は creatures.ts から引く。
const things: Record<CueName, Stuff | ((cue: Cue) => Stuff)> = {
  step: (c) => ground(c.stuff),
  land: (c) => [
    ...vary(ground(c.stuff), { rate: 0.72, gain: 1.4 }),
    use('bodyfall', 0.5, { rate: 1.1 }),
    use('cloth', 0.25),
  ],
  slip: (c) => [
    use('drag', 0.55, { rate: 1.3, length: 0.45 }),
    ...vary(ground(c.stuff), { at: 0.2, rate: 1.1, gain: 0.8 }),
  ],
  mail: [use('mail', 0.32, { rate: 1.05, length: 0.5 }), use('leather', 0.12)],
  cloth: [use('cloth', 0.34)],
  breath: [use('breath', 0.4, { attack: 0.06 })],
  gasp: [use('gasp', 0.5)],
  hurt: [use('punch', 0.4), use('hurt', 0.55)],
  die: [use('wheeze', 0.6)],
  fall: (c) => [
    use('bodyfall', 0.8),
    use('cloth', 0.3, { at: 0.1 }),
    ...vary(ground(c.stuff), { at: 0.06, rate: 0.75, gain: 0.8 }),
  ],
  crawl: (c) => [
    use('drag', 0.4, { rate: 0.95, length: 0.6 }),
    ...vary(ground(c.stuff), { at: 0.2, gain: 0.35, rate: 0.9 }),
  ],
  swim: [use('oar', 0.5, { rate: 1.15, length: 0.8 }), use('stepWater', 0.3, { at: 0.3 })],
  splash: [use('plunge', 0.65), use('splash', 0.5, { at: 0.04 })],

  swing: [use('swing', 0.62)],
  heave: [use('swing', 0.8, { rate: 0.55 }), use('hide', 0.3, { rate: 0.9, length: 0.5 })],
  draw: [
    use('leather', 0.36, { rate: 1.2 }),
    use('creak', 0.3, { rate: 1.7, length: 0.6, high: 300 }),
  ],
  loose: [use('bow', 0.8), use('swing', 0.32, { at: 0.02, rate: 1.7 })],
  arrow: (c) => [
    use('swing', 0.2, { rate: 2, length: 0.12 }),
    ...({
      flesh: [use('arrowSoft', 0.8, { only: 2 }), use('gore', 0.3, { length: 0.3 })],
      stone: [
        use('claw', 0.7, { only: 1, rate: 1.4, high: 1500 }),
        use('chip', 0.35, { high: 1800, length: 0.2 }),
      ],
      metal: [use('iron', 0.7, { rate: 1.35, length: 0.35 })],
      earth: [use('arrowSoft', 0.75, { only: 0, low: 1600 })],
      water: [use('drop', 0.7, { rate: 0.9 }), use('splash', 0.3, { only: 1 })],
    }[
      ({ mud: 'earth', grass: 'earth', soft: 'flesh', bone: 'stone' } as Record<string, string>)[
        plain(c.stuff)
      ] ?? plain(c.stuff ?? 'wood')
    ] ?? [use('arrowWood', 0.85)]),
  ],
  hit: (c) => blow(c.stuff),
  block: (c) =>
    plain(c.stuff) === 'wood'
      ? [use('chop', 0.75, { rate: 0.85 }), use('knock', 0.45, { rate: 0.8 }), use('leather', 0.2)]
      : [
          use('iron', 0.8, { rate: 0.92 }),
          use('plate', 0.35, { at: 0.01, rate: 0.9 }),
          use('knock', 0.35, { rate: 0.7 }),
        ],
  shove: [
    use('punch', 0.7, { rate: 0.8 }),
    use('cloth', 0.45, { at: 0.02 }),
    use('drag', 0.3, { at: 0.1, rate: 1.2, length: 0.4 }),
  ],
  break: (c) =>
    ({
      metal: [use('iron', 0.7, { rate: 0.75 }), use('clank', 0.35, { rate: 1.3, length: 0.8 })],
      stone: [use('rock', 0.75, { rate: 1.1 }), use('rubble', 0.55, { at: 0.08 })],
      bone: [use('bone', 0.85, { rate: 0.8 }), use('crack', 0.5, { at: 0.03 })],
    })[plain(c.stuff ?? 'wood')] ?? [
      use('splinter', 0.8, { rate: 1.05 }),
      use('crack', 0.45),
      use('bone', 0.25, { at: 0.02, rate: 0.7 }),
    ],
  unsheathe: [
    use('grate', 0.34, { rate: 1.6, length: 0.5 }),
    use('iron', 0.2, { at: 0.24, rate: 1.7 }),
    use('leather', 0.2),
  ],

  door: (c) =>
    plain(c.stuff ?? 'wood') === 'metal'
      ? [
          use('latch', 0.4, { rate: 0.8 }),
          use('screech', 0.4, { at: 0.12, rate: 0.75, length: 1.1 }),
        ]
      : [use('latch', 0.38), use('creak', 0.55, { at: 0.1, length: 1.15 })],
  doorShut: (c) =>
    plain(c.stuff ?? 'wood') === 'metal'
      ? [use('clank', 0.6, { rate: 0.9 }), use('doorBang', 0.5, { rate: 0.7 })]
      : [use('doorShut', 0.7)],
  latch: [use('latch', 0.6), use('bolt', 0.25, { at: 0.08, length: 0.3 })],
  locked: [
    use('bolt', 0.5, { only: 1, length: 0.35 }),
    use('knock', 0.4, { at: 0.12, rate: 1.1 }),
    use('latch', 0.35, { at: 0.26 }),
  ],
  unlock: [
    use('key', 0.55),
    use('bolt', 0.5, { at: 0.42, length: 0.5 }),
    use('latch', 0.4, { at: 0.62, rate: 0.85 }),
  ],
  // 拳か体当たりで戸を打つ。戸の鳴りに金具の震えを足す。
  pound: (c) =>
    c.stuff === 'plank'
      ? [
          use('knock', 0.67, { rate: 0.85 }),
          use('boardCreak', 0.45, { at: 0.04, length: 0.38 }),
          use('doorBang', 0.34, { low: 950 }),
        ]
      : ({
          glass: [use('knock', 0.7, { rate: 1.2 }), use('pane', 0.2, { at: 0.02, length: 0.22 })],
          metal: [use('doorBang', 0.6, { rate: 0.8 }), use('clank', 0.6, { rate: 0.7 })],
          stone: [
            use('rock', 0.6, { rate: 0.9, length: 0.5 }),
            use('rubble', 0.3, { at: 0.1, length: 0.5 }),
          ],
        }[plain(c.stuff ?? 'wood')] ?? [
          use('doorBang', 0.92),
          use('bolt', 0.24, { at: 0.03, only: 1, length: 0.2 }),
          use('bodyDeep', 0.25),
        ]),
  splinter: (c) =>
    c.boards === 0
      ? [
          use('splinter', 0.88, { rate: 0.86 }),
          use('timber', 0.57, { at: 0.11, length: 0.66 }),
          use('bolt', 0.43, { at: 0.36, length: 0.26 }),
        ]
      : [
          use('splinter', 0.78),
          use('crack', 0.35, { at: 0.05 }),
          use('doorBang', 0.4, { rate: 1.1 }),
        ],
  crash: (c) =>
    plain(c.stuff ?? 'wood') === 'glass'
      ? [use('glass', 0.7), use('pane', 0.75), use('splinter', 0.3, { at: 0.03 })]
      : [use('breach', 0.8), use('timber', 0.55, { at: 0.1 }), use('bodyDeep', 0.4)],
  creak: (c) =>
    plain(c.stuff ?? 'wood') === 'metal'
      ? [use('screech', 0.42, { rate: 0.72, length: 1 })]
      : [use('boardCreak', 0.55, { rate: 0.95 })],
  // 抜ける前の床。細い割れが走ってから、低く沈む。
  crack: (c) =>
    plain(c.stuff ?? 'wood') === 'stone'
      ? [
          use('chip', 0.7),
          use('rubble', 0.35, { at: 0.1, only: 1 }),
          use('knuckle', 0.3, { length: 1 }),
        ]
      : [
          use('crack', 0.7),
          use('crack', 0.5, { at: 0.17, rate: 0.8 }),
          use('bigCreak', 0.5, { at: 0.08, rate: 0.85, length: 1 }),
          use('timber', 0.2, { at: 0.3, rate: 0.8 }),
        ],
  nail: [use('nail', 0.72), use('chop', 0.3, { rate: 1.4, length: 0.15 })],
  saw: [use('sawing', 0.7, { high: 500 })],
  chop: [use('chop', 0.85), use('splinter', 0.22, { at: 0.02, rate: 1.4, length: 0.3 })],
  dig: (c) =>
    plain(c.stuff) === 'stone'
      ? [use('pick', 0.7), use('rubble', 0.3, { at: 0.1, length: 0.5 })]
      : [use('shovel', 0.65), use('rubble', 0.2, { at: 0.35, rate: 1.3, length: 0.4 })],
  pick: [use('pick', 0.8), use('chip', 0.3, { at: 0.03 })],
  chest: [
    use('latch', 0.4, { rate: 0.75 }),
    use('hinge', 0.35, { at: 0.12, rate: 0.7 }),
    use('dragWood', 0.25, { at: 0.1, length: 0.4 }),
  ],
  cloths: [
    use('cloth', 0.4),
    use('cloth', 0.35, { at: 0.24, rate: 0.9 }),
    use('leather', 0.2, { at: 0.12 }),
  ],
  coins: [use('coins', 0.45)],
  paper: [use('paper', 0.45)],
  pot: [use('pottery', 0.65)],
  glass: [use('glass', 0.7), use('pane', 0.3, { at: 0.02, length: 0.8 })],
  cast: (c) => [
    use('knock', 0.58, { rate: 0.78 }),
    c.stuff === 'wood' ? use('leather', 0.32) : use('iron', 0.57, { rate: 1.18, length: 0.62 }),
    use('knock', 0.26, { at: 0.115, rate: 1.25 }),
  ],
  vials: [
    use('jingle', 0.24, { rate: 1.26, length: 0.16 }),
    use('jingle', 0.17, { rate: 1.5, at: 0.19, length: 0.22 }),
  ],
  chain: [use('chain', 0.62)],
  tendon: (c) =>
    c.stuff === 'rope'
      ? [
          use('bow', 0.78, { rate: 0.73, length: 0.46 }),
          use('splinter', 0.58, { at: 0.025, rate: 1.18, length: 0.31 }),
          use('bigCreak', 0.5, { at: 0.12, rate: 0.74, bend: 0.6, length: 0.9 }),
        ]
      : [use('bow', 0.7, { rate: 0.6 }), use('gore', 0.4, { at: 0.03, length: 0.4 })],
  winch: [
    use('ratchet', 0.6, { rate: 0.8 }),
    use('chain', 0.25, { at: 0.2 }),
    use('wheelSqueak', 0.14, { at: 0.5, rate: 0.8 }),
  ],
  wheel: [use('millwheel', 0.55, { low: 2800 }), use('millgear', 0.45, { low: 2000 })],
  gate: [
    use('chainDrag', 0.5),
    use('grind', 0.6, { rate: 0.85 }),
    use('screech', 0.2, { at: 0.3, rate: 0.6, length: 1.2 }),
  ],
  bridge: [
    use('chainDrag', 0.55, { rate: 0.85 }),
    use('creakLong', 0.5, { rate: 0.7 }),
    use('timber', 0.6, { at: 1.1, rate: 0.7 }),
  ],
  lift: [
    use('ratchet', 0.45, { rate: 0.65 }),
    use('creakLong', 0.35, { rate: 0.85, length: 1.8 }),
    use('chain', 0.25, { at: 0.6 }),
  ],
  oar: [use('oar', 0.62), use('leather', 0.18, { at: 0.1, rate: 0.7 })],
  cart: [use('wagon', 0.55, { attack: 0.06 }), use('wheelSqueak', 0.16, { at: 0.5, rate: 0.75 })],
  bell: (c) => {
    if (c.stuff === 'tug')
      return [
        use('chain', 0.44, { length: 0.46, at: 0.22 }),
        use('handbell', 0.35, { rate: 0.73, at: 0.54 }),
      ]
    if (c.stuff === 'taut')
      return [
        use('bow', 0.66, { rate: 0.58, bend: 1.8 }),
        use('chainDrag', 0.38, { at: 0.11, length: 0.76 }),
        use('toll', 0.36, { at: 0.42, length: 0.94 }),
      ]
    if (c.stuff === 'tower') return [use('toll', 0.95), use('toll', 0.57, { at: 0.86, rate: 0.96 })]
    return [use('handbell', 0.75)]
  },
  horn: [use('warhorn', 0.75), use('foghorn', 0.24, { rate: 1.68 })],

  ignite: [use('match', 0.5, { rate: 0.85 }), use('flare', 0.45, { at: 0.14 })],
  douse: [use('flare', 0.32, { rate: 1.4, only: 2, length: 0.4 }), use('sizzle', 0.3)],
  fire: [use('ember', 0.42), use('flare', 0.16, { rate: 0.7, low: 900 })],
  drip: [use('drop', 0.42)],
  pour: [use('pour', 0.5)],
  bubble: [use('boil', 0.55)],
  // 膨れた体が破れる。破れる音と、飛び散って落ちる音。
  burst: [
    use('gore', 0.85, { rate: 0.8 }),
    use('plunge', 0.65, { at: 0.03, rate: 0.85 }),
    use('bodyDeep', 0.6),
    use('splash', 0.35, { at: 0.35 }),
  ],
  sizzle: [use('sizzle', 0.45), use('hiss', 0.14, { rate: 1.4 })],
  ember: [use('ember', 0.4, { rate: 1.1 })],

  moan: [use('moan', 0.7)],
  growl: [use('growl', 0.7)],
  shriek: [use('shriek', 0.8)],
  sniff: [
    use('snort', 0.4, { rate: 1.3, length: 0.35 }),
    use('snort', 0.4, { at: 0.38, rate: 1.4, length: 0.3 }),
  ],
  chitter: [use('mandibles', 0.6)],
  buzz: [use('flies', 1.6, { length: 1.6, attack: 0.2 })],
  gurgle: [use('gurgle', 0.6)],
  whinny: [use('neigh', 0.75)],
  howl: [use('howl', 0.8)],
  bark: [use('woof', 0.9), use('snarl', 0.35, { at: 0.2, length: 0.5 })],
  caw: [use('caw', 0.7), use('caw', 0.55, { at: 0.42, rate: 0.95 })],
  roar: [use('roar', 0.9)],
  whisper: hushed(0.55),
  call: (c) => calls[callers[Math.floor((c.vary ?? 0) * callers.length) % callers.length]!]!,
  sob: [use('sob', 0.55)],
  laugh: [use('laugh', 0.55)],
  chew: [use('chew', 0.6), use('gore', 0.25, { at: 0.15 })],
  wing: [use('wing', 0.7)],
  slither: [
    use('dragBody', 0.5, { rate: 1.2, high: 500 }),
    use('hiss', 0.18, { at: 0.2, rate: 0.8 }),
  ],
  drag: [use('grate', 0.4, { rate: 0.6 }), use('grind', 0.45, { rate: 0.6 })],
  grind: [use('grind', 0.7)],
  mutter: (c) =>
    c.stuff === 'song'
      ? // 壁の奥で大勢が口を閉じて歌う、低い節。
        [
          [0, 0.8, 1.1],
          [0.95, 0.9, 0.75],
          [1.6, 0.96, 1.2],
          [2.7, 0.72, 1.9],
        ].flatMap(([at, rate, length]) =>
          [1, 1.012].map((off) =>
            use('foghorn', 0.42, {
              at: at! + (off - 1) * 4,
              rate: rate! * off,
              length: length!,
              attack: 0.16,
              low: 620,
              shake: [4.6, 0.18],
            }),
          ),
        )
      : hushed(0.45, { rate: 0.8 }),
  hush: [use('gasp', 0.8, { rate: 0.9, length: 0.36 })],

  // 鼓動の本体は heart.ts が作る。ここでは、読めない時にも低い一打が鳴るようにする。
  heartbeat: [use('bodyDeep', 0.9, { rate: 0.8 }), use('bodyDeep', 0.7, { at: 0.36, rate: 0.9 })],
  stake: [
    use('spike', 0.6, { rate: 0.62 }),
    use('wedge', 0.62),
    use('rock', 0.55, { at: 0.02, rate: 0.55 }),
    use('earth', 0.7, { at: 0.05, length: 2.4 }),
    use('deep', 0.5, { at: 0.5, rate: 0.62, attack: 0.5 }),
  ],
  quake: [
    use('earth', 0.9),
    use('slide', 0.45, { at: 0.15, rate: 0.75 }),
    use('timber', 0.25, { at: 0.8, rate: 0.7 }),
  ],
  toll: [use('toll', 0.8, { rate: 0.66 }), use('toll', 0.3, { rate: 0.664, at: 0.02 })],
  // 倒れた物の両端では破片だけを鳴らし、重い着地音は中央の一打に絞る。
  collapse: (c) =>
    c.stuff === 'rubble'
      ? [
          use('rock', 0.58, { rate: 0.82, length: 0.4 }),
          use('rubble', 0.52, { at: 0.085, length: 1.15 }),
        ]
      : [
          use('collapse', 0.85),
          use('boulders', 0.55, { at: 0.1 }),
          use('bodyDeep', 0.6),
          use('rubble', 0.35, { at: 1.5, only: 3 }),
        ],
  // 五つの岩が指として動く。節の鳴り、岩肌の崩れ、地の揺れ。
  fingers: [
    use('knuckle', 0.9, { rate: 0.8 }),
    use('knuckle', 0.55, { at: 0.9, rate: 1.05 }),
    use('grind', 0.6, { at: 0.2, rate: 0.42 }),
    use('bigCreak', 0.35, { at: 0.5, rate: 0.45 }),
    use('slide', 0.35, { at: 0.8, rate: 0.7 }),
    use('earth', 0.3, { at: 0.1, rate: 0.9 }),
  ],
  gaze: [use('lens', 0.65), use('glare', 1, { length: 1.6, attack: 0.5 })],
  awaken: [
    use('choirBack', 0.6),
    use('earth', 0.9, { at: 0.4, rate: 0.85 }),
    use('choirLow', 0.75, { at: 1.5, rate: 0.8 }),
    use('foghorn', 0.4, { at: 1.7, rate: 0.5, attack: 0.5 }),
  ],
  thunder: [use('thunder', 0.75)],

  open: [
    use('leather', 0.26, { rate: 1.25, length: 0.4 }),
    use('paper', 0.16, { at: 0.05, rate: 1.1, length: 0.3 }),
  ],
  close: [
    use('leather', 0.22, { rate: 1.05, length: 0.3 }),
    use('knock', 0.12, { at: 0.12, rate: 1.4 }),
  ],
  pickUp: [use('cloth', 0.26, { rate: 1.15 }), use('latch', 0.12, { at: 0.06, rate: 1.4 })],
  putDown: [use('knock', 0.28, { rate: 0.95 }), use('cloth', 0.16)],
  equip: [
    use('leather', 0.34, { rate: 1.1, length: 0.5 }),
    use('jingle', 0.12, { at: 0.12, rate: 0.8 }),
    use('latch', 0.2, { at: 0.26 }),
  ],
  write: [use('quill', 0.34), use('quill', 0.28, { at: 0.8, rate: 0.93 })],
  deny: [use('refuse', 0.5)],
  choose: [use('tick', 0.3)],
}
export const cueNames = keysOf(things)

const screen = new Set<CueName>([
  'open',
  'close',
  'pickUp',
  'putDown',
  'equip',
  'write',
  'deny',
  'choose',
])
const wide = new Set<CueName>(['quake', 'fingers', 'awaken', 'thunder', 'heartbeat'])
// 誰の音でも危険を知らせるもの。
const alarms: Partial<Record<CueName, number>> = {
  block: 0.85,
  pound: 0.85,
  splinter: 0.95,
  crash: 0.8,
  crack: 0.9,
  creak: 0.25,
  door: 0.22,
  unlock: 0.22,
  burst: 0.7,
  quake: 0.7,
  collapse: 0.9,
  fingers: 1,
  gaze: 1,
  awaken: 0.8,
  stake: 0.6,
  toll: 0.55,
  heartbeat: 0.75,
  horn: 0.6,
  growl: 0.85,
  shriek: 1,
  hush: 1,
  roar: 1,
  howl: 0.65,
  bark: 0.75,
  moan: 0.5,
  sniff: 0.6,
  gurgle: 0.45,
  chitter: 0.45,
  buzz: 0.4,
  slither: 0.6,
  drag: 0.6,
  caw: 0.55,
  whinny: 0.6,
  wing: 0.65,
  chew: 0.4,
  laugh: 0.5,
  call: 0.45,
  whisper: 0.35,
  mutter: 0.25,
  grind: 0.45,
  sob: 0.2,
}
// 敵が動いて立てる音。予備動作は、襲う声と同じ強さで残す。
const foul: Partial<Record<CueName, number>> = {
  step: 0.45,
  land: 0.7,
  crawl: 0.5,
  swim: 0.55,
  splash: 0.6,
  swing: 0.9,
  heave: 0.95,
  draw: 0.9,
  loose: 0.9,
  breath: 0.5,
  gasp: 0.8,
  mail: 0.4,
  cloth: 0.3,
  unsheathe: 0.9,
  chain: 0.45,
  tendon: 0.8,
  door: 0.5,
  die: 0.2,
  hurt: 0.3,
  fall: 0.2,
}
const bosses = new Set([
  'oswald',
  'congregation',
  'golm',
  'knell',
  'caller',
  'eye',
  'wolfram',
  'sexton',
  'thatcher',
])
const isFoe = (who?: string) => !!who && who in creatures
export function danger(cue: Cue) {
  if (cue.name === 'tendon' && cue.stuff === 'rope') return 0.8
  if (cue.who && cue.who in folk && cue.stuff !== 'caller') {
    // 住民が襲われている声だけは、離れていても残す。
    if (heroes.has(cue.who)) return 0
    return (
      ({ shriek: 0.7, call: 0.4, sob: 0.2 } as Partial<Record<CueName, number>>)[cue.name] ?? 0.05
    )
  }
  const base = alarms[cue.name] ?? (isFoe(cue.who) ? foul[cue.name] : undefined) ?? 0
  return Math.min(1, base * (bosses.has(cue.who ?? '') ? 1.3 : 1))
}

const gaps: Partial<Record<CueName, readonly [number, number]>> = {
  winch: steady,
  wheel: steady,
  saw: steady,
  gate: steady,
  bridge: [0.1, 0.3],
  lift: steady,
  cart: steady,
  quake: [-0.9, -0.5],
  fingers: [-0.8, -0.4],
  oar: [0.5, 0.8],
  drip: [0.6, 3.4],
  fire: [0.1, 1.4],
  slither: [-0.25, 0.1],
  drag: [-0.3, 0],
  grind: [-0.2, 0.2],
  moan: [0.8, 3.6],
  breath: [0.5, 1.1],
  growl: [0.2, 1.2],
  gaze: [2.5, 4],
  buzz: [-0.4, -0.3],
  mutter: [0.3, 1.5],
  whisper: [0.6, 2.4],
  sob: [0.5, 2],
  chew: [0.1, 0.9],
  chitter: [0.05, 0.7],
  toll: [1.4, 1.8],
}
const unders: Partial<Record<CueName, Stuff>> = {
  fire: [use('fire', 1.1)],
  gaze: [use('glare', 0.75)],
  buzz: [use('flies', 1.7)],
  bubble: [use('blood', 1.3)],
  pour: [use('marsh', 1.4, { rate: 1.5 })],
  quake: [use('cave', 2.6, { rate: 0.8 })],
}

export function recipe(cue: Cue): Recipe {
  const { name } = cue
  const beast = cue.who ? creatures[cue.who] : undefined
  const human = cue.who ? folk[cue.who] : undefined
  const base = things[name]
  let layers = typeof base === 'function' ? base(cue) : base
  if (cue.stuff === 'prayer' && (name === 'mutter' || name === 'whisper'))
    layers = name === 'whisper' ? waterPrayer : prayer
  else if (name === 'call' && (cue.who === 'caller' || cue.stuff === 'caller'))
    layers = mimicry((cue.who ? calls[cue.who] : undefined) ?? layers)
  else if (name === 'call' && cue.who && calls[cue.who]) layers = calls[cue.who]!
  else if (human) {
    layers = person(human, cue) ?? layers
    // 主人公自身の足音と衣擦れは、周りの音を聞く邪魔にならない大きさにする。
    if (heroes.has(cue.who!) && ['step', 'mail', 'cloth', 'land', 'crawl'].includes(name))
      layers = vary(layers, { gain: cue.who === 'hunter' ? 0.46 : 0.6 })
    if (cue.who === 'knight' && name === 'step')
      layers = [...layers, use('gear', 0.12, { at: 0.03, rate: 1.1 })]
    if (cue.who === 'headsman' && name === 'step') layers = vary(layers, { rate: 0.92, gain: 1.1 })
  } else if (beast) {
    if (name === 'step' || name === 'crawl') layers = beast.step?.(ground(cue.stuff)) ?? layers
    else layers = said(beast, name) ?? layers
    // 倒れる音と打撃は材で決め、声だけを生き物から足す。
    if (name === 'heave' || name === 'gasp')
      layers = [...layers, ...vary(beast.fierce, { gain: 0.6, length: 0.7 })]
  }
  return {
    layers,
    danger: danger(cue),
    reach: screen.has(name) ? 'screen' : wide.has(name) ? 'wide' : 'world',
    ...(gaps[name] || cue.id ? { gap: gaps[name] ?? gentle } : {}),
    ...(unders[name] ? { under: unders[name] } : {}),
    ...(name === 'hush' ? { still: 0.8 } : name === 'gaze' ? { still: 0.6 } : {}),
  }
}
