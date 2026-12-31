import type { Piece } from '../src/sound/pieces.ts'

// 楽器ごとの録音。notes は録音された高さ（MIDI の番号）と、sources.json の鍵。
type Voice = {
  // 残す高さの下限と上限（Hz）
  low: number
  high: number
  // 頭の息や打音を捨てる秒数
  skip?: number
  // 響きを通さない音の割合
  close?: number
  // 決まった高さのない音は、録音のずれを直さない。
  free?: true
  notes: Readonly<Record<number, readonly string[]>>
}
const take = (name: string, ...ends: string[]) => ends.map((end) => `${name}-${end}`)
const kit = {
  bass: {
    low: 35,
    high: 2600,
    notes: {
      27: take('bass-eb1', 'down', 'up'),
      33: take('bass-a1', 'down', 'up'),
      36: take('bass-c2', 'down', 'up'),
    },
  },
  cello: {
    low: 45,
    high: 5200,
    notes: {
      36: take('cello-c1-p', 'g', 'd'),
      39: take('cello-eb1-p', 'g', 'd'),
      42: take('cello-gb1-p', 'g', 'd'),
      45: take('cello-a1-p', 'g', 'd'),
      48: take('cello-c2-p', 'g', 'd'),
    },
  },
  // 節の山だけを、少し強い弓で弾く。
  celloFirm: { low: 90, high: 5200, notes: { 51: take('cello-eb2-mp', 'd', 'g') } },
  cellos: {
    low: 45,
    high: 3200,
    notes: {
      36: ['cellos-c1'],
      40: ['cellos-e1'],
      43: ['cellos-g1'],
      47: ['cellos-b1'],
      50: ['cellos-d2'],
      53: ['cellos-f2'],
      57: ['cellos-a2'],
      60: ['cellos-c3'],
    },
  },
  // 弓を細かく震わせた弦
  shiver: {
    low: 38,
    high: 3400,
    notes: {
      31: ['shiver-g0'],
      36: ['shiver-c1'],
      43: ['shiver-g1'],
      53: ['shiver-f2'],
      59: ['shiver-b2'],
      65: ['shiver-f3'],
    },
  },
  horn: {
    low: 60,
    high: 1100,
    close: 0.35,
    notes: { 46: ['horn-as1'], 53: ['horn-f2'], 57: ['horn-a2'] },
  },
  tuba: { low: 40, high: 900, close: 0.6, notes: { 34: ['tuba-as0'], 39: ['tuba-ds1'] } },
  organ: {
    low: 45,
    high: 2400,
    skip: 0.7,
    notes: { 38: ['organ-d1'], 44: ['organ-gs1'], 48: ['organ-c2'] },
  },
  flute: {
    low: 180,
    high: 2600,
    close: 0.35,
    notes: { 62: ['flute-d3'], 66: ['flute-fs3'], 70: ['flute-as3'], 72: ['flute-c4'] },
  },
  psaltery: {
    low: 300,
    high: 3600,
    close: 0.35,
    notes: { 70: ['psaltery-as3'], 72: ['psaltery-c4'], 74: ['psaltery-d4'] },
  },
  glass: {
    low: 200,
    high: 3200,
    close: 0.5,
    skip: 0.5,
    notes: { 63: ['glass-ds4'], 66: ['glass-fs4'], 74: ['glass-d5'] },
  },
  harp: {
    low: 90,
    high: 3000,
    close: 0.6,
    notes: { 60: ['harp-c3'], 64: ['harp-e3'] },
  },
  bell: { low: 90, high: 1500, close: 0.35, free: true, notes: { 0: ['bell-gs3'] } },
  // 打った瞬間を消し、鳴り終わらない余韻だけを残す。
  ring: { low: 170, high: 1300, close: 0.4, skip: 0.15, free: true, notes: { 0: ['bell-d3'] } },
  gong: { low: 40, high: 900, close: 0.5, free: true, notes: { 0: ['gong-p'] } },
  gongHard: { low: 40, high: 1800, close: 0.7, free: true, notes: { 0: ['gong-f'] } },
  // 弦の上で指を滑らせた、笛に近い倍音
  whistle: {
    low: 250,
    high: 3000,
    close: 0.3,
    free: true,
    notes: { 0: take('whistle', 'a2', 'd2') },
  },
  drum: { low: 32, high: 260, close: 0.5, free: true, notes: { 0: ['drum-roll'] } },
} satisfies Record<string, Voice>
export type Kit = keyof typeof kit
export const voices: Readonly<Record<Kit, Voice>> = kit

// 一度きりの音。to は鳴らす高さ。決まった高さのない楽器では、録音からの半音の差。
type Once = {
  by: Kit
  at: number
  to: number
  last: number
  gain: number
  pan?: number
  into?: number
  off?: number
  // 音の途中で膨らむ深さ
  swell?: number
  wet?: number
}
// 弓や息を継ぎながら、曲を通して保つ音。shape は時刻と大きさ。
type Drone = Omit<Once, 'at'> & {
  every: number
  from?: number
  shape?: readonly (readonly [number, number])[]
}
export type Score = {
  // 響きの長さ（秒）と、響きに残す高さの下限
  hall: number
  cut?: number
  loud?: number
  once?: readonly Once[]
  drones?: readonly Drone[]
}
const line = (
  shared: Omit<Once, 'at' | 'to' | 'last' | 'gain'>,
  rows: readonly (readonly [at: number, to: number, last: number, gain: number])[],
): Once[] => rows.map(([at, to, last, gain]) => ({ ...shared, at, to, last, gain }))

// 村の古い節。二度目は、最後の一音の手前で止む。
const song: readonly (readonly [number, number, number])[] = [
  [0, 67, 1.9],
  [1.9, 72, 2.4],
  [4.35, 74, 1.1],
  [5.4, 75, 2.6],
  [7.95, 74, 1.2],
  [9.2, 72, 1.2],
  [10.45, 70, 2.8],
  [14, 67, 1.2],
  [15.2, 70, 1.2],
  [16.4, 74, 2.6],
  [19.05, 72, 4.2],
]
const sung = (start: number, rows: typeof song) =>
  rows.map(
    ([at, to, last], i) => [start + at, to, last + 1.4, 0.9 + 0.2 * ((i * 7) % 5) * 0.25] as const,
  )

export const scores: Record<Piece, Score> = {
  // 開いた五度の上で、短い節が主音へ戻らずに終わる。
  title: {
    hall: 3.8,
    drones: [
      {
        by: 'bass',
        to: 33,
        every: 6,
        last: 7.1,
        gain: 0.52,
        pan: -0.18,
        into: 1.1,
        off: 1.5,
        swell: 0.45,
        wet: 0.3,
        shape: [
          [0, 0.8],
          [16, 1],
          [27, 0.75],
          [32, 0.5],
          [50, 0.5],
          [56, 0.95],
          [66, 0.65],
          [72, 0.8],
        ],
      },
      {
        by: 'bass',
        to: 33,
        every: 6,
        from: 3.1,
        last: 7.1,
        gain: 0.36,
        pan: 0.2,
        into: 1.1,
        off: 1.5,
        swell: 0.45,
        wet: 0.3,
        shape: [
          [0, 0.8],
          [16, 1],
          [27, 0.75],
          [32, 0.5],
          [50, 0.5],
          [56, 0.95],
          [66, 0.65],
          [72, 0.8],
        ],
      },
    ],
    once: [
      ...line({ by: 'cello', pan: 0.38, into: 1, off: 1.3, swell: 0.55, wet: 0.4 }, [
        [9, 40, 5.6, 0.3],
        [13.6, 40, 5.4, 0.34],
        [18, 41, 6, 0.36],
        [22.8, 40, 5.6, 0.26],
        [50, 40, 5.4, 0.3],
        [54.4, 41, 6.2, 0.36],
        [59.6, 40, 5.4, 0.24],
      ]),
      ...line({ by: 'cello', pan: -0.12, into: 0.5, off: 0.8, swell: 0.5, wet: 0.6 }, [
        [29, 45, 4.4, 0.7],
        [33, 48, 4.2, 0.8],
        [46.6, 48, 3.9, 0.67],
        [50, 46, 4.9, 0.7],
      ]),
      ...line({ by: 'celloFirm', pan: -0.12, into: 0.5, off: 0.8, swell: 0.5, wet: 0.6 }, [
        [36.8, 52, 4.4, 0.91],
        [41, 53, 3, 0.88],
        [43.6, 52, 3.4, 0.74],
      ]),
      ...line({ by: 'bell', pan: 0.55, into: 0.02, off: 3, wet: 0.7 }, [
        [3, -11, 16, 0.34],
        [39.5, -11, 14, 0.2],
        [64, -11, 16, 0.27],
      ]),
    ],
  },
  // 岸で待つ低い弦と、水の向こうの笛。
  ferry: {
    hall: 3.2,
    loud: -18.5,
    drones: [
      {
        by: 'cello',
        to: 38,
        every: 5,
        last: 6.4,
        gain: 0.5,
        pan: 0.25,
        into: 1.3,
        off: 1.5,
        swell: 0.6,
        wet: 0.4,
        shape: [
          [0, 0.5],
          [12, 1],
          [28, 0.5],
          [42, 1],
          [60, 0.5],
        ],
      },
      {
        by: 'glass',
        to: 69,
        every: 15,
        last: 10,
        gain: 0.1,
        pan: -0.5,
        into: 4,
        off: 4,
        swell: 0.5,
        wet: 0.8,
      },
    ],
    once: line({ by: 'flute', pan: -0.35, into: 0.25, off: 1.1, swell: 0.4, wet: 0.8 }, [
      [9, 69, 3.4, 0.36],
      [12.2, 67, 4.8, 0.3],
      [31, 69, 2.4, 0.32],
      [33.3, 72, 2.8, 0.38],
      [36, 67, 5.6, 0.3],
    ]),
  },
  // ふいごで鳴る小さなオルガン。風の弱まりだけを残す。
  village: {
    hall: 2.9,
    cut: 160,
    loud: -20,
    drones: (
      [
        [36, 0.3, -0.2, 5.2, 0],
        [43, 0.22, 0.25, 4.5882, 1.7],
        [48, 0.13, 0, 5.5714, 3],
      ] as const
    ).map(([to, gain, pan, every, from]) => ({
      by: 'organ',
      to,
      gain,
      pan,
      every,
      from,
      last: every + 1.6,
      into: 1.6,
      off: 1.6,
      swell: 0.12,
      wet: 0.35,
      shape: [
        [0, 0.5],
        [8, 1],
        [30, 0.8],
        [44, 1],
        [60, 0.8],
        [70, 0.45],
        [78, 0.5],
      ],
    })),
  },
  tune: {
    hall: 2.9,
    cut: 160,
    loud: -14.5,
    once: line({ by: 'psaltery', pan: -0.45, into: 0.09, off: 1.2, swell: 0, wet: 0.85 }, [
      ...sung(12, song),
      ...sung(44, song.slice(0, -1)),
    ]),
  },
  // 消えない角笛。半音上の弓と、遠い軍勢の太鼓。
  field: {
    hall: 4.2,
    loud: -18.5,
    drones: [
      {
        by: 'horn',
        to: 46,
        every: 8,
        last: 10.5,
        gain: 0.6,
        pan: -0.5,
        into: 2.2,
        off: 2.6,
        swell: 0.6,
        wet: 0.9,
        shape: [
          [0, 0.8],
          [14, 1],
          [32, 0.6],
          [46, 1],
          [64, 0.8],
        ],
      },
      {
        by: 'bass',
        to: 35,
        every: 5.3333,
        last: 6.4,
        gain: 0.22,
        pan: 0.1,
        into: 1.2,
        off: 1.4,
        swell: 0.4,
        wet: 0.3,
      },
    ],
    once: [
      ...line({ by: 'horn', pan: 0.5, into: 1.8, off: 3, swell: 0.6, wet: 1 }, [
        [6, 53, 9.5, 0.42],
        [21, 52, 10, 0.4],
        [38, 53, 9.5, 0.42],
        [52, 52, 9, 0.34],
      ]),
      ...line({ by: 'drum', pan: 0.3, into: 3.5, off: 4.5, wet: 0.6 }, [
        [16, 0, 12, 0.3],
        [47, 0, 12, 0.34],
      ]),
    ],
  },
  // 濡れた硝子の半音の重なりと、水の下の低い弦。
  marsh: {
    hall: 3.6,
    drones: [
      {
        by: 'cellos',
        to: 43,
        every: 6,
        last: 7.6,
        gain: 0.34,
        pan: -0.3,
        into: 2,
        off: 2.2,
        swell: 0.6,
        wet: 0.5,
        shape: [
          [0, 0.6],
          [20, 1],
          [40, 0.5],
          [56, 1],
          [66, 0.6],
        ],
      },
      {
        by: 'cellos',
        to: 46,
        every: 6.6,
        from: 3,
        last: 7.6,
        gain: 0.22,
        pan: 0.4,
        into: 2.2,
        off: 2.4,
        swell: 0.7,
        wet: 0.5,
        shape: [
          [0, 0.2],
          [24, 1],
          [36, 0.2],
          [58, 0.9],
          [66, 0.2],
        ],
      },
    ],
    once: line({ by: 'glass', into: 3.5, off: 4.5, swell: 0.5, wet: 0.8 }, [
      [2, 63, 18, 0.26],
      [12, 69, 13, 0.18],
      [22, 68, 13, 0.18],
      [34, 63, 18, 0.26],
      [43, 70, 11, 0.13],
      [52, 69, 13, 0.18],
    ]).map((n, i) => Object.assign(n, { pan: [0.7, -0.7, 0, -0.5, 0.6, 0.2][i]! })),
  },
  // 岩の重さ。三全音を含む低い弦と、奥で鳴る鉄。
  mine: {
    hall: 4.4,
    cut: 70,
    drones: [
      {
        by: 'bass',
        to: 28,
        every: 5.1667,
        last: 6.8,
        gain: 0.6,
        pan: -0.1,
        into: 1.3,
        off: 1.6,
        swell: 0.5,
        wet: 0.35,
      },
      {
        by: 'cello',
        to: 40,
        every: 5.1667,
        from: 2.4,
        last: 6,
        gain: 0.2,
        pan: 0.3,
        into: 1.4,
        off: 1.6,
        swell: 0.6,
        wet: 0.5,
        shape: [
          [0, 0.4],
          [18, 1],
          [34, 0.3],
          [50, 1],
          [62, 0.4],
        ],
      },
    ],
    once: [
      ...line({ by: 'cello', pan: -0.4, into: 1.6, off: 2, swell: 0.6, wet: 0.6 }, [
        [13, 46, 5.6, 0.26],
        [17.5, 46, 5.4, 0.22],
        [44, 46, 5.6, 0.28],
      ]),
      ...line({ by: 'gong', into: 2.5, off: 9, wet: 0.8 }, [
        [8, -7, 24, 0.36],
        [37, -5, 22, 0.32],
      ]),
    ],
  },
  // 鳴り終わらない鐘。
  city: {
    hall: 3.8,
    drones: [
      {
        by: 'cellos',
        to: 47,
        every: 7,
        last: 8,
        gain: 0.2,
        pan: 0.1,
        into: 2,
        off: 2.2,
        swell: 0.5,
        wet: 0.5,
        shape: [
          [0, 0.7],
          [20, 1],
          [40, 0.6],
          [56, 1],
          [70, 0.7],
        ],
      },
      {
        by: 'bass',
        to: 35,
        every: 5.8333,
        last: 7,
        gain: 0.3,
        pan: -0.1,
        into: 1.3,
        off: 1.5,
        swell: 0.5,
        wet: 0.3,
      },
    ],
    once: [
      ...line({ by: 'ring', pan: -0.5, into: 2.2, off: 8, wet: 0.8 }, [
        [0, -15, 26, 0.42],
        [17.5, -15, 26, 0.36],
        [35, -15, 26, 0.42],
        [52.5, -15, 26, 0.36],
      ]),
      ...line({ by: 'ring', pan: 0.5, into: 2.6, off: 7, wet: 0.8 }, [
        [9, -12, 22, 0.26],
        [44, -12, 22, 0.28],
      ]),
      ...line({ by: 'cellos', pan: 0.4, into: 2, off: 2.4, swell: 0.6, wet: 0.7 }, [
        [27, 54, 7, 0.16],
        [62, 54, 7, 0.16],
      ]),
    ],
  },
  // 息の長い笛どうしが、隣の高さで触れ合う。
  forest: {
    hall: 2.8,
    drones: [
      {
        by: 'cellos',
        to: 40,
        every: 6.4,
        last: 7.8,
        gain: 0.34,
        pan: 0.2,
        into: 1.8,
        off: 2.2,
        swell: 0.6,
        wet: 0.4,
      },
      {
        by: 'cellos',
        to: 42,
        every: 8,
        from: 4,
        last: 7.8,
        gain: 0.18,
        pan: -0.5,
        into: 2.2,
        off: 2.4,
        swell: 0.7,
        wet: 0.5,
        shape: [
          [0, 0.2],
          [16, 1],
          [32, 0.2],
          [48, 1],
          [64, 0.2],
        ],
      },
      {
        by: 'shiver',
        to: 64,
        every: 8,
        last: 11,
        gain: 0.07,
        pan: 0.6,
        into: 3.5,
        off: 3.5,
        swell: 0.7,
        wet: 0.7,
        shape: [
          [0, 0.1],
          [22, 1],
          [34, 0.1],
          [54, 1],
          [64, 0.1],
        ],
      },
    ],
    once: line({ by: 'flute', into: 0.7, off: 1.4, swell: 0.6, wet: 0.8 }, [
      [5, 64, 5.4, 0.24],
      [8.4, 66, 5.6, 0.2],
      [25, 61, 5.4, 0.22],
      [38, 66, 5.6, 0.22],
      [41.5, 64, 5.4, 0.22],
      [45, 61, 6, 0.18],
    ]).map((n, i) => Object.assign(n, { pan: [-0.7, 0.7, 0.1, 0.6, -0.6, 0][i]! })),
  },
  // 骨の隙間を抜ける高い風の倍音。
  fortress: {
    hall: 3.6,
    drones: [
      {
        by: 'bass',
        to: 33,
        every: 5.3333,
        last: 6.8,
        gain: 0.5,
        pan: 0,
        into: 1.2,
        off: 1.5,
        swell: 0.5,
        wet: 0.3,
      },
      {
        by: 'cello',
        to: 39,
        every: 5.3333,
        from: 2.6,
        last: 5.4,
        gain: 0.26,
        pan: 0.35,
        into: 1.4,
        off: 1.6,
        swell: 0.6,
        wet: 0.5,
        shape: [
          [0, 0.1],
          [14, 1],
          [30, 0.2],
          [48, 1],
          [64, 0.1],
        ],
      },
    ],
    once: [
      ...line({ by: 'whistle', pan: -0.6, into: 2, off: 4, wet: 1 }, [
        [7, 0, 11, 0.13],
        [40, 0, 12, 0.13],
      ]),
      ...line({ by: 'glass', pan: 0.7, into: 3, off: 3.5, swell: 0.5, wet: 0.9 }, [
        [18, 75, 9.5, 0.12],
        [22, 76, 9, 0.1],
        [50, 76, 9, 0.12],
        [54, 75, 9.5, 0.1],
      ]),
    ],
  },
  // 唯一の協和音。根の音を抜いて、足元がない感じを残す。
  flower: {
    hall: 3.4,
    cut: 160,
    drones: [
      {
        by: 'cellos',
        to: 57,
        every: 6,
        last: 7.8,
        gain: 0.16,
        pan: -0.4,
        into: 2.2,
        off: 2.4,
        swell: 0.6,
        wet: 0.7,
      },
      {
        by: 'cellos',
        to: 60,
        every: 7.5,
        from: 3,
        last: 8,
        gain: 0.13,
        pan: 0.4,
        into: 2.2,
        off: 2.4,
        swell: 0.7,
        wet: 0.7,
      },
    ],
    once: line({ by: 'harp', pan: 0.15, into: 0.03, off: 2, swell: 0, wet: 0.7 }, [
      [5, 57, 7, 0.29],
      [6.3, 64, 6, 0.25],
      [7.8, 67, 5, 0.24],
      [21, 60, 6.5, 0.27],
      [22.5, 67, 5, 0.24],
      [36, 57, 7, 0.28],
      [37.2, 60, 6.5, 0.24],
      [38.6, 64, 6, 0.27],
      [51, 67, 5, 0.22],
    ]),
  },
  heart: {
    hall: 4,
    cut: 60,
    drones: [
      {
        by: 'bass',
        to: 26,
        every: 5,
        last: 6.8,
        gain: 0.6,
        pan: 0,
        into: 1.3,
        off: 1.6,
        swell: 0.5,
        wet: 0.3,
      },
      {
        by: 'cellos',
        to: 38,
        every: 6,
        last: 7.4,
        gain: 0.4,
        pan: -0.5,
        into: 2,
        off: 2.2,
        swell: 0.7,
        wet: 0.5,
      },
      {
        by: 'cellos',
        to: 39,
        every: 6.6667,
        from: 3,
        last: 7.2,
        gain: 0.3,
        pan: 0.5,
        into: 2,
        off: 2.2,
        swell: 0.75,
        wet: 0.5,
        shape: [
          [0, 0.5],
          [15, 1],
          [30, 0.4],
          [45, 1],
          [60, 0.5],
        ],
      },
    ],
    once: line({ by: 'cellos', pan: 0.1, into: 2.2, off: 2.4, swell: 0.7, wet: 0.7 }, [
      [12, 45, 7.2, 0.3],
      [18, 45, 7.2, 0.26],
      [42, 45, 7.2, 0.32],
    ]),
  },
  // 歩く間は、途切れがちな一本の弓だけ。
  road: {
    hall: 3.2,
    loud: -21,
    once: [
      ...line({ by: 'cello', pan: -0.2, into: 1.2, off: 1.8, swell: 0.6, wet: 0.5 }, [
        [2, 36, 6.2, 0.5],
        [7, 36, 6.2, 0.44],
        [21, 43, 5, 0.32],
        [25, 36, 6.2, 0.46],
        [40, 36, 6.2, 0.5],
        [45, 34, 6.4, 0.42],
        [50.5, 36, 6.2, 0.36],
      ]),
      ...line({ by: 'glass', pan: 0.5, into: 4, off: 4.5, swell: 0.5, wet: 0.9 }, [
        [12, 67, 13, 0.12],
        [33, 67, 13, 0.1],
      ]),
    ],
  },
  // 追われている間。半音と三全音を、弓の震えで重ねる。
  chase: {
    hall: 1.8,
    loud: -19.5,
    drones: [
      {
        by: 'shiver',
        to: 29,
        every: 4,
        last: 5.2,
        gain: 0.6,
        pan: 0,
        into: 0.5,
        off: 1,
        swell: 0.4,
        wet: 0.2,
      },
      {
        by: 'shiver',
        to: 41,
        every: 4.8,
        last: 6,
        gain: 0.42,
        pan: -0.35,
        into: 0.5,
        off: 1,
        swell: 0.5,
        wet: 0.3,
      },
      {
        by: 'shiver',
        to: 42,
        every: 4.8,
        from: 2.4,
        last: 6,
        gain: 0.36,
        pan: 0.4,
        into: 0.5,
        off: 1,
        swell: 0.6,
        wet: 0.3,
      },
      {
        by: 'shiver',
        to: 59,
        every: 6,
        from: 1,
        last: 7.4,
        gain: 0.2,
        pan: 0.6,
        into: 1.6,
        off: 1.4,
        swell: 0.7,
        wet: 0.4,
      },
      {
        by: 'shiver',
        to: 54,
        every: 8,
        from: 4,
        last: 5.4,
        gain: 0.18,
        pan: -0.6,
        into: 1.6,
        off: 1.4,
        swell: 0.7,
        wet: 0.4,
      },
    ],
  },
  // 楔を打つ間。鉄と金管が、低い所から積み上がる。
  stake: {
    hall: 3,
    cut: 60,
    drones: [
      {
        by: 'tuba',
        to: 36,
        every: 4.8,
        last: 6,
        gain: 0.55,
        pan: 0,
        into: 0.6,
        off: 1.2,
        swell: 0.4,
        wet: 0.4,
      },
      {
        by: 'shiver',
        to: 36,
        every: 6,
        last: 7.4,
        gain: 0.4,
        pan: -0.3,
        into: 0.8,
        off: 1.2,
        swell: 0.4,
        wet: 0.3,
      },
      {
        by: 'horn',
        to: 48,
        every: 8,
        from: 1.5,
        last: 9.6,
        gain: 0.42,
        pan: 0.2,
        into: 1.8,
        off: 1.8,
        swell: 0.5,
        wet: 0.7,
      },
      {
        by: 'horn',
        to: 49,
        every: 8,
        from: 4,
        last: 8,
        gain: 0.32,
        pan: -0.5,
        into: 2.2,
        off: 2,
        swell: 0.7,
        wet: 0.7,
      },
      {
        by: 'horn',
        to: 55,
        every: 12,
        from: 6,
        last: 9,
        gain: 0.3,
        pan: 0.5,
        into: 2.2,
        off: 2,
        swell: 0.7,
        wet: 0.7,
      },
    ],
    once: line({ by: 'gongHard', pan: 0, into: 0.02, off: 8, wet: 0.5 }, [
      [0, -5, 20, 0.5],
      [12, -5, 20, 0.36],
    ]),
  },
  // 心臓を止める結末。低い音がすべて抜け、細い五度だけが残る。
  endStop: {
    hall: 4.2,
    cut: 200,
    loud: -19,
    drones: [
      {
        by: 'glass',
        to: 69,
        every: 10,
        last: 13,
        gain: 0.3,
        pan: -0.3,
        into: 3.5,
        off: 4,
        swell: 0.4,
        wet: 0.7,
      },
      {
        by: 'glass',
        to: 76,
        every: 6.25,
        from: 3,
        last: 9.5,
        gain: 0.16,
        pan: 0.3,
        into: 2.6,
        off: 3,
        swell: 0.6,
        wet: 0.7,
      },
    ],
    once: line({ by: 'psaltery', pan: 0.1, into: 0.2, off: 1.4, swell: 0.3, wet: 0.9 }, [
      [9, 69, 5, 0.2],
      [25, 69, 5, 0.16],
      [27.5, 76, 4.4, 0.13],
    ]),
  },
  // 楔をすべて抜く結末。大勢の弓と角笛が、一つの巨大な不協和音になる。
  endWake: {
    hall: 3.8,
    cut: 60,
    loud: -14.5,
    drones: [
      {
        by: 'tuba',
        to: 38,
        every: 4.8,
        last: 6,
        gain: 0.5,
        pan: 0,
        into: 0.8,
        off: 1.2,
        swell: 0.4,
        wet: 0.4,
      },
      {
        by: 'bass',
        to: 26,
        every: 4.8,
        from: 2.4,
        last: 6.6,
        gain: 0.5,
        pan: 0,
        into: 1,
        off: 1.4,
        swell: 0.4,
        wet: 0.3,
      },
      {
        by: 'horn',
        to: 50,
        every: 8,
        last: 10,
        gain: 0.5,
        pan: -0.5,
        into: 1.8,
        off: 2.2,
        swell: 0.6,
        wet: 0.8,
      },
      {
        by: 'horn',
        to: 51,
        every: 8,
        from: 3,
        last: 10,
        gain: 0.42,
        pan: 0.5,
        into: 2,
        off: 2.2,
        swell: 0.7,
        wet: 0.8,
      },
      {
        by: 'horn',
        to: 57,
        every: 9.6,
        from: 5,
        last: 11,
        gain: 0.32,
        pan: 0,
        into: 2.2,
        off: 2.4,
        swell: 0.7,
        wet: 0.8,
      },
      {
        by: 'cellos',
        to: 56,
        every: 6,
        from: 1,
        last: 7.6,
        gain: 0.3,
        pan: -0.7,
        into: 1.8,
        off: 2,
        swell: 0.6,
        wet: 0.6,
      },
      {
        by: 'shiver',
        to: 62,
        every: 8,
        from: 2,
        last: 10,
        gain: 0.2,
        pan: 0.7,
        into: 2.4,
        off: 2.4,
        swell: 0.6,
        wet: 0.6,
      },
    ],
    once: line({ by: 'gongHard', pan: 0.2, into: 0.05, off: 9, wet: 0.6 }, [
      [0.5, -8, 24, 0.5],
      [25, -8, 22, 0.42],
    ]),
  },
  // 番人になる結末。眠りに近い、遅く揺れる長三度。
  endGuard: {
    hall: 3.8,
    loud: -18.5,
    drones: [
      {
        by: 'bass',
        to: 31,
        every: 6,
        last: 7.2,
        gain: 0.4,
        pan: 0,
        into: 1.8,
        off: 2,
        swell: 0.6,
        wet: 0.3,
      },
      {
        by: 'cellos',
        to: 43,
        every: 6,
        last: 7.6,
        gain: 0.32,
        pan: -0.4,
        into: 2.2,
        off: 2.4,
        swell: 0.6,
        wet: 0.5,
      },
      {
        by: 'cellos',
        to: 47,
        every: 7.5,
        from: 2,
        last: 8,
        gain: 0.24,
        pan: 0.4,
        into: 2.4,
        off: 2.6,
        swell: 0.75,
        wet: 0.6,
      },
      {
        by: 'cellos',
        to: 50,
        every: 6.6667,
        from: 4,
        last: 8,
        gain: 0.18,
        pan: 0,
        into: 2.4,
        off: 2.6,
        swell: 0.75,
        wet: 0.6,
      },
    ],
  },
}

type Placed = Required<Omit<Once, 'by'>> & { by: { name: Kit; key: readonly [string, number] } }
// 譜面を、使う録音の決まった一音ずつに広げる。
export function notes(score: Score, seconds: number): Placed[] {
  const used = new Map<string, number>()
  const place = ({ by, ...n }: Once): Placed => {
    const { notes: recorded, free } = voices[by]
    const near = Object.keys(recorded)
      .map(Number)
      .toSorted((a, b) => Math.abs(a - n.to) - Math.abs(b - n.to))[0]!
    const from = free ? 0 : near
    const takes = recorded[from]!
    const turn = used.get(by + from) ?? 0
    used.set(by + from, turn + 1)
    return {
      pan: 0,
      into: 0.5,
      off: 1,
      swell: 0,
      wet: 0.4,
      ...n,
      by: { name: by, key: [takes[turn % takes.length]!, from] },
    }
  }
  const held = (score.drones ?? []).flatMap(({ every, from = 0, shape, ...n }) =>
    Array.from({ length: Math.round(seconds / every) }, (_, i) => {
      const at = (from + i * (seconds / Math.round(seconds / every))) % seconds
      return { ...n, at, gain: n.gain * (shape ? along(shape, at) : 1) }
    }),
  )
  return [...held, ...(score.once ?? [])].map(place)
}
function along(shape: readonly (readonly [number, number])[], t: number) {
  const i = Math.max(
    1,
    shape.findIndex(([at]) => at >= t),
  )
  const [a, x] = shape[i - 1]!
  const [b, y] = shape[i]!
  return x + ((y - x) * (t - a)) / (b - a)
}
