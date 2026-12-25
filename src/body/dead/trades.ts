import { chain, frame } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  slab,
  swell,
  within,
  type Ink,
} from '../core/sculpt.ts'
import {
  censer,
  dart,
  dragged,
  halfspear,
  ladle,
  net,
  pickHead,
  posy,
  purse,
  sickle,
  spade,
} from './relics.ts'
import { cloth, dull, hair, rag, rust, tint, trim, warm } from './rot.ts'

import {
  hip,
  coat,
  lank,
  long,
  tresses,
  gown,
  tunic,
  robeTop,
  straw,
  brim,
  mesh,
  leather,
  sway,
  furry,
  type Garb,
} from './garb.ts'

export const trades = {
  // 片方の肩だけに掛かった胴着の町人。
  townsman: {
    frames: ['thin', 'maimed'],
    hues: [
      { skin: 0x7d8078, cloth: 0x4a5a6a, trim: 0x4b4238, hair: 0x2b2220 },
      { skin: 0x8a8270, cloth: 0x5d6a3e, trim: 0x3d3a44, hair: 0x4a2d1c },
    ],
    hat: (skull) => [lank(skull)],
    top: (body, _cut, seed) => [
      coat(
        body,
        0.017,
        (_x, y, z) => Math.max(z - 0.36 + y * 1.1, -0.2 - z),
        rag(cloth, seed + 11, 0.24),
      ),
    ],
    hip: hip(cloth),
    sleeves: [1.05, 0],
    hose: [1.05, 0.62],
    shod: false,
    strips: (seed) => tunic(seed, cloth),
    gear: (p, bobs, dt) => [
      sway(purse(), chain(p.hips, frame(0.05, -0.12, 0)), 'purse', [0, 0, -0.14], bobs, dt),
    ],
  },
  // 長い髪と長い服の洗濯女。
  washer: {
    frames: ['slight'],
    ways: ['arched', 'lamed'],
    hues: [
      { skin: 0x868a90, cloth: 0x4c5070, trim: 0x5a3a3a, hair: 0x1d1a20 },
      { skin: 0x8a8378, cloth: 0x6d2f34, trim: 0x5a3a3a, hair: 0x57412a },
      { skin: 0x84877c, cloth: 0x4f5a48, trim: 0x4a4036, hair: 0x6a4a2c },
    ],
    hat: (skull) => [long(skull)],
    top: (body, _cut, seed) => [
      coat(body, 0.015, (_x, y, z) => z - 0.315 - Math.abs(y) * 0.25, rag(cloth, seed + 12, 0.17)),
    ],
    hip: hip(cloth),
    sleeves: [1.05, 0.7],
    hose: [0, 0],
    shod: false,
    strips: (seed) => [...gown(seed, 0.62, cloth), ...tresses],
  },
  // 頭巾と革の前掛けの料理人。腹の裂け目まで前掛けがめくれている。
  cook: {
    frames: ['stout'],
    hues: [
      { skin: 0x7c8078, cloth: 0x4a2c1c, trim: 0x5e6a58, hair: 0x2a2424 },
      { skin: 0x7b8272, cloth: 0x3f2a20, trim: 0x53606e, hair: 0x2a2424 },
      { skin: 0x80796e, cloth: 0x6e675a, trim: 0x54404a, hair: 0x2a2424 },
    ],
    hat: (skull) => [
      {
        field: within(swell(skull, 0.015), (x, _y, z) => 0.262 - z + x * 0.25),
        ink: (_x, _y, z) => trim(z < 0.285 ? 0.55 : 1),
      },
    ],
    top: (body, cut, seed) => {
      const torn = swell(cut, 0.02)
      return [
        coat(body, 0.014, (_x, _y, z) => z - 0.35, rag(trim, seed + 14, 0.14)),
        coat(
          body,
          0.026,
          (x, y, z) =>
            Math.max(-x + 0.05, Math.abs(y) - 0.13, z - 0.3 + Math.abs(y) * 0.5, -torn(x, y, z)),
          (x, y, z) => cloth(0.85 + mottle(x, y, z, 6, seed) * 0.4),
        ),
      ]
    },
    hip: hip(trim),
    sleeves: [0.6, 0.6],
    sleeve: trim,
    hose: [1.05, 1.05],
    shod: true,
    strips: (seed) => [
      {
        from: [0.14, 0, 0.04],
        to: [0.17, 0, -0.5],
        wide: 0.14,
        ink: (x, y, z) => cloth(0.8 + mottle(x, y, z, 6, seed) * 0.45),
        pull: 90,
        most: 0.9,
      },
    ],
    gear: (p) => [[ladle(), dragged(p, 1, [0.35, 0.1, -1])]],
    grip: [false, true],
  },
  // 埋葬の布に包まれ、麻紐で縛られた者。
  shrouded: {
    frames: ['bowed', 'thin'],
    ways: ['folded', 'toppling'],
    hues: [
      { skin: 0x7a7a78, cloth: 0x86847e, trim: 0x6d6552, hair: 0x2a2424 },
      { skin: 0x7a7a78, cloth: 0x7c7462, trim: 0x6d6552, hair: 0x2a2424 },
    ],
    hat: (skull, seed) => [
      {
        // 顔の前だけが裂けている。
        field: carved(
          join(
            0.03,
            swell(skull, 0.024),
            limb(-0.05, 0, 0.27, -0.13, 0, 0.21, 0.05, 0.02),
            limb(-0.02, 0, 0.1, -0.02, 0, 0, 0.085, 0.095),
          ),
          (x, y, z) => Math.max(0.045 - x, Math.abs(y) - 0.058, z - 0.262),
        ),
        ink: rag(cloth, seed + 5, 0.12),
      },
    ],
    top: (body, _cut, seed) => {
      const wrap = rag(cloth, seed + 13, 0.2)
      return [
        coat(
          body,
          0.02,
          (_x, _y, z) => z - 0.4,
          (x, y, z, d) =>
            Math.abs(z - 0.1 - y * 0.2) < 0.013 || Math.abs(z - 0.27 + y * 0.15) < 0.013
              ? tint(0x3b2a1c, 1.1)
              : wrap(x, y, z, d),
        ),
      ]
    },
    hip: hip(cloth),
    sleeves: [1.6, 1.05],
    hose: [0, 0],
    shod: false,
    strips: (seed) => [
      { from: [0.08, 0.02, 0.02], to: [0.12, 0.02, -0.5], wide: 0.12, ink: rag(cloth, seed, 0.15) },
      {
        from: [-0.09, -0.02, 0.02],
        to: [-0.16, -0.02, -0.75],
        wide: 0.13,
        ink: rag(cloth, seed + 3, 0.15),
      },
      {
        on: 'torso',
        from: [-0.12, 0.06, 0.34],
        to: [-0.2, 0.1, -0.2],
        wide: 0.05,
        ink: rag(cloth, seed + 5, 0.1),
        pull: 45,
      },
    ],
  },
  // 麦藁帽の農夫。鎌を離さない。
  farmer: {
    frames: ['thin', 'bowed', 'broad'],
    ways: ['lamed', 'stumbling'],
    hues: [
      { skin: 0x857a68, cloth: 0x6b5a38, trim: 0x3f4a3a, hair: 0x3a2a1c },
      { skin: 0x7e8076, cloth: 0x566a4a, trim: 0x57442f, hair: 0x2b2220 },
    ],
    hat: (skull, seed) => [
      {
        field: carved(brim(0.215, 0.12, 0.262), swell(skull, -0.01), ball(0.17, -0.2, 0.26, 0.12)),
        ink: straw,
      },
      {
        field: join(0.02, ball(-0.005, 0, 0.29, 0.1, 0.085, 0.085)),
        ink: (x, y, z) => (z < 0.3 ? tint(0x3a2f2a, 1) : straw(x, y, z, 0)),
      },
      { ...lank(skull), ink: () => hair(0.7 + (seed % 2) * 0.2) },
    ],
    top: (body, _cut, seed) => [
      coat(
        body,
        0.017,
        (x, y, z) => Math.max(z - 0.385 + Math.max(0, x) * 0.9, -0.2 - z),
        rag(cloth, seed + 4, 0.13),
      ),
      // 腰の縄。
      coat(body, 0.034, (_x, _y, z) => Math.abs(z + 0.03) - 0.016, tint(0x7a6440, 1)),
    ],
    hip: hip(cloth),
    sleeves: [1.4, 0.6],
    hose: [1.7, 1.05],
    shod: false,
    strips: (seed) => tunic(seed, cloth, 0.26),
    gear: (p) => [[sickle(), dragged(p, 1, [0.3, 0.05, -1], [0, 1, 0.2])]],
    grip: [false, true],
  },
  // 鍔のある兜と綿入れの兵士。胸に矢が残り、折れた槍を引きずる。
  soldier: {
    frames: ['mailed', 'thin', 'maimed'],
    ways: ['scurrying', 'hitching', 'lamed'],
    hues: [
      { skin: 0x7d8078, cloth: 0x6a3a34, trim: 0x4a4648, hair: 0x2b2220 },
      { skin: 0x82796c, cloth: 0x3e5262, trim: 0x46403a, hair: 0x2b2220 },
    ],
    hat: (skull, seed) => [
      { field: carved(brim(0.17, -0.1, 0.25), swell(skull, -0.01)), ink: rust(seed + 1) },
      {
        field: within(swell(skull, 0.022), (_x, _y, z) => 0.245 - z),
        ink: rust(seed + 1),
      },
      {
        field: within(swell(skull, 0.012), (x, _y, z) => Math.max(x - 0.02, z - 0.25, 0.08 - z)),
        ink: trim(0.8),
      },
    ],
    top: (body, cut, seed) => {
      const quilt: Ink = (x, y, z, d) => {
        const v = (Math.atan2(y, x) * 0.13) / 0.045
        if (Math.abs(v - Math.round(v)) < 0.14) return cloth(0.45)
        return rag(cloth, seed, 0.1)(x, y, z, d)
      }
      return [
        coat(body, 0.024, (_x, _y, z) => z - 0.385, quilt),
        {
          // 錆びた胸当て。裂け目の所で割れている。
          field: carved(
            within(swell(body, 0.038), (x, y, z) =>
              Math.max(-x - 0.01, z - 0.34 + Math.abs(y) * 0.5, 0.06 - z),
            ),
            swell(cut, 0.025),
          ),
          ink: rust(seed + 6),
        },
        { field: ball(-0.01, -0.19, 0.36, 0.085, 0.075, 0.062), ink: rust(seed + 7) },
      ]
    },
    hip: hip(cloth),
    sleeves: [1.9, 1.9],
    hose: [2, 2],
    shod: true,
    strips: (seed) => tunic(seed, cloth, 0.3),
    gear: (p) => [
      [halfspear(), dragged(p, 1, [-0.55, 0.12, -0.8])],
      [dart(), chain(p.torso, frame(0.1, 0.07, 0.2, 0.35, -0.35))],
      [dart(), chain(p.torso, frame(-0.1, -0.08, 0.27, Math.PI - 0.5, -0.5))],
    ],
    grip: [false, true],
  },
  // 頭巾を深く被った修道士。鎖の香炉を提げたまま歩く。
  monk: {
    frames: ['thin', 'bowed', 'stout'],
    ways: ['mimicking', 'folded', 'arched'],
    hues: [
      { skin: 0x7d8078, cloth: 0x4a3a2c, trim: 0x8a7a58, hair: 0x2b2220 },
      { skin: 0x7d8078, cloth: 0x35323a, trim: 0x8d8574, hair: 0x2b2220 },
    ],
    hat: (skull, seed) => [
      {
        field: carved(
          join(
            0.03,
            swell(skull, 0.034),
            limb(-0.06, 0, 0.29, -0.16, 0, 0.16, 0.055, 0.03),
            lathe([
              [-0.06, 0.13, 0.17],
              [0.12, 0.09, 0.1],
            ]),
          ),
          (x, y, z) =>
            Math.max(0.02 - x, Math.abs(y) - 0.056 - (z - 0.2) * 0.05, z - 0.275, 0.05 - z),
        ),
        ink: rag(cloth, seed + 5, 0.03),
      },
    ],
    top: robeTop(cloth, 0.07),
    hip: (base, seed) => [
      ...hip(cloth, 0.03)(base, seed),
      {
        field: within(swell(base, 0.026), (_x, y, z) => Math.abs(z - 0.06 - y * 0.1) - 0.017),
        ink: trim(1.1),
      },
    ],
    sleeves: [1.7, 1.7],
    hose: [0, 0],
    shod: false,
    strips: (seed) => [
      ...gown(seed, 0.68, cloth, 0.07),
      { from: [0.11, 0.06, 0.06], to: [0.14, 0.07, -0.42], wide: 0.02, ink: trim(1.1), pull: 45 },
    ],
    gear: (p, bobs, dt) => [
      sway(censer(), dragged(p, 0, [0, 0, -1], [1, 0, 0]), 'censer', [0.45, 0, 0], bobs, dt),
    ],
    grip: [true, false],
  },
  // 革の頭巾に灯りを付けた坑夫。嘴の欠けたつるはしを引きずる。
  miner: {
    frames: ['broad', 'bowed'],
    ways: ['toppling', 'folded', 'hitching'],
    hues: [
      { skin: 0x5e5c58, cloth: 0x4c4438, trim: 0x5a4632, hair: 0x2b2220 },
      { skin: 0x64605a, cloth: 0x3e4650, trim: 0x4a3626, hair: 0x2b2220 },
    ],
    hat: (skull) => [
      {
        field: join(
          0.02,
          within(swell(skull, 0.022), (x, _y, z) => 0.235 - z + x * 0.12),
          within(swell(skull, 0.02), (x, _y, z) => Math.max(x + 0.01, 0.04 - z)),
          limb(-0.04, 0, 0.3, -0.06, 0, 0.35, 0.05, 0.02),
        ),
        ink: (x, y, z) => leather(0.9 + mottle(x, y, z, 8, 4) * 0.7),
      },
      {
        field: slab(0.115, 0, 0.275, 0.026, 0.026, 0.03, 0.008),
        ink: (_x, _y, z) => (z > 0.285 ? tint(0x7a5c2a, 1.2, 4) : warm),
      },
    ],
    top: (body, _cut, seed) => [
      coat(
        body,
        0.016,
        (_x, y, z) => Math.max(z - 0.35 - y * 0.25, -0.2 - z),
        rag(cloth, seed + 8, 0.16),
      ),
      {
        // 背に回した革帯。
        field: within(swell(body, 0.028), (_x, y, z) => Math.abs(y * 0.8 - z + 0.18) - 0.03),
        ink: leather(1.2),
      },
    ],
    hip: hip(cloth),
    sleeves: [0.7, 1.05],
    hose: [2, 1.5],
    shod: true,
    strips: (seed) => [
      // 坑道で尻に敷く革。
      {
        from: [-0.12, 0, 0.05],
        to: [-0.17, 0, -0.42],
        wide: 0.13,
        ink: (x, y, z) => leather(0.9 + mottle(x, y, z, 7, seed) * 0.6),
        pull: 80,
        most: 0.8,
      },
      { from: [0.1, 0.02, 0.02], to: [0.11, 0.03, -0.22], wide: 0.1, ink: rag(cloth, seed, 0.1) },
    ],
    gear: (p) => [[pickHead(), dragged(p, 1, [-0.4, 0.1, -0.85], [1, 0, 0])]],
    grip: [false, true],
  },
  // 網を肩に掛けた漁師。裾をまくり、足は裸のまま。
  fisher: {
    frames: ['thin', 'slight', 'maimed'],
    ways: ['waddling', 'sidling', 'arched'],
    hues: [
      { skin: 0x7f8c8a, cloth: 0x3c5a5e, trim: 0x5d5a4a, hair: 0x2b2a24 },
      { skin: 0x84908a, cloth: 0x6a6452, trim: 0x3a4c58, hair: 0x4a4034 },
    ],
    hat: (skull) => [
      lank(skull),
      {
        field: within(swell(skull, 0.022), (x, _y, z) => 0.262 - z - x * 0.1),
        ink: (_x, _y, z) => tint(0x7a3228, z < 0.285 ? 0.7 : 1.1),
      },
    ],
    top: (body, _cut, seed) => [
      coat(
        body,
        0.015,
        (x, _y, z) => Math.max(z - 0.36 + Math.max(0, x) * 1.2, -0.2 - z),
        (x, y, z) =>
          Math.floor((z + 1) / 0.055) % 2 ? cloth(0.6) : rag(cloth, seed, 0.12)(x, y, z, 0),
      ),
    ],
    hip: hip(trim),
    sleeves: [1.05, 1.05],
    hose: [0.8, 1.05],
    shod: false,
    strips: (seed) => [
      ...tunic(seed, trim, 0.2),
      {
        on: 'torso',
        from: [0.13, 0.13, 0.37],
        to: [0.17, 0.02, -0.12],
        wide: 0.13,
        ink: mesh,
        most: 0.7,
      },
      {
        on: 'torso',
        from: [-0.13, 0.13, 0.37],
        to: [-0.2, 0.03, -0.44],
        wide: 0.17,
        ink: mesh,
        most: 0.9,
      },
    ],
    gear: (p) => [[net(), p.torso]],
  },
  // 汚れた婚礼の衣の花嫁。面紗が顔に張り付き、花束を握っている。
  bride: {
    frames: ['slight'],
    ways: ['mimicking', 'arched', 'backward'],
    hues: [{ skin: 0x8b9094, cloth: 0x9a958a, trim: 0x6e2430, hair: 0x2a1d1a }],
    hat: (skull, seed) => [
      long(skull),
      {
        field: within(swell(skull, 0.03), (x, _y, z) => Math.max(0.17 - z, x - 0.05)),
        ink: rag(cloth, seed + 9, 0.16),
      },
      {
        // 枯れた花の冠。
        field: join(
          0,
          ...Array.from({ length: 9 }, (_, i) =>
            ball(Math.cos(i * 0.7) * 0.108, Math.sin(i * 0.7) * 0.092, 0.288, 0.024),
          ),
        ),
        ink: (x, y) => (Math.floor(Math.atan2(y, x) * 1.43 + 20) % 2 ? trim(1.2) : dull(0x4a4a30)),
      },
    ],
    top: (body, _cut, seed) => [
      coat(body, 0.015, (_x, y, z) => z - 0.3 - Math.abs(y) * 0.3, rag(cloth, seed + 2, 0.1)),
      coat(body, 0.024, (_x, _y, z) => Math.abs(z - 0.02) - 0.014, trim(1)),
    ],
    hip: hip(cloth, 0.02),
    sleeves: [1.9, 1.3],
    hose: [0, 0],
    shod: false,
    strips: (seed) => [
      ...gown(seed, 0.72, cloth, 0.08),
      ...tresses,
      {
        on: 'head',
        from: [-0.12, 0, 0.24],
        to: [-0.2, 0, -0.42],
        wide: 0.12,
        ink: rag(cloth, seed + 9, 0.16),
        pull: 35,
      },
      {
        from: [-0.12, 0, 0.03],
        to: [-0.3, 0, -0.84],
        wide: 0.17,
        ink: rag(cloth, seed + 40, 0.1),
        pull: 40,
        most: 1.1,
      },
    ],
    gear: (p) => [[posy(), dragged(p, 0, [0.9, 0.1, 0.3])]],
    grip: [true, false],
  },
  // 毛皮の襟の長い外套を着た商人。
  merchant: {
    frames: ['broad', 'stout', 'thin'],
    ways: ['waddling', 'mimicking', 'hitching'],
    hues: [
      { skin: 0x827c70, cloth: 0x4e2c46, trim: 0x6a4a2c, hair: 0x5a5248 },
      { skin: 0x7d8078, cloth: 0x2f4a42, trim: 0x57412a, hair: 0x3a2a1c },
    ],
    hat: (skull) => [
      lank(skull),
      {
        // 潰れて片側へ傾いた、つばのない帽子。
        field: join(
          0.03,
          slab(-0.01, 0.01, 0.315, 0.1, 0.095, 0.045, 0.03),
          ball(-0.05, 0.075, 0.315, 0.06, 0.06, 0.05),
        ),
        ink: (_x, _y, z) => (z < 0.295 ? trim(0.9) : cloth(1.05)),
      },
    ],
    top: (body, _cut, seed) => {
      return [
        coat(
          body,
          0.022,
          (x, y, z) => Math.max(z - 0.39, Math.min(0.02 - Math.abs(y), 0.02 - x) + 0),
          rag(cloth, seed + 2, 0.05),
        ),
        {
          field: join(
            0.02,
            limb(0.05, -0.11, 0.38, -0.07, 0, 0.42, 0.045),
            limb(0.05, 0.11, 0.36, -0.07, 0, 0.42, 0.045),
            limb(0.09, -0.07, 0.34, 0.12, -0.035, 0.05, 0.034),
            limb(0.09, 0.07, 0.33, 0.12, 0.035, 0.05, 0.034),
          ),
          ink: furry,
        },
        {
          field: within(swell(body, 0.036), (x, y, z) =>
            Math.max(-x, Math.abs(Math.hypot(y, (z - 0.34) * 0.8) - 0.09) - 0.0105),
          ),
          ink: tint(0x7d6230, 1, 6),
        },
      ]
    },
    hip: hip(cloth, 0.03),
    sleeves: [1.6, 1.6],
    hose: [2, 2],
    shod: true,
    strips: (seed) => [
      ...gown(seed, 0.5, cloth, 0.06).slice(1),
      { from: [0.1, -0.09, 0.03], to: [0.13, -0.11, -0.5], wide: 0.035, ink: trim(0.95) },
    ],
    gear: (p, bobs, dt) => [
      sway(purse(), chain(p.hips, frame(0.07, 0.12, 0.02)), 'purse', [0, 0, -0.14], bobs, dt),
    ],
  },
  // 円匙を引きずる墓掘り。口元を布で覆っている。
  digger: {
    frames: ['bowed', 'broad', 'thin'],
    ways: ['hitching', 'backward', 'folded'],
    hues: [
      { skin: 0x7a7a70, cloth: 0x3a3a40, trim: 0x5c5648, hair: 0x5a5248 },
      { skin: 0x7a7a70, cloth: 0x4a3f30, trim: 0x44505a, hair: 0x2b2220 },
    ],
    hat: (skull, seed) => [
      { field: carved(brim(0.18, 0.35, 0.265), swell(skull, -0.01)), ink: rag(cloth, seed, 0.05) },
      {
        field: ball(-0.01, 0, 0.29, 0.095, 0.085, 0.1),
        ink: (_x, _y, z) => cloth(z < 0.31 ? 0.6 : 1),
      },
      {
        field: within(swell(skull, 0.02), (x, _y, z) => Math.max(z - 0.1, 0.02 - x)),
        ink: trim(0.9),
      },
    ],
    top: (body, _cut, seed) => [
      coat(body, 0.02, (_x, y, z) => z - 0.38 - y * 0.1, rag(cloth, seed + 3, 0.1)),
      { field: limb(-0.12, -0.14, 0.38, 0.1, 0.12, 0.05, 0.02), ink: trim(1) },
    ],
    hip: hip(cloth),
    sleeves: [1.6, 0.8],
    hose: [2, 2],
    shod: true,
    strips: (seed) => tunic(seed, cloth, 0.44),
    gear: (p) => [[spade(), dragged(p, 1, [-0.6, 0.15, -0.72], [0, 1, 0])]],
    grip: [false, true],
  },
} satisfies Record<string, Garb>
export type Trade = keyof typeof trades
