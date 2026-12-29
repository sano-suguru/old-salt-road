import type { CueName } from './cue.ts'
import { hushed, use, vary, type Layer } from './layer.ts'

type Step = readonly Layer[]
type Creature = {
  // ふだんの声と、襲う時の声。決めていない声はここから作る。
  calm: readonly Layer[]
  fierce: readonly Layer[]
  says?: Partial<Record<CueName, readonly Layer[]>>
  // 足音。ground は足元の材の音。
  step?: (ground: Step) => readonly Layer[]
}

// 兜の中で響く声。
const helm = [880, 9] as const
const throes = (clip: Layer['clip'], rate: number, gain = 0.8): Layer[] => [
  use(clip, gain, { rate, bend: 0.7 }),
]

export const creatures: Record<string, Creature> = {
  walker: {
    calm: [use('moan', 0.72, { rate: 0.94, attack: 0.05 })],
    fierce: [
      use('throat', 0.8, { rate: 1.1 }),
      use('moan', 0.45, { rate: 1.12, at: 0.05, length: 0.9 }),
    ],
    says: {
      breath: [use('wheeze', 0.45, { rate: 0.85, length: 1.3, attack: 0.15 })],
      shriek: [use('moan', 0.8, { rate: 1.35, bend: 0.85 }), use('bark', 0.6, { at: 0.03 })],
      mutter: [
        use('throat', 0.3, { rate: 0.62, low: 1400, length: 1.9, attack: 0.3 }),
        use('moan', 0.32, { at: 0.35, rate: 0.7, low: 1100, attack: 0.25 }),
      ],
      die: throes('wheeze', 0.78),
    },
    step: (g) => [
      ...vary(g, { rate: 0.86, gain: 0.8 }),
      use('drag', 0.42, { at: 0.13, length: 0.6 }),
    ],
  },
  runner: {
    // 荒い呼吸だけが近づく。声帯を使わないので、うめきとは紛れない。
    calm: [use('pant', 0.7, { only: 1, rate: 0.8 }), use('bone', 0.22, { at: 0.1, only: 2 })],
    fierce: [
      use('pant', 0.85, { only: 0, rate: 1.12 }),
      use('crack', 0.35, { at: 0.28 }),
      use('pant', 0.7, { only: 2, at: 0.55, rate: 1.2 }),
    ],
    says: {
      shriek: [
        use('deathcry', 0.85, { only: 0, rate: 1.22, bend: 1.15, length: 1.1 }),
        use('pant', 0.4, { rate: 1.4 }),
      ],
      // 首が向く。骨の鳴りと、吸い込む息。
      growl: [use('bone', 0.75, { only: 2 }), use('pant', 0.6, { at: 0.12, only: 3, rate: 0.8 })],
      hush: [
        use('gasp', 0.95, { rate: 0.95, length: 0.34 }),
        use('bone', 0.3, { at: 0.02, only: 2 }),
      ],
      hurt: [use('pant', 0.8, { only: 3, rate: 1.35, length: 0.3 }), use('gore', 0.3)],
      die: [use('pant', 0.7, { rate: 0.62, bend: 0.5 }), use('gore', 0.35, { at: 0.2 })],
    },
    step: (g) => [
      ...vary(g, { rate: 1.18, gain: 0.55 }),
      use('rush', 0.6, { rate: 1.05 }),
      use('gore', 0.13, { rate: 1.9, length: 0.14 }),
    ],
  },
  // 生きている人の声。うめきも喉鳴りも使わず、短い息と掛け声だけにする。
  deserter: {
    calm: [use('pant', 0.35, { rate: 0.72, length: 0.6, attack: 0.08 })],
    fierce: [
      use('bark', 0.55, { rate: 1.18, length: 0.32 }),
      use('pant', 0.4, { at: 0.03, rate: 0.9 }),
    ],
    says: {
      hurt: [
        use('gasp', 0.85, { rate: 0.8, length: 0.4 }),
        use('bark', 0.35, { rate: 1.3, length: 0.2 }),
      ],
      die: [
        use('gasp', 0.7, { rate: 0.6, bend: 0.7 }),
        use('pant', 0.4, { at: 0.35, rate: 0.55, bend: 0.6 }),
      ],
    },
  },
  crawler: {
    calm: [
      use('wheeze', 0.62, { rate: 0.7, attack: 0.1 }),
      use('scratch', 0.2, { at: 0.35, rate: 0.7 }),
    ],
    fierce: [
      use('wheeze', 0.75, { rate: 1.15, length: 0.7 }),
      use('claw', 0.45, { at: 0.04 }),
      use('bark', 0.45, { rate: 0.7, at: 0.12 }),
    ],
    step: () => [use('dragBody', 0.5, { length: 0.8 }), use('scratch', 0.25, { rate: 0.8 })],
  },
  bloated: {
    calm: [use('moan', 0.5, { rate: 0.62, low: 1100 }), use('boil', 0.6, { at: 0.1, rate: 1.1 })],
    fierce: [use('gurgle', 0.7, { rate: 0.8 }), use('throat', 0.6, { rate: 0.7, low: 1600 })],
    says: {
      burst: [
        use('gore', 0.9, { rate: 0.75 }),
        use('plunge', 0.75, { at: 0.03, rate: 0.8 }),
        use('bodyDeep', 0.6),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 0.75 }),
      use('churn', 0.32, { at: 0.08, rate: 1.4, length: 0.5 }),
    ],
  },
  armored: {
    calm: [use('heave', 0.7, { peak: helm, rate: 0.9 }), use('mail', 0.16, { at: 0.2, rate: 0.9 })],
    fierce: [
      use('bark', 0.75, { rate: 0.82, peak: helm }),
      use('plate', 0.5, { at: 0.06, rate: 0.9 }),
      use('grate', 0.28, { at: 0.12, length: 0.7 }),
    ],
    says: {
      hurt: [use('plate', 0.75, { rate: 0.95 }), use('bark', 0.4, { peak: helm, length: 0.3 })],
    },
    step: (g) => [
      ...vary(g, { rate: 0.8 }),
      use('plate', 0.26, { at: 0.03, rate: 1.1 }),
      use('gear', 0.4),
    ],
  },
  paired: {
    // 二つの喉が、少しずれて同じ言葉を言おうとする。
    calm: [use('moan', 0.55, { rate: 0.98 }), use('womanMoan', 0.5, { at: 0.21, rate: 0.93 })],
    fierce: [
      use('bark', 0.6, { rate: 0.9 }),
      use('scream', 0.5, { at: 0.13, rate: 0.72, length: 0.8 }),
    ],
    step: (g) => [...vary(g, { rate: 0.84 }), ...vary(g, { rate: 0.96, at: 0.16, gain: 0.8 })],
  },
  headless: {
    // 首のない喉を通る風と、提げた首のささやき。
    calm: [
      use('heave', 0.5, { rate: 0.8, high: 300, low: 2200 }),
      use('gurgle', 0.36, { rate: 1.3, length: 0.8 }),
    ],
    fierce: [use('heave', 0.8, { rate: 1.3, high: 250 }), use('gore', 0.4, { at: 0.1, rate: 0.9 })],
    says: {
      whisper: hushed(0.7, { rate: 0.82 }),
      call: [use('yell', 0.55, { only: 0, rate: 0.72, low: 2300 }), ...hushed(0.4, { at: 0.2 })],
      laugh: [use('laugh', 0.6, { rate: 0.8, low: 2600 })],
    },
  },
  ghoul: {
    calm: [
      use('snarl', 0.36, { rate: 0.68, low: 1900, attack: 0.1 }),
      use('chew', 0.4, { at: 0.2 }),
    ],
    fierce: [
      use('snarl', 0.6, { rate: 0.95, bend: 1.3 }),
      use('chew', 0.6, { rate: 1.45, length: 0.5 }),
      use('titter', 0.4, { rate: 0.78, at: 0.05, length: 0.8 }),
    ],
    says: {
      // 仲間を呼ぶ、笑いに似た声。
      howl: [
        use('titter', 0.75, { rate: 0.95, bend: 1.35 }),
        use('snarl', 0.35, { at: 0.2, rate: 1.3 }),
      ],
      chew: [
        use('bone', 0.5, { only: 5 }),
        use('chew', 0.7, { at: 0.08, rate: 0.95 }),
        use('gore', 0.3, { at: 0.5 }),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 1.1, gain: 0.75 }),
      use('claw', 0.18, { at: 0.02, rate: 0.8 }),
    ],
  },
  drowned: {
    calm: [use('moan', 0.55, { rate: 0.7, low: 800 }), use('gurgle', 0.5, { at: 0.08, rate: 0.9 })],
    fierce: [
      use('gurgle', 0.8, { rate: 1.25, length: 0.9 }),
      use('bark', 0.6, { rate: 0.62, low: 1400, at: 0.05 }),
      use('splash', 0.3, { only: 1 }),
    ],
    step: (g) => [
      ...vary(g, { rate: 0.75, gain: 0.7 }),
      use('stepWater', 0.35, { rate: 0.8, at: 0.04 }),
      use('stepMud', 0.3),
    ],
  },
  hound: {
    calm: [use('panting', 0.6, { rate: 1.12 }), use('collar', 0.3, { at: 0.1 })],
    fierce: [use('snarl', 0.8, { rate: 1.02 }), use('collar', 0.25, { at: 0.03, rate: 0.8 })],
    says: {
      bark: [use('woof', 0.95, { only: 0 }), use('snarl', 0.3, { at: 0.18, length: 0.4 })],
      howl: [use('howl', 0.8, { rate: 1.12 }), use('woof', 0.35, { only: 1, rate: 0.9 })],
      sniff: [
        use('panting', 0.55, { only: 1, rate: 1.35, length: 0.3 }),
        use('panting', 0.5, { only: 1, at: 0.36, rate: 1.4, length: 0.3 }),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 1.4, gain: 0.5 }),
      ...vary(g, { rate: 1.5, gain: 0.45, at: 0.09 }),
      use('collar', 0.2),
    ],
  },
  wolf: {
    calm: [use('purr', 0.7, { rate: 1.1, high: 60 }), use('panting', 0.25, { rate: 0.7, at: 0.2 })],
    fierce: [use('beast', 0.9, { rate: 0.92 }), use('hide', 0.2, { rate: 0.8 })],
    says: {
      howl: [
        use('howl', 0.85, { rate: 0.76 }),
        use('beast', 0.3, { rate: 0.7, at: 0.1, low: 900 }),
      ],
      sniff: [use('panting', 0.7, { only: 0, rate: 0.75 })],
      hurt: [use('beast', 0.8, { rate: 1.35, length: 0.45, only: 3 })],
    },
    step: (g) => [
      ...vary(g, { rate: 0.95, gain: 0.7 }),
      use('claw', 0.2, { at: 0.02 }),
      ...vary(g, { rate: 1.05, gain: 0.5, at: 0.11 }),
    ],
  },
  charger: {
    // 頭がないので、いななきは胸と首の穴から漏れる。
    calm: [use('snort', 0.65, { rate: 0.75, high: 120 }), use('jingle', 0.2, { at: 0.15 })],
    fierce: [
      use('neigh', 0.75, { rate: 0.62, low: 1300 }),
      use('heave', 0.6, { rate: 0.7 }),
      use('paw', 0.4, { at: 0.25 }),
    ],
    says: {
      whinny: [
        use('neigh', 0.85, { rate: 0.6, low: 1500, bend: 0.85 }),
        use('heave', 0.5, { rate: 0.6, high: 200, at: 0.1 }),
      ],
      sniff: [use('paw', 0.7), use('snort', 0.5, { at: 0.3, rate: 0.8 })],
    },
    step: (g) => [
      use('hoof', 0.8, { rate: 0.8 }),
      ...vary(g, { rate: 0.7, gain: 0.4 }),
      use('jingle', 0.14, { at: 0.05 }),
    ],
  },
  stag: {
    calm: [use('snort', 0.6, { rate: 0.95 }), use('bone', 0.3, { at: 0.35, rate: 0.7 })],
    fierce: [
      use('tusk', 0.85, { rate: 1.15 }),
      use('bone', 0.4, { at: 0.05, rate: 0.6 }),
      use('quills', 0.2, { rate: 0.7 }),
    ],
    says: { sniff: [use('paw', 0.6, { rate: 1.1 }), use('snort', 0.4, { at: 0.4 })] },
    step: (g) => [use('hoof', 0.5, { rate: 1.1 }), ...vary(g, { rate: 0.95, gain: 0.5 })],
  },
  kelpie: {
    calm: [use('snort', 0.5, { rate: 0.85 }), use('gurgle', 0.45, { at: 0.15, rate: 0.9 })],
    fierce: [
      use('bray', 0.75, { rate: 0.95 }),
      use('gurgle', 0.6, { at: 0.05, rate: 1.3 }),
      use('plunge', 0.4, { at: 0.1 }),
    ],
    says: {
      // 近づいてほしい時は、普通の馬に聞こえる。わずかに水が混じる。
      whinny: [
        use('neigh', 0.75, { rate: 0.98, only: 0 }),
        use('gurgle', 0.22, { at: 0.4, rate: 1.1, low: 1200 }),
      ],
    },
    step: (g) => [
      use('hoof', 0.5, { rate: 0.9, low: 2000 }),
      use('stepWater', 0.4),
      ...vary(g, { rate: 0.9, gain: 0.3 }),
    ],
  },
  harpy: {
    calm: [
      use('caw', 0.7, { rate: 0.85 }),
      use('womanMoan', 0.4, { at: 0.1, rate: 1.25, length: 0.6 }),
    ],
    fierce: [use('harpy', 0.7), use('scream', 0.65, { at: 0.02, rate: 1.05 })],
    says: {
      caw: [
        use('caw', 0.8, { rate: 0.9 }),
        use('caw', 0.6, { at: 0.34, rate: 0.84 }),
        use('titter', 0.25, { at: 0.2, rate: 1.2, length: 0.5 }),
      ],
      laugh: [use('titter', 0.7, { rate: 1.18 }), use('caw', 0.4, { at: 0.5 })],
      wing: [use('wing', 0.75, { rate: 1.25 }), use('hide', 0.2, { rate: 1.3 })],
    },
    step: () => [use('claw', 0.4, { rate: 0.9 })],
  },
  wyvern: {
    calm: [use('lizard', 0.6, { rate: 1.1 }), use('hide', 0.4, { at: 0.2, rate: 0.6 })],
    fierce: [use('eagle', 0.7, { bend: 0.8 }), use('shriek', 0.55, { at: 0.05, rate: 0.85 })],
    says: {
      wing: [use('wing', 0.95, { rate: 0.62 }), use('hide', 0.5, { at: 0.05, rate: 0.55 })],
      // 急降下。上がりながら近づく風切り。
      swing: [
        use('hide', 0.6, { rate: 0.7, bend: 1.8 }),
        use('swing', 0.8, { rate: 0.4, bend: 1.7 }),
        use('eagle', 0.5, { at: 0.2, bend: 1.2 }),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 0.6 }),
      use('claw', 0.4, { rate: 0.65 }),
      use('bodyDeep', 0.35),
    ],
  },
  gargoyle: {
    calm: [use('grind', 0.65, { rate: 0.95, length: 1 }), use('purr', 0.35, { rate: 0.8 })],
    fierce: [
      use('purr', 0.7, { rate: 0.72, high: 90 }),
      use('grind', 0.6, { rate: 1.3, length: 0.8 }),
      use('chip', 0.4, { at: 0.1 }),
    ],
    says: {
      grind: [
        use('grind', 0.75, { rate: 1.12, length: 0.8 }),
        use('claw', 0.42, { at: 0.1, only: 2 }),
      ],
      wing: [use('hide', 0.5, { rate: 0.5 }), use('grind', 0.4, { rate: 1.5, length: 0.6 })],
      land: [
        use('rock', 0.95, { rate: 0.85 }),
        use('rubble', 0.45, { at: 0.1 }),
        use('bodyDeep', 0.5),
      ],
      hurt: [use('chip', 0.8), use('rubble', 0.3, { at: 0.05, only: 1 })],
      die: [use('rock', 0.9, { rate: 0.75 }), use('rubble', 0.7, { at: 0.12, only: 3 })],
    },
    step: () => [use('rock', 0.4, { rate: 1.45, length: 0.3 }), use('claw', 0.35, { at: 0.02 })],
  },
  troll: {
    calm: [use('troll', 0.62, { rate: 0.8, low: 1800 }), use('grind', 0.2, { rate: 0.6 })],
    fierce: [use('roar', 0.85, { rate: 0.7 }), use('troll', 0.6, { rate: 1.05 })],
    says: {
      chew: [
        use('rock', 0.4, { rate: 1.3, length: 0.4 }),
        use('chew', 0.6, { rate: 0.6 }),
        use('rubble', 0.3, { at: 0.3 }),
      ],
    },
    step: (g) => [
      use('bodyfall', 0.8, { rate: 0.52, only: 0 }),
      use('bodyDeep', 0.5),
      use('rubble', 0.25, { at: 0.07, length: 0.4 }),
      ...vary(g, { rate: 0.6, gain: 0.5 }),
    ],
  },
  basilisk: {
    calm: [
      use('lizard', 0.65, { rate: 0.75 }),
      use('hiss', 0.22, { at: 0.3, rate: 0.7, attack: 0.3 }),
    ],
    // 息を吐く前の、硬くなる鳴き声。
    fierce: [
      use('hiss', 0.85, { rate: 0.82, attack: 0.15 }),
      use('lizard', 0.6, { rate: 1.15 }),
      use('quills', 0.3, { rate: 1.2 }),
    ],
    says: {
      roar: [
        use('hiss', 0.9, { rate: 0.6, attack: 0.05 }),
        use('chip', 0.35, { at: 0.5, rate: 0.8 }),
        use('chip', 0.3, { at: 0.8, rate: 0.6 }),
      ],
      grind: [
        use('chip', 0.6, { rate: 0.7 }),
        use('grind', 0.5, { at: 0.1, rate: 1.4 }),
        use('quills', 0.35, { at: 0.2, rate: 0.6 }),
      ],
      slither: [
        use('dragBody', 0.6, { rate: 0.8 }),
        use('quills', 0.35, { rate: 0.55 }),
        use('grind', 0.25, { rate: 0.8 }),
      ],
    },
    step: () => [
      use('dragBody', 0.45, { rate: 0.8, length: 0.6 }),
      use('claw', 0.4, { rate: 0.55 }),
      use('bodyDeep', 0.3),
    ],
  },
  bearer: {
    // 籠の遺体が、担ぐ者とは別に声を出す。
    calm: [use('bellow', 0.75, { rate: 0.82 }), use('horde', 0.24, { at: 0.3, low: 1300 })],
    fierce: [
      use('bellow', 0.8, { rate: 1.15, bend: 1.2 }),
      use('roar', 0.5, { rate: 0.55 }),
      use('leather', 0.3, { rate: 0.7 }),
    ],
    says: {
      mutter: [use('horde', 0.5, { rate: 0.9, low: 1500 }), use('creakLong', 0.3, { rate: 0.8 })],
    },
    step: (g) => [
      use('bodyfall', 0.75, { rate: 0.55, only: 1 }),
      use('bodyDeep', 0.35),
      use('creak', 0.35, { at: 0.12, rate: 0.6, length: 0.7 }),
      use('leather', 0.3, { at: 0.1, rate: 0.7 }),
      ...vary(g, { rate: 0.6, gain: 0.4 }),
    ],
  },
  bowel: {
    calm: [use('churn', 0.75, { rate: 0.7 }), use('deep', 0.4, { rate: 1.2 })],
    fierce: [
      use('tusk', 0.7, { rate: 0.62 }),
      use('gurgle', 0.6, { rate: 0.6 }),
      use('gore', 0.5, { rate: 0.6 }),
    ],
    says: {
      slither: [
        use('dragBody', 0.6, { rate: 0.6 }),
        use('churn', 0.7, { rate: 0.85 }),
        use('gore', 0.25, { at: 0.4, rate: 0.7 }),
      ],
    },
    step: () => [use('dragBody', 0.55, { rate: 0.6 }), use('churn', 0.45)],
  },
  leech: {
    calm: [
      use('mandibles', 0.6, { rate: 1.1 }),
      use('gore', 0.2, { rate: 2.2, length: 0.4, high: 900 }),
    ],
    fierce: [
      use('mandibles', 0.75, { rate: 1.35 }),
      use('squeak', 0.4, { rate: 1.6, length: 0.5 }),
    ],
    says: { slither: [use('gore', 0.4, { rate: 1.9, high: 700 }), use('mandibles', 0.35)] },
    step: () => [use('mandibles', 0.6, { rate: 1.5, length: 0.3 })],
  },
  flies: {
    calm: [use('flies', 1.6, { length: 1.8, attack: 0.2 })],
    fierce: [use('flies', 2.2, { length: 1.4, rate: 1.18, bend: 1.12, attack: 0.05 })],
    says: {
      wing: [
        use('flies', 2.4, { length: 1.1, rate: 1.3, bend: 0.85, attack: 0.02 }),
        use('hide', 0.3, { rate: 1.6 }),
      ],
    },
    step: () => [use('flies', 0.8, { length: 0.4, attack: 0.1 })],
  },
  wisp: {
    // 濡れた指でガラスの縁をなでるような、高く細い響き。
    calm: [
      use('glare', 0.34, { rate: 2.1, length: 1.7, attack: 0.5, high: 500 }),
      use('ember', 0.16, { rate: 1.5 }),
    ],
    // 火が息を吸い込んで膨らむ。
    fierce: [
      use('flare', 0.75, { rate: 1.25, bend: 1.5, attack: 0.2 }),
      use('glare', 0.6, { rate: 2.6, bend: 1.35, length: 0.8, attack: 0.25 }),
    ],
    says: {
      swing: [use('flare', 0.9, { rate: 0.8 }), use('sizzle', 0.6)],
      die: [
        use('sizzle', 0.5, { rate: 1.3 }),
        use('glare', 0.4, { rate: 2, bend: 0.4, length: 0.7 }),
      ],
      hurt: [use('sizzle', 0.4, { rate: 1.5 })],
    },
  },
  rat: {
    calm: [
      use('squeak', 0.5, { rate: 1.15, length: 0.35 }),
      use('quills', 0.25, { rate: 1.3, length: 0.4 }),
    ],
    fierce: [use('squeak', 0.7, { rate: 0.95 }), use('claw', 0.25, { rate: 1.6 })],
    says: {
      chew: [
        use('scratch', 0.5, { rate: 1.5 }),
        use('crack', 0.3, { at: 0.2, rate: 1.5 }),
        use('crack', 0.25, { at: 0.47, rate: 1.6 }),
      ],
    },
    step: () => [use('fingers', 0.35, { rate: 1.9 }), use('claw', 0.12, { rate: 1.7 })],
  },
  hand: {
    calm: [use('fingers', 0.6), use('bone', 0.2, { only: 2, at: 0.3, rate: 1.4 })],
    fierce: [
      use('fingers', 0.7, { rate: 1.4 }),
      use('bone', 0.5, { at: 0.1, rate: 1.3 }),
      use('leather', 0.3, { rate: 1.4, length: 0.3 }),
    ],
    step: () => [use('fingers', 0.5)],
  },
  // ボス
  oswald: {
    calm: [
      use('wheeze', 0.55, { rate: 1.15 }),
      use('bigCreak', 0.3, { at: 0.3, rate: 0.7, length: 1.2 }),
    ],
    fierce: [
      use('yell', 0.6, { rate: 0.72 }),
      use('roar', 0.5, { at: 0.05, rate: 1.1 }),
      use('bigCreak', 0.35, { at: 0.2, rate: 0.8 }),
    ],
    says: {
      creak: [use('bigCreak', 0.5, { rate: 0.75 }), use('leather', 0.3, { at: 0.3, rate: 0.6 })],
      // 棒を押すたびに胴が一段ずつ回り、腱が張る。
      winch: [0, 0.42, 0.84].flatMap((at) => [
        use('bigCreak', 0.6, { at, rate: 0.8 + at * 0.2, length: 0.4 }),
        use('bone', 0.4, { at: at + 0.3, rate: 0.6 }),
      ]),
      // 張った腱が鳴り、遅れて大勢が息を吹き返す。
      tendon: [
        use('bow', 0.8, { rate: 0.45 }),
        use('leather', 0.5, { at: 0.05, rate: 0.5 }),
        use('horde', 0.55, { at: 0.5, rate: 0.95 }),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 0.7 }),
      use('bigCreak', 0.24, { at: 0.08, rate: 1, length: 0.4 }),
      use('timber', 0.2, { at: 0.2, rate: 1.2, length: 0.3 }),
    ],
  },
  congregation: {
    calm: [
      use('voices', 2.2, { length: 3, attack: 0.5, rate: 0.95 }),
      use('horde', 0.5, { rate: 0.62, low: 620, attack: 0.3 }),
      use('gurgle', 0.45, { at: 0.4, rate: 0.6 }),
    ],
    fierce: [
      use('horde', 0.85, { rate: 0.85, low: 1500 }),
      use('womanMoan', 0.5, { at: 0.12, rate: 0.8, low: 1500 }),
      use('yell', 0.4, { at: 0.2, only: 0, rate: 0.7, low: 1100 }),
      use('plunge', 0.6, { rate: 0.6 }),
    ],
    says: {
      die: [
        use('sluice', 0.8, { rate: 0.8 }),
        use('horde', 0.7, { rate: 0.7, bend: 0.6 }),
        use('womanMoan', 0.5, { at: 0.5, bend: 0.7 }),
      ],
    },
    step: () => [
      use('plunge', 0.8, { rate: 0.55 }),
      use('bodyDeep', 0.5),
      use('churn', 0.5, { at: 0.15 }),
    ],
  },
  tailor: {
    // 縫った口から声は出ない。鼻の息と、針を引く衣擦れだけがする。
    calm: [
      use('breath', 0.4, { rate: 0.8, peak: [900, 8], attack: 0.1 }),
      use('cloth', 0.34, { at: 0.5, rate: 0.75, attack: 0.05 }),
      use('breath', 0.34, { at: 1.1, rate: 0.66, peak: [700, 8], back: true }),
    ],
    fierce: [
      use('throat', 0.7, { rate: 1.3, low: 900 }),
      use('leather', 0.4, { at: 0.1, rate: 1.4 }),
    ],
    says: {
      breath: [use('wheeze', 0.4, { rate: 1.3, length: 0.9, attack: 0.1 })],
      die: throes('wheeze', 1.15),
    },
    step: (g) => [use('leather', 0.35, { rate: 0.9 }), ...vary(g, { rate: 0.95, gain: 0.45 })],
  },
  sewn: {
    calm: [
      use('moan', 0.6, { rate: 0.74, attack: 0.08 }),
      use('moan', 0.45, { at: 0.25, rate: 1.02 }),
      use('wheeze', 0.3, { at: 0.5, rate: 0.8 }),
    ],
    fierce: [
      use('throat', 0.8, { rate: 0.72 }),
      use('moan', 0.6, { at: 0.1, rate: 1.15 }),
      use('bark', 0.4, { at: 0.2, rate: 0.7 }),
    ],
    says: {
      breath: [use('wheeze', 0.5, { rate: 0.7, length: 1.4, attack: 0.15 })],
      die: throes('moan', 0.7),
    },
    step: (g) => [
      use('dragBody', 0.35, { at: 0.1, rate: 0.75, length: 0.6 }),
      ...vary(g, { rate: 0.66, gain: 0.8 }),
    ],
  },
  louse: {
    calm: [
      use('leather', 0.35, { rate: 0.5 }),
      use('gurgle', 0.4, { at: 0.3, rate: 0.42, length: 1.6 }),
    ],
    fierce: [
      use('bigCreak', 0.5, { rate: 0.7, length: 1 }),
      use('leather', 0.6, { rate: 0.4 }),
      use('churn', 0.5, { at: 0.2, rate: 0.6 }),
    ],
    says: {
      growl: [use('churn', 0.8, { rate: 0.45 }), use('deep', 0.4, { rate: 0.8 })],
      sniff: [
        use('creak', 0.4, { rate: 1.7, length: 0.5 }),
        use('creak', 0.3, { at: 0.3, rate: 2 }),
      ],
      chew: [use('gurgle', 0.6, { rate: 0.6 }), use('gore', 0.3, { at: 0.2, rate: 0.6 })],
      shriek: [
        use('wheeze', 0.9, { rate: 1.9, length: 1.4 }),
        use('tusk', 0.4, { at: 0.05, rate: 1.3 }),
      ],
    },
    step: (g) => [
      use('knock', 0.4, { rate: 0.5 }),
      use('dragBody', 0.35, { at: 0.12, rate: 0.6, length: 0.6 }),
      ...vary(g, { rate: 0.6, gain: 0.6 }),
    ],
  },
  bailer: {
    calm: [
      use('wheeze', 0.55, { rate: 0.55, length: 1.8, attack: 0.3 }),
      use('gurgle', 0.45, { at: 0.4, rate: 0.55 }),
    ],
    fierce: [
      use('bellow', 0.5, { rate: 1.05, length: 1 }),
      use('leather', 0.6, { rate: 0.55 }),
      use('gurgle', 0.6, { at: 0.2, rate: 0.7 }),
    ],
    says: {
      pour: [
        use('leather', 0.4, { rate: 0.6 }),
        use('gurgle', 0.6, { at: 0.12, rate: 0.75 }),
        use('creak', 0.25, { at: 0.05, rate: 0.7, length: 0.5 }),
      ],
      burst: [use('gore', 0.7, { rate: 0.7 }), use('churn', 0.8, { rate: 1.3, length: 0.9 })],
    },
    step: (g) => [
      use('bodyfall', 0.45, { rate: 0.7, only: 1 }),
      use('gurgle', 0.25, { at: 0.12, rate: 0.9, length: 0.4 }),
      ...vary(g, { rate: 0.75, gain: 0.7 }),
    ],
  },
  golm: {
    calm: [use('deep', 0.8, { rate: 0.95 }), use('heave', 0.4, { rate: 0.5, at: 0.4 })],
    fierce: [
      use('roar', 0.95, { rate: 0.52 }),
      use('deep', 0.6, { rate: 1.3 }),
      use('rubble', 0.3, { at: 0.4 }),
    ],
    says: {
      breath: [
        use('wheeze', 0.62, { rate: 0.59, attack: 0.055, length: 0.95, high: 95 }),
        use('deep', 0.34, { rate: 0.85, length: 0.75, at: 0.06 }),
      ],
      drag: [
        use('drag', 0.74, { rate: 0.68, high: 160, length: 0.6 }),
        use('chain', 0.46, { rate: 0.72, at: 0.16, length: 0.52 }),
      ],
      // 音を探す時は、長く吸って止める。
      sniff: [
        use('heave', 0.9, { rate: 0.42, high: 120 }),
        use('chain', 0.2, { at: 0.8, rate: 0.7 }),
      ],
    },
    step: () => [
      use('rock', 0.85, { rate: 0.6 }),
      use('earth', 0.45, { length: 0.9 }),
      use('chainDrag', 0.23, { at: 0.15, rate: 0.7, length: 0.48 }),
    ],
  },
  knell: {
    calm: [use('groaning', 0.75, { rate: 0.85 }), use('bone', 0.4, { at: 0.5, rate: 0.4 })],
    fierce: [
      use('bigCreak', 0.8, { rate: 0.6 }),
      use('toll', 0.65, { at: 0.1, rate: 0.62 }),
      use('rubble', 0.4, { at: 0.2 }),
    ],
    says: {
      toll: [
        use('toll', 0.95, { rate: 0.5 }),
        use('toll', 0.4, { rate: 0.505, at: 0.02 }),
        use('bigCreak', 0.3, { at: 0.5, rate: 0.6 }),
        use('wedge', 0.25, { rate: 1.6 }),
      ],
    },
    // 踏み下ろす前に骨が鳴り、少し遅れて石畳が割れる。
    step: () => [
      use('bone', 0.6, { rate: 0.35 }),
      use('bigCreak', 0.3, { rate: 0.7, length: 0.9 }),
      use('collapse', 0.75, { at: 0.42, rate: 0.62, low: 1400, length: 1.8 }),
      use('earth', 0.8, { at: 0.42, length: 1.6 }),
      use('rock', 0.8, { at: 0.44, rate: 0.62 }),
      use('toll', 0.16, { at: 0.55, rate: 0.5, low: 900 }),
    ],
  },
  lamplighter: {
    calm: [
      use('wheeze', 0.5, { rate: 0.62, length: 1.8, attack: 0.3 }),
      use('gurgle', 0.3, { at: 0.5, rate: 0.7 }),
    ],
    fierce: [
      use('wheeze', 0.7, { rate: 0.8, length: 1.1 }),
      use('bigCreak', 0.3, { at: 0.1, rate: 1.4, length: 0.6 }),
    ],
    says: {
      call: [
        use('moan', 0.9, { rate: 0.82, length: 1.6 }),
        use('handbell', 0.4, { at: 0.1, rate: 0.7 }),
        use('handbell', 0.3, { at: 0.55, rate: 0.7 }),
      ],
      creak: [use('bigCreak', 0.35, { rate: 1.6, length: 0.7 })],
      heave: [
        use('bigCreak', 0.4, { rate: 1.2, length: 0.5 }),
        use('swing', 0.8, { at: 0.1, rate: 0.7 }),
      ],
    },
    step: (g) => [...vary(g, { rate: 0.8 }), use('knock', 0.3, { at: 0.12, rate: 0.7 })],
  },
  thatcher: {
    calm: [use('wheeze', 0.8, { rate: 0.42, length: 2.6, attack: 0.4 }), use('windOpen', 0.3)],
    fierce: [use('bigCreak', 0.7, { rate: 0.55 }), use('wheeze', 0.6, { at: 0.2, rate: 0.4 })],
    says: {
      drag: [
        use('drag', 0.62, { rate: 0.72 }),
        use('drag', 0.4, { rate: 1.25, at: 0.35 }),
        use('drag', 0.34, { rate: 0.95, at: 0.8, length: 0.6 }),
      ],
      hush: [use('gasp', 0.8, { rate: 0.4, length: 1.1 })],
      creak: [use('drag', 0.7, { rate: 0.5 }), use('bigCreak', 0.5, { at: 0.2, rate: 0.9 })],
      heave: [use('bigCreak', 0.8, { rate: 0.62 }), use('bone', 0.5, { at: 0.3, rate: 0.4 })],
    },
    // 屋根では、体の重さに遅れて瓦と梁が割れる。
    step: (g) => [
      ...vary(g, { rate: 0.55, gain: 1.1 }),
      use('bone', 0.45, { rate: 0.4 }),
      use('earth', 0.8, { at: 0.05, rate: 0.7, length: 1.4 }),
    ],
  },
  caller: {
    calm: [
      ...hushed(0.6, { back: true, rate: 0.95 }),
      ...hushed(0.45, { at: 0.3, rate: 0.8 }),
      use('mutant', 0.35, { at: 0.15, back: true, rate: 1.2 }),
    ],
    fierce: [
      use('scream', 0.65, { back: true, rate: 0.9 }),
      use('titter', 0.5, { at: 0.1, back: true, rate: 0.8 }),
      use('mutant', 0.6, { at: 0.35, rate: 1.1 }),
      use('leather', 0.3, { rate: 0.6 }),
    ],
    says: {
      laugh: [
        use('titter', 0.65, { back: true }),
        use('laugh', 0.45, { at: 0.25, back: true, rate: 1.2 }),
      ],
      sob: [use('sob', 0.6, { back: true }), use('manSob', 0.45, { at: 0.2, back: true })],
    },
    step: () => [
      use('leather', 0.5, { rate: 0.6 }),
      use('stepStraw', 0.5, { rate: 0.6 }),
      use('creak', 0.2, { rate: 0.6 }),
    ],
  },
  eye: {
    calm: [
      use('leather', 0.6, { rate: 0.42 }),
      use('grind', 0.6, { rate: 0.62, at: 0.1 }),
      use('churn', 0.2, { rate: 1.5, at: 0.7 }),
      use('glare', 0.4, { length: 2.2, attack: 0.8 }),
    ],
    fierce: [
      use('lens', 0.8),
      use('deep', 0.7, { back: true, rate: 0.9 }),
      use('glare', 0.7, { length: 1.8, attack: 0.3 }),
    ],
    says: {
      grind: [
        use('grind', 0.6, { rate: 0.6 }),
        use('churn', 0.7),
        use('leather', 0.35, { at: 0.2, rate: 0.5 }),
      ],
      // 光を受けて縮む。
      hurt: [
        use('lens', 0.8, { rate: 1.5, back: true }),
        use('gore', 0.7, { rate: 0.6 }),
        use('deep', 0.5, { rate: 1.6 }),
      ],
    },
    step: () => [use('grind', 0.6, { rate: 0.7 }), use('leather', 0.4, { rate: 0.5 })],
  },
  wolfram: {
    // 貫かれた肺で息をする。ほかの敵より間が長く、終わりに血が泡立つ。
    calm: [
      use('heave', 0.85, { rate: 0.6, peak: [620, 10], low: 2600 }),
      use('gurgle', 0.3, { at: 0.55, rate: 0.7, low: 1400 }),
    ],
    fierce: [
      use('purr', 0.7, { rate: 0.62, peak: [620, 8] }),
      use('mutant', 0.6, { rate: 0.62, peak: [620, 8] }),
      use('gurgle', 0.35, { at: 0.2, rate: 0.8 }),
    ],
    says: {
      // 石や土を削る鉄。軋みは毎回同じ高さにしない。
      drag: [
        use('grate', 0.42, { rate: 0.5, length: 0.9, attack: 0.08 }),
        use('grind', 0.5, { rate: 0.55, length: 0.9, attack: 0.05 }),
        use('chainDrag', 0.2, { at: 0.1, rate: 0.6, length: 0.7 }),
      ],
      swing: [use('grate', 0.4, { rate: 0.7, length: 0.35 }), use('heave', 0.8, { rate: 0.6 })],
      hurt: [
        use('plate', 0.9, { rate: 0.6 }),
        use('heave', 0.4, { rate: 0.8, peak: [620, 8], length: 0.5 }),
      ],
      die: [
        use('plate', 0.8, { rate: 0.5 }),
        use('bodyfall', 0.8, { at: 0.35, rate: 0.6 }),
        use('wedgeHigh', 0.5, { at: 0.7, rate: 0.7 }),
        use('heave', 0.7, { at: 0.9, rate: 0.45, peak: [620, 9] }),
        use('boil', 0.5, { at: 1.2 }),
      ],
    },
    step: (g) => [
      ...vary(g, { rate: 0.6, gain: 1.15 }),
      use('plate', 0.45, { rate: 0.55, at: 0.01 }),
      use('bodyDeep', 0.5),
      use('drag', 0.35, { at: 0.2, rate: 0.7, length: 0.6 }),
    ],
  },
  sexton: {
    // 神の声の写し。大勢の喉が一つの低い母音を歌う。
    calm: [
      use('choirLow', 0.75, { rate: 0.95 }),
      use('bone', 0.25, { at: 0.6, rate: 0.55 }),
      use('churn', 0.3, { at: 0.3 }),
    ],
    fierce: [
      use('choirBack', 0.6, { length: 1.8 }),
      use('choir', 0.75, { at: 0.5, rate: 0.8 }),
      use('roar', 0.55, { at: 0.5, rate: 0.5 }),
    ],
    says: {
      hurt: [
        use('choir', 0.7, { rate: 1.25, bend: 0.7, length: 0.9 }),
        use('bone', 0.6, { rate: 0.5 }),
      ],
      die: [
        use('choir', 0.8, { rate: 0.9, bend: 0.5 }),
        use('collapse', 0.6, { at: 0.8, rate: 0.6 }),
        use('choirLow', 0.6, { at: 0.4 }),
      ],
    },
    step: () => [
      use('bone', 0.6, { rate: 0.45 }),
      use('bodyDeep', 0.7),
      use('gore', 0.4, { at: 0.05, rate: 0.6 }),
    ],
  },
}

// 決めていない声を、その生き物のふだんの声か襲う声から作る。
const turns: Partial<Record<CueName, readonly ['calm' | 'fierce', Parameters<typeof vary>[1]]>> = {
  moan: ['calm', {}],
  breath: ['calm', { gain: 0.65, rate: 0.96 }],
  sniff: ['calm', { gain: 0.8, rate: 1.22, length: 0.7 }],
  mutter: ['calm', { gain: 0.6, rate: 1.05 }],
  whisper: ['calm', { gain: 0.5, rate: 1.1 }],
  sob: ['calm', { gain: 0.8, rate: 1.16, bend: 0.85 }],
  chitter: ['calm', { gain: 0.9, rate: 1.15, length: 0.8 }],
  buzz: ['calm', { gain: 0.9 }],
  gurgle: ['calm', { gain: 0.9, rate: 0.85 }],
  slither: ['calm', { gain: 0.9, rate: 0.8 }],
  growl: ['fierce', { gain: 0.9 }],
  roar: ['fierce', { gain: 1.15, rate: 0.9 }],
  shriek: ['fierce', { gain: 1.05, rate: 1.28 }],
  howl: ['fierce', { rate: 0.82, bend: 1.25 }],
  bark: ['fierce', { rate: 1.12, length: 0.5 }],
  call: ['fierce', { rate: 1.06, bend: 1.12 }],
  caw: ['fierce', { rate: 1.18, length: 0.6 }],
  laugh: ['fierce', { rate: 1.12 }],
  whinny: ['fierce', { rate: 1.15, bend: 0.85 }],
  hurt: ['fierce', { rate: 1.16, gain: 0.85, length: 0.45, bend: 0.85 }],
  gasp: ['fierce', { rate: 1.3, gain: 0.7, length: 0.4 }],
  die: ['fierce', { rate: 0.8, gain: 0.95, bend: 0.62 }],
}
export function said(who: Creature, name: CueName): readonly Layer[] | undefined {
  const own = who.says?.[name]
  if (own) return own
  const turn = turns[name]
  return turn && vary(who[turn[0]], turn[1])
}
