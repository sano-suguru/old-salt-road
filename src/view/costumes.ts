import type { Player, Stack } from '../game/model'
import type { carry } from './arms'
import { cream, dark, iron, oak, wood } from './paint'

type Rod = Parameters<typeof carry>[1]
type Box = (
  u: number,
  v: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: number,
  turn?: number,
) => void

// 上着を替えても残るのは麻服の色と首回り。再出発の粗衣は四職共通。
const clothes = {
  従士: { linen: 0x61949a, trim: 0xc74826, hair: 0x764026 },
  弓兵: { linen: 0x417152, trim: 0x9daa57, hair: 0x355b3d },
  工兵: { linen: 0xd78b3c, trim: 0x784124, hair: 0xbd854c },
  修道騎士: { linen: 0xafa18a, trim: 0x883744, hair: 0xe0d4ab },
}
const glint = 0xd4e5e0,
  metal = 0x8598a2
export function outfit(a: Player) {
  const body = a.items.find((s) => s.slot === 'body')?.item
  // 死亡時に荷を落としたら元の職の布地を残し、再出発で粗衣にする。
  const rough = body !== 'linen' && a.hp > 0
  const shirt = rough ? { linen: 0x998467, trim: 0x735e49, hair: 0x4c362d } : clothes[a.job]
  const armor = a.items.find((s) => s.slot === 'armor' && s.wear !== 0)?.item
  const helmet = a.items.some((s) => s.slot === 'head' && s.wear !== 0)
  const boots = a.items.some((s) => s.slot === 'feet')
  const cloth =
    armor === 'mail'
      ? metal
      : armor === 'leather'
        ? 0x995834
        : armor === 'coat'
          ? a.job === '修道騎士'
            ? 0xe3d4ac
            : a.job === '従士'
              ? 0x286282
              : shirt.linen
          : shirt.linen
  return { ...shirt, rough, armor, helmet, boots, cloth }
}

export function dress(
  a: Player,
  gear: ReturnType<typeof outfit>,
  lean: number,
  box: Box,
  rod: Rod,
) {
  const { armor, trim, helmet, hair, rough } = gear
  // 目の下に鼻、その脇に頬。飾りの位置は視点ではなく顔の向きで決まる。
  box(lean + 0.202, 0, 1.396, 0.073, 0.296, 0.104, 0xf4b780)
  box(lean + 0.239, 0, 1.431, 0.081, 0.088, 0.087, 0xffc488)
  if (helmet) {
    box(lean, 0, 1.558, 0.484, 0.51, 0.056, iron)
    box(lean, 0, 1.605, 0.456, 0.479, 0.046, metal)
    box(lean + 0.01, 0, 1.653, 0.359, 0.4, 0.059, metal)
    box(lean + 0.015, 0, 1.707, 0.113, 0.33, 0.073, glint)
    box(lean + 0.26, 0, 1.446, 0.056, 0.064, 0.174, glint)
    for (const d of [-1, 1]) box(lean - 0.023, d * 0.182, 1.394, 0.21, 0.063, 0.175, 0x526572)
  } else if (!rough && (a.job === '弓兵' || a.job === '修道騎士')) {
    // 風を切る毛織の頭巾。施療室の頭巾は後ろで折り返す。
    const archer = a.job === '弓兵'
    box(lean - 0.122, 0, 1.36, 0.24, 0.421, 0.327, hair)
    box(lean + 0.005, 0, 1.581, 0.444, 0.438, 0.114, hair)
    box(lean - 0.026, 0, 1.685, 0.314, 0.315, 0.08, hair)
    box(lean - 0.234, 0, archer ? 1.517 : 1.41, 0.19, 0.21, 0.123, hair)
    for (const d of [-1, 1]) box(lean + 0.021, d * 0.184, 1.422, 0.181, 0.051, 0.187, hair)
    box(lean + 0.217, 0, 1.574, 0.052, 0.4, 0.055, archer ? 0xabb36c : cream)
  } else if (!rough && a.job === '工兵') {
    box(lean - 0.04, 0, 1.619, 0.425, 0.407, 0.105, hair)
    box(lean + 0.012, 0, 1.588, 0.445, 0.452, 0.061, 0x854222)
    box(lean - 0.13, 0, 1.714, 0.157, 0.24, 0.047, 0xda9251)
  } else {
    box(lean - 0.116, 0, 1.416, 0.101, 0.332, 0.192, hair)
    box(lean + 0.104, -0.083, 1.569, 0.221, 0.144, 0.077, hair)
    box(lean - 0.023, 0.063, 1.72, 0.239, 0.124, 0.057, 0xa66a36)
  }
  const shoulder = armor === 'mail' ? 0x455666 : trim
  box(lean * 0.75, 0, 1.258, 0.378, 0.63, 0.083, shoulder)
  box(lean * 0.75 - 0.127, 0, 1.321, 0.22, 0.438, 0.086, trim)
  if (armor === 'mail') {
    for (let i = 0; i < 4; i++)
      box(0.008, 0, 0.735 + i * 0.145, 0.366, 0.534, 0.04, i % 2 ? 0x455666 : 0x637480)
    for (const s of [-1, 1]) {
      box(lean, s * 0.308, 1.158, 0.297, 0.19, 0.129, metal)
      box(lean, s * 0.3, 1.269, 0.236, 0.16, 0.046, glint)
    }
  } else if (armor === 'leather') {
    box(0.187, 0, 1.04, 0.061, 0.382, 0.164, 0xb67340)
    box(0.207, 0, 1.045, 0.062, 0.062, 0.212, dark)
    for (const s of [-1, 1]) box(lean, s * 0.293, 1.148, 0.294, 0.159, 0.15, wood)
  } else if (armor === 'coat') {
    // 絎い目と、裾を割った厚い上着。
    for (const s of [-1, 1]) {
      box(0.006, 0.147 * s, 0.556, 0.367, 0.259, 0.195, gear.cloth)
      rod(0.195, 0.119 * s, 0.762, 0, 0.042 * s, 0.462, 0.042, gear.linen)
    }
    box(0.012, 0, 0.625, 0.367, 0.555, 0.054, trim)
  } else if (!rough && a.job === '工兵') {
    box(0.156, 0, 0.592, 0.125, 0.441, 0.317, wood)
    box(0.161, 0, 0.856, 0.116, 0.318, 0.35, 0x935331)
    for (const d of [-1, 1]) box(0.204, d * 0.113, 1.155, 0.051, 0.05, 0.052, cream)
  }
  // 肩袋は腰寄り。背の長物と重ならないよう片側へ寄せる。
  const bag = a.items.find((s) => s.slot === 'bag')
  if (bag) {
    const big = bag.item === 'pack'
    const v = big ? 0 : -0.176
    box(
      -0.244,
      v,
      big ? 0.818 : 0.761,
      big ? 0.25 : 0.195,
      big ? 0.466 : 0.29,
      big ? 0.483 : 0.335,
      wood,
    )
    box(big ? -0.361 : -0.337, v, big ? 1.154 : 0.954, 0.059, big ? 0.486 : 0.309, 0.127, oak)
    box(big ? -0.39 : -0.365, v, big ? 1.11 : 0.91, 0.041, 0.076, 0.127, dark)
    rod(0.213, -0.208, 0.878, 0.009, 0.403, 0.448, 0.093, dark)
    rod(0.217, 0.166, 1.293, -0.325, 0.046, 0.057, 0.101, oak)
    box(0.227, 0.068, 1.144, 0.054, 0.081, 0.069, cream)
  }
  box(0.195, 0, 0.936, 0.051, 0.118, 0.076, 0xd9a94a)
  if (!rough && a.job === '修道騎士') {
    box(-0.192, 0.167, 0.749, 0.079, 0.12, 0.536, trim)
    box(-0.193, 0.166, 0.805, 0.081, 0.124, 0.047, cream)
  }
  const back = a.items.find((s) => s.slot === 'back')
  if (back) stow(back, bag?.item === 'pack' ? -0.426 : -0.326, box, rod)
  const arrows = a.items.reduce((n, s) => n + (s.item === 'arrow' ? s.count : 0), 0)
  if (
    arrows &&
    a.items.some(
      (s) => (s.item === 'bow' || s.item === 'longbow') && (s.slot === 'hand' || s.slot === 'back'),
    )
  ) {
    const nocked =
      a.guard &&
      a.items.some((s) => s.slot === 'hand' && (s.item === 'bow' || s.item === 'longbow'))
    const u = bag?.item === 'pack' ? -0.38 : -0.276
    rod(u, 0.013, 0.776, 0, 0.303, 0.574, 0.193, dark)
    rod(u, 0.035, 0.84, 0, 0.24, 0.462, 0.15, oak)
    for (let i = 0; i < Math.min(3, arrows - (nocked ? 1 : 0)); i++) {
      rod(u, 0.24, 1.24, 0, 0.076 + i * 0.094, 0.369 - 0.04 * i, 0.055, wood)
      rod(
        u,
        0.307 + 0.071 * i,
        1.549 - 0.036 * i,
        0,
        0.055 + i * 0.021,
        0.17,
        0.083,
        i === 1 ? oak : cream,
      )
    }
  }
}

function stow(item: Stack, u: number, box: Box, rod: Rod) {
  const key = item.item
  if (key === 'shield' || key === 'buckler') {
    shield(item, false, true, u, box, rod)
  } else if (key === 'mallet' || key === 'crudeMallet' || key === 'hammer') {
    rod(u, -0.1, 0.831, 0, 0.408, 0.596, 0.097, oak)
    rod(u, 0.183, 1.457, 0, 0.338, -0.157, 0.158, key === 'crudeMallet' ? wood : metal)
    box(u, 0.516, 1.231, 0.155, 0.07, 0.17, glint)
  } else if (key === 'knife' || key === 'crudeKnife') {
    rod(u, 0.249, 0.792, 0, -0.064, 0.338, 0.113, dark)
    rod(u, 0.187, 1.105, 0, -0.034, 0.163, 0.085, oak)
    box(u, 0.189, 1.078, 0.141, 0.163, 0.046, cream)
  } else if (key === 'bow' || key === 'longbow') {
    const r = key === 'bow' ? 0.55 : 0.72
    for (const side of [-1, 1])
      rod(u, 0.043, 1.11, 0, side * r * 0.67 - 0.142, side * r, 0.089, oak)
    rod(u, -0.099 - r * 0.67, 1.11 - r, 0, r * 1.34, 2 * r, 0.049, cream)
  } else if (key === 'sling') {
    rod(u, 0.127, 1.21, 0, 0.177, -0.34, 0.051, cream)
    box(u, 0.289, 0.837, 0.156, 0.15, 0.131, wood)
  } else if (key === 'club') {
    rod(u, -0.24, 0.63, 0, 0.561, 0.78, 0.128, oak)
    rod(u, 0.13, 1.143, 0, 0.26, 0.357, 0.215, wood)
  } else {
    const long = [
      'spear',
      'bill',
      'staff',
      'crudeStaff',
      'javelin',
      'poleaxe',
      'greatsword',
    ].includes(key)
    const end = long ? 0.626 : 0.414
    const z = long ? 1.904 : 1.505
    const blade = key === 'sword' || key === 'greatsword'
    rod(u, -end, 0.432, 0, 2 * end, z - 0.432, blade ? 0.133 : 0.096, blade ? dark : oak)
    if (blade || key === 'crossbow')
      rod(u, end - 0.294, z - 0.078, 0, 0.298, -0.253, 0.084, blade ? cream : wood)
    else if (key === 'axe' || key === 'poleaxe' || key === 'sledge' || key === 'mace') {
      rod(u, end - 0.185, z + 0.047, 0, 0.317, -0.248, 0.182, metal)
      box(u, end + 0.108, z - 0.225, 0.177, 0.132, 0.157, glint)
    } else if (key !== 'staff' && key !== 'crudeStaff')
      rod(u, end, z, 0, 0.156, 0.217, 0.115, glint)
  }
}

// 丸盾の中心から厚みと半径方向を分離。脇では外向き、防御時は正面へ。
export function shield(item: Stack, guard: boolean, back: boolean, u: number, box: Box, rod: Rod) {
  const turn = back ? Math.PI : guard ? -0.12 : -1.1
  const nx = Math.cos(turn),
    ny = Math.sin(turn)
  const x = back ? u : u + nx * 0.111,
    y = back ? 0 : (guard ? -0.11 : -0.39) + ny * 0.111,
    z = back ? 1.079 : 0.97
  const large = item.item === 'shield'
  const r = large ? 0.384 : 0.254
  const rim = item.wear === 0 ? dark : metal
  for (let i = -4; i <= 4; i++) {
    const span = Math.sqrt(1 - (i * i) / 21) * r
    box(
      x,
      y,
      z + ((i - 0.5) * r) / 4,
      0.102,
      2 * span,
      r / 4,
      Math.abs(i) === 4 ? rim : large ? 0xb6743e : 0x69432c,
      turn,
    )
  }
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6,
      q = t + Math.PI / 6
    const along = r * Math.cos(t)
    const delta = r * Math.cos(q) - along
    rod(
      x + nx * 0.053 - ny * along,
      y + ny * 0.053 + nx * along,
      z + r * Math.sin(t),
      -ny * delta,
      nx * delta,
      r * (Math.sin(q) - Math.sin(t)),
      0.055,
      rim,
    )
  }
  box(x + nx * 0.061, y + ny * 0.061, z - r * 0.885, 0.045, 0.074, 1.77 * r, dark, turn)
  box(x + nx * 0.086, y + ny * 0.086, z - 0.117, 0.104, 0.22, 0.232, iron, turn)
  if (item.wear !== 0)
    box(x + nx * 0.146, y + ny * 0.146, z - 0.072, 0.06, 0.135, 0.163, glint, turn)
}
