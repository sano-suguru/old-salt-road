// 作れる物。at は近くに要る設備。
export type Recipe = {
  id: string
  gives: readonly [string, number]
  needs: readonly (readonly [string, number])[]
  tools?: readonly string[]
  at?: 'hearth' | 'bench' | 'forge'
  // かかる tick。
  time: number
  loud?: number
  group: '手当て' | '灯り' | '食べ物' | '武器と防具' | '道具'
  how?: string
}
const r = (
  id: string,
  group: Recipe['group'],
  gives: Recipe['gives'],
  needs: Recipe['needs'],
  time: number,
  o: Partial<Recipe> = {},
): Recipe => ({ id, group, gives, needs, time, ...o })
export const recipes: readonly Recipe[] = [
  r('bandage', '手当て', ['bandage', 1], [['cloth', 2]], 60),
  r(
    'splint',
    '手当て',
    ['splint', 1],
    [
      ['plank', 1],
      ['cloth', 1],
    ],
    80,
  ),
  r(
    'splintWood',
    '手当て',
    ['splint', 1],
    [
      ['wood', 1],
      ['cloth', 1],
    ],
    80,
    { tools: ['knife', 'hatchet'] },
  ),
  r(
    'salve',
    '手当て',
    ['salve', 1],
    [
      ['herb', 2],
      ['tallow', 1],
    ],
    150,
    { at: 'hearth' },
  ),
  r(
    'tonic',
    '手当て',
    ['tonic', 1],
    [
      ['herb', 3],
      ['waterskin', 1],
      ['charcoal', 1],
    ],
    200,
    { at: 'hearth' },
  ),
  r(
    'torch',
    '灯り',
    ['torch', 1],
    [
      ['wood', 1],
      ['cloth', 1],
      ['tallow', 1],
    ],
    70,
  ),
  r(
    'torchBlood',
    '灯り',
    ['torch', 2],
    [
      ['wood', 2],
      ['cloth', 1],
      ['bloodVial', 1],
    ],
    90,
    { how: '神の血を染み込ませる' },
  ),
  r(
    'candle',
    '灯り',
    ['candle', 2],
    [
      ['tallow', 1],
      ['cloth', 1],
    ],
    90,
    { at: 'hearth' },
  ),
  r(
    'firepot',
    '灯り',
    ['firepot', 1],
    [
      ['pot', 1],
      ['tallow', 1],
      ['cloth', 1],
    ],
    70,
  ),
  r('meatCooked', '食べ物', ['meatCooked', 1], [['meatRaw', 1]], 120, { at: 'hearth' }),
  r('fishCooked', '食べ物', ['fishCooked', 1], [['fish', 1]], 100, { at: 'hearth' }),
  r('water', '食べ物', ['waterskin', 1], [['rawWater', 1]], 90, { at: 'hearth' }),
  r(
    'stew',
    '食べ物',
    ['stew', 2],
    [
      ['meatRaw', 1],
      ['turnip', 1],
      ['waterskin', 1],
    ],
    220,
    { at: 'hearth' },
  ),
  r(
    'stewGreen',
    '食べ物',
    ['stew', 1],
    [
      ['cabbage', 1],
      ['turnip', 1],
      ['waterskin', 1],
    ],
    200,
    { at: 'hearth' },
  ),
  r(
    'stewMushroom',
    '食べ物',
    ['stew', 1],
    [
      ['mushroom', 3],
      ['waterskin', 1],
    ],
    200,
    { at: 'hearth' },
  ),
  r(
    'bread',
    '食べ物',
    ['bread', 2],
    [
      ['grain', 3],
      ['waterskin', 1],
    ],
    260,
    { at: 'hearth' },
  ),
  r(
    'meatDried',
    '食べ物',
    ['meatDried', 2],
    [
      ['meatRaw', 2],
      ['wood', 1],
    ],
    320,
    { at: 'hearth' },
  ),
  r(
    'arrow',
    '武器と防具',
    ['arrow', 5],
    [
      ['wood', 1],
      ['feather', 2],
      ['scrap', 1],
    ],
    160,
    { tools: ['knife', 'hatchet'] },
  ),
  r(
    'arrowBone',
    '武器と防具',
    ['arrow', 4],
    [
      ['wood', 1],
      ['feather', 2],
      ['whiteStone', 1],
    ],
    160,
    { tools: ['knife', 'hatchet'] },
  ),
  r(
    'bolt',
    '武器と防具',
    ['bolt', 4],
    [
      ['wood', 1],
      ['scrap', 1],
    ],
    160,
    { at: 'bench' },
  ),
  r(
    'spear',
    '武器と防具',
    ['spear', 1],
    [
      ['wood', 2],
      ['scrap', 2],
      ['rope', 1],
    ],
    260,
    { at: 'bench' },
  ),
  r(
    'hatchet',
    '武器と防具',
    ['hatchet', 1],
    [
      ['wood', 1],
      ['scrap', 3],
    ],
    300,
    { at: 'forge', tools: ['hammer'], loud: 22 },
  ),
  r(
    'mace',
    '武器と防具',
    ['mace', 1],
    [
      ['wood', 1],
      ['scrap', 5],
    ],
    360,
    { at: 'forge', tools: ['hammer'], loud: 22 },
  ),
  r(
    'buckler',
    '武器と防具',
    ['buckler', 1],
    [
      ['plank', 2],
      ['leather', 1],
      ['nails', 4],
    ],
    260,
    { at: 'bench', tools: ['hammer'], loud: 16 },
  ),
  r('gambeson', '武器と防具', ['gambeson', 1], [['cloth', 8]], 420, { tools: ['needle'] }),
  r(
    'cloak',
    '武器と防具',
    ['cloak', 1],
    [
      ['cloth', 4],
      ['leather', 1],
    ],
    320,
    { tools: ['needle'] },
  ),
  r('boots', '武器と防具', ['boots', 1], [['leather', 3]], 320, { tools: ['needle'] }),
  r('nails', '道具', ['nails', 10], [['scrap', 1]], 160, {
    at: 'forge',
    tools: ['hammer'],
    loud: 20,
  }),
  r('plank', '道具', ['plank', 2], [['wood', 2]], 140, { tools: ['saw', 'hatchet'], loud: 13 }),
  r('charcoal', '道具', ['charcoal', 2], [['wood', 2]], 200, { at: 'hearth' }),
  r('rope', '道具', ['rope', 1], [['cloth', 3]], 140),
  r(
    'snare',
    '道具',
    ['snare', 1],
    [
      ['rope', 1],
      ['wood', 1],
    ],
    110,
  ),
  r(
    'fishingRod',
    '道具',
    ['fishingRod', 1],
    [
      ['wood', 1],
      ['rope', 1],
      ['feather', 1],
    ],
    130,
  ),
  r(
    'lure',
    '道具',
    ['lure', 1],
    [
      ['cloth', 1],
      ['meatRaw', 1],
    ],
    60,
  ),
  r(
    'lureBlood',
    '道具',
    ['lure', 2],
    [
      ['cloth', 2],
      ['bloodVial', 1],
    ],
    60,
  ),
]
export const recipeOf = (id: string) => recipes.find((v) => v.id === id)
