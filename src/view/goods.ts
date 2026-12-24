import type { Prop } from '../game/model'
import { carve, imprint, type Model } from './sections'
import { carriedWheel, spare } from './woodwork'
import { dark, oak, wood, iron, type Paint } from './paint'
import { mat } from './palette'

// 横抱きの木材は床に下ろすときにも同じ木口、節、蝶番が見える。
const board = carve(25, 6, 2, (x, y, z) => {
  if (!z) return wood
  if (x === 0 || x === 24) return 0xf0c888
  if (y === 3 && x >= 5 && x <= 11) return wood
  return y === 0 ? oak : 0xdbab6e
})
const panel = carve(28, 13, 3, (x, y, z) => {
  if (z === 2) {
    if ((x === 4 || x === 5 || x === 22 || x === 23) && y < 10)
      return (y === 2 || y === 7) && x % 2 ? 0xddaf70 : iron
    return (x === 13 || x === 14) && y >= 9 && y <= 10 ? 0xe9b858 : 0
  }
  return y % 3 === 0 ? dark : y < 6 ? oak : 0x9a653e
})
const log = carve(26, 7, 7, (x, y, z) => {
  const r = (y - 3) ** 2 + (z - 3) ** 2
  if (r > 11) return 0
  if (x === 0 || x === 25) return r > 9 ? dark : r < 2 ? oak : 0xeabd7a
  return y === 2 || y === 5 ? dark : y === 3 ? 0x9b643e : wood
})
const boards = carve(25, 6, 4, (x, y, z) => board.layers[z % 2]![(y + 1) * board.w + x + 1]!)
export function cargo(id: string, n: number) {
  switch (id) {
    case 'plank':
      return n > 1 ? boards : board
    case 'log':
      return log
    case 'panel':
      return panel
    case 'wheel':
      return carriedWheel
  }
  return undefined
}

// 床に置いた小物の表面を上から読む。1文字1/16 m、.は空白。側面も同じ染料で塗る。
// 収納絵と同じ白い刃、青い鉄、黄銅、革、麻布、薬草の色を使う。
const ink: Record<string, number> = {
  d: dark,
  k: iron,
  b: wood,
  o: oak,
  t: 0xcd995d,
  c: 0xffe1a2,
  w: 0xf0eedb,
  g: 0xe9b858,
  r: 0xd6492e,
  v: 0x819955,
  l: 0xcab68f,
  a: 0xa0b6ba,
  s: 0x637783,
  f: 0x81442d,
  p: 0xf28c76,
}
type Relief = [number, ...string[]]
const shapes: Record<string, Relief> = {
  apple: [6, '..rr..', '.rrrr.', 'rwrrrr', 'rrrrrr', '.rrrr.', '..rr..'],
  bread: [
    4,
    '..ggggggg..',
    '.gcggcggcg.',
    'gggcggcggcg',
    'gggcggcggcg',
    '.gggcggcgg.',
    '..ggggggg..',
  ],
  meat: [2, '...ffff.', '..frtfrf', '.frtfrff', 'wfrfrff.', 'wwfff...'],
  roast: [3, '..boooob.', '.bgtogtob', 'wbooogtob', 'wbooggob.', '..bbbb...'],
  raw: [3, '..ppppp.', '.prrrppr', 'prrrpppr', 'prpprrrr', '.pprrrr.', '..pppp..'],
  fish: [2, 'a....sssss.', 'aa.aaaaaasa', '.sawwwwwaka', 'aa.aaaaaaa.', 'a....www...'],
  cooked: [2, 'o....bbbbb.', 'oo.ggbggbgo', '.ogggbggbko', 'oo.ggbggbg.', 'o....ccc...'],
  grain: [6, '..llll..', '.lggggl.', 'lgcggggl', 'lggcgcgl', 'lggggcgl', '.lggggl.', '..llll..'],
  flour: [6, '..llll..', '.lwwwwl.', 'lwwwwwwl', 'lwwwwwwl', 'lwwwwwwl', '.lwwwwl.', '..llll..'],
  cloth: [2, 'llllllll', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww', 'llllllll', 'bbbbbbbb'],
  clean: [2, 'aavaaaaa', 'wwvwwwww', 'wwvwwwww', 'wwvwwwww', 'aavaaaaa', 'aavaaaaa'],
  bandage: [3, '.wwrrw.', 'wwwrrww', 'wlwrrww', 'wwwrrww', '.llrrl.'],
  rope: [
    2,
    '..ccccc..',
    '.cg...gc.',
    'cg.....gc',
    'c..ccc..c',
    'c.cg..c.c',
    'c.c...c.c',
    '.cg..gc..',
    '..ccgcg..',
    '.......gc',
  ],
  iron: [2, 'aa...ss.', 'wwaaaaa.', 'aa.sasww', '...waaas', '...ssa..'],
  nail: [1, 'a....w..', 'waaaaaww', 'a.aa.w..', '..a.....', 'awwwwwwa', '..a...a.'],
  key: [1, '....gggg', '....g..g', 'g.g.g..g', 'gggggggg'],
  stone: [4, '..aaaa.', '.asaaaa', 'aaaaasa', 'ssaasas', '.sssss.'],
  whetstone: [2, 'wwwwwwww', 'aaaaaaaa', 'aaaaaaaa', 'ssssssss'],
  flint: [2, '.aaaa...', 'aa..aa..', 'a....a..', '...lllg.', '..lllllg'],
  branch: [1, '.......tt...', '.....oo.....', 'oooboobboooo', '...o........', '....tt......'],
  wood: [3, 'tooooobo', 'cboobbbb', 'ttttttto', 'tooooooo', 'cbooooob'],
  straw: [4, '.ggggbgggg.', 'gggcgbggccc', 'cgccgbgcggg', 'gggggbgcgcg', '.ggggbgggg.'],
  flask: [4, '..gg..', '..ll..', '.boob.', 'botoob', 'boooob', '.bbbb.'],
  torch: [2, '........rgrc', 'obboobbblrgr', 'obboobbblrgr', '........rgrc'],
  candle: [2, '.wwwwwww..', 'wllllllwkk', '.wwwwwww..'],
  tallow: [2, '.gggcgg..', 'cggggggkk', '.gcgggg..'],
  salve: [4, '.ssss.', 'saaaas', 'swwwws', 'swgwws', 'saaaas', '.ssss.'],
  splint: [1, 'oooooooooo', 'llbbbbbbll', 'llooooooll', 'bbbbbbbbbb'],
  burntTorch: [2, '........ka.', 'obboobbblks', 'obboobbblka', '........ks.'],
  pot: [5, '..aaaaaa..', '.akkkkkka.', 'aakkkkkkaa', 'aakkkkkkaa', '.akkkkkka.', '..wwwwww..'],
  bag: [4, '..bbbb..', '.b....b.', 'boooooob', 'boogooob', 'bbbgbbbb', 'bbbgbbbb', 'bbbbbbbb'],
  pack: [
    6,
    '..bbbbbb..',
    '.b......b.',
    'bbgbbbbgbb',
    'bogoooogob',
    'bogoooogob',
    'bbgbbbbgbb',
    'bbgbbbbgbb',
    'bbbbbbbbbb',
  ],
  shoes: [4, 'll.ll.', 'bb.bb.', 'bb.bb.', 'bbobbo', 'bbobbo', 'll.ll.'],
  helmet: [6, '..aaaa..', '.awaaaa.', 'awaaaaaa', 'aaaaaaaa', 'gggggggg', '...aa...', '...aa...'],
  coat: [
    2,
    '.bblllbb.',
    'booblbobb',
    'boobbbobb',
    '..bbbbb..',
    '..ggggg..',
    '..bbbbb..',
    '..bbbbb..',
  ],
  leather: [2, '..b...b..', '..bbbbbb.', '..booobb.', '..boogbb.', '..boogbb.', '..bbbbbb.'],
  mail: [
    2,
    '.aaa.aaa.',
    'awwwwwwwa',
    'aaaaaaaaa',
    '..wwwww..',
    '..aaaaa..',
    '..wwwww..',
    '..aaaaa..',
  ],
  rough: [
    2,
    '.too.oot.',
    'ottttttto',
    'ottttttto',
    '..tttoo..',
    '..tttoo..',
    '..ttttt..',
    '..tt.t...',
  ],
  linen: [
    2,
    '.lll.lll.',
    'lwwllllll',
    'lwwllllll',
    '..wllll..',
    '..ooooo..',
    '..wllll..',
    '..wllll..',
  ],
}

// 刃先と穂は柄に重ねる。伸びる方向を揃え、長物を足元中心に置く。
const arms: Record<string, Relief> = {
  knife: [1, '..g...aw', 'bogaaaw.', '..g....'],
  crudeKnife: [1, '....as.', 'booasaa', '...sss.'],
  sword: [1, '...g.............', 'gbbgwwwwwwwwwwww.', 'gbbgaaaaaaaaaaaaw', '...g.............'],
  greatsword: [
    2,
    '.....g...................',
    '.....g...................',
    'gbbbbgwwwwwwwwwwwwwwwwww.',
    'gbbbbgaaaaaaaaaaaaaaaaaaw',
    '.....g...................',
    '.....g...................',
  ],
  staff: [2, 'akooooooooooooooooooofb', 'akbbbbbbbbbbbbbbbbbbbbb'],
  crudeStaff: [2, '..bbooooobbbbobbbbooo.', 'obboooobobbbboobooooob'],
  spear: [2, '.....................aa..', 'booooooooooooooobbkkaaaaw', '.....................aa..'],
  javelin: [1, '....................aa..', 'rroooooobbboooooobbaaaaw', '....................aa..'],
  bill: [
    2,
    '...................aaw...',
    '.....................a...',
    '.....................aa..',
    'booooooooooooooobbkkaaaaw',
    '....................aa...',
  ],
  arrow: [1, 'rr.......a..', 'cccllllllaaw', 'ww.......a..'],
  bolt: [1, 'rr....a.', 'ccbbbaaw', 'ww....a.'],
  axe: [2, '.........aa..', 'oooooooooaa..', '.........aa..', '........aaaa.', '........wwwww'],
  poleaxe: [
    2,
    '..................aa....',
    'boooooooooooooooooaaawww',
    '..................aa....',
    '................aaaaaa..',
    '...............wwwwwww..',
  ],
  mace: [
    2,
    '..............w..',
    '.............awa.',
    'bbbbbbbbbggggawa.',
    'bbbbbbbbbggggawa.',
    '.............awa.',
    '..............w..',
  ],
  club: [2, '.......oobbooo', 'bbbbbbboobbooo', '.......oobbooo'],
  hammer: [
    2,
    '..........aa..',
    '..........aa..',
    'bbbbbbbbbbaasw',
    '..........aa..',
    '..........ww..',
  ],
  sledge: [
    3,
    '.................aass',
    '.................ssss',
    '.................ssss',
    '.................ssss',
    'boooooooooooookkkssss',
    '.................ssss',
    '.................ssss',
    '.................aass',
  ],
  mallet: [2, '.......awa', '.......asa', 'oooooooasa', '.......asa', '.......awa'],
  crudeMallet: [2, '.......too', '.......obb', 'oooooooobb', '.......too'],
  bow: [
    1,
    '....boooooooooob....',
    '..bb............bb..',
    '.o................o.',
    'ollllllllllllllllllo',
  ],
  longbow: [
    1,
    '.......bbboooooooobbb.......',
    '....ooo..............ooo....',
    '..bb....................bb..',
    '.o........................o.',
    'ollllllllllllllllllllllllllo',
  ],
  crossbow: [
    2,
    '.......s....',
    '.......ls...',
    '.......l.s..',
    '.......l..a.',
    'bbbboooooooa',
    'bbbboooooooa',
    '.......l..a.',
    '.......l.s..',
    '.......ls...',
    '.......s....',
  ],
  sling: [1, 'll........', '..ll......', '....lllbb.', '..ll...bb.', 'll........'],
  buckler: [2, '..kkk..', '.koook.', 'koaaaok', 'koasaok', 'koaaaok', '.koook.', '..kkk..'],
  shield: [
    2,
    '..kkkkkkkk..',
    '.koooggoook.',
    'kooooggooook',
    'kooooggooook',
    'koooaaaaoook',
    'kgggaaaagggk',
    'kgggaaaagggk',
    'koooaaaaoook',
    'kooooggooook',
    'kooooggooook',
    '.koooggoook.',
    '..kkkkkkkk..',
  ],
}
const cache = new Map<string, Model>()
function relief(id: string) {
  const cached = cache.get(id)
  if (cached) return cached
  const design = Object.hasOwn(shapes, id)
    ? shapes[id]
    : Object.hasOwn(arms, id)
      ? arms[id]
      : undefined
  if (!design) return undefined
  const [height, ...rows] = design
  const model = carve(Math.max(...rows.map((r) => r.length)), rows.length, height, (x, y, z) => {
    const token = rows[y]![x] ?? '.'
    if (id === 'apple' && z === 5)
      return x === 2 && y === 2 ? dark : (x === 3 || x === 4) && (y === 1 || y === 2) ? ink.v! : 0
    const color = ink[token]
    if (!color) return 0
    switch (id) {
      case 'pot':
        if (token === 'k' && z > 0) return 0
        if ((x === 0 || x === 9) && z < height - 2) return 0
        return z === height - 1 ? ink.w! : ink.s!
      case 'helmet':
        if (y >= 5 && z > 0) return 0
        if ((x < 2 || x > 5 || y === 4) && z >= 4) return 0
        return color
      case 'apple':
        if ((z === 0 || z === 4) && (x === 0 || x === 5 || y === 0 || y === 5)) return 0
        return color
      case 'bread':
        if (z === 0) return oak
        if (z === height - 1 && (x < 2 || x > 8 || y === 0 || y === 5)) return 0
        return color
      case 'grain':
      case 'flour':
        return z < height - 1 ? ink.l! : color
      case 'stone':
        if (z === height - 1 && (x < 2 || x > 4 || y === 0 || y === 4)) return 0
        return color
    }
    return color
  })
  cache.set(id, model)
  return model
}

// 矢の回収と別の経路。死亡・遺品の包みは最後の一品も袋として残す。
function groundModel(b: Prop) {
  const first = b.items[0]
  if (
    !first ||
    b.shaft !== undefined ||
    b.name === '遺された荷' ||
    b.name === '古い包み' ||
    b.name === '遺品'
  )
    return false
  let count = 0
  for (const s of b.items) {
    if (s.item !== first.item) return false
    count += s.count
  }
  const id = first.item
  if (id === 'torch' && first.litUntil !== undefined) return relief('burntTorch')
  return id === 'wheel' ? spare : (cargo(id, count) ?? relief(id))
}

const angle = 0.16
export function goods(p: Paint, b: Prop) {
  const model = groundModel(b)
  if (!model) return false
  const { x, y } = b
  const { w, h } = model.bounds
  p.ground(x, y, 0.084, w * 1.29, h * 1.34, 0x5b402b, mat.leaf, angle)
  imprint(p, model, x, y, 0.09, angle)
  return true
}

// 真上に降ろした荷だけをまとめる。魚や建築用の板の位置、所有IDは変えない。
export class Loads {
  private piles = new Map<string, Prop | Prop[]>()
  add(b: Prop) {
    const key = b.x + '/' + b.y + '/' + b.floor
    const old = this.piles.get(key)
    if (!old) this.piles.set(key, b)
    else if (Array.isArray(old)) old.push(b)
    else this.piles.set(key, [old, b])
  }
  draw(p: Paint) {
    for (const pile of this.piles.values()) {
      if (!Array.isArray(pile)) {
        if (!goods(p, pile)) bundle(p, pile.x, pile.y, 0.08)
        continue
      }
      const { x, y } = pile[0]!
      const models = pile.map(groundModel).filter((m): m is Model => !!m)
      // 新品と消した松明を同じ足元に置ける。長辺を揃え、二本とも先端を隠さない。
      if (
        pile.length === 2 &&
        models.length === 2 &&
        pile.every((b) => b.items[0]?.item === 'torch')
      ) {
        for (const [i, model] of models.entries())
          imprint(p, model, x, y + (i - 0.5) * 0.36, 0.09, angle)
        continue
      }
      models.sort((a, b) => b.bounds.w - a.bounds.w)
      let z = 0.09
      const base = models[0] && models[0].bounds.w >= 1 ? models.shift() : undefined
      if (base) {
        p.ground(x, y, 0.084, base.bounds.w * 1.29, base.bounds.h * 1.34, 0x5b402b, mat.leaf, angle)
        imprint(p, base, x, y, z, angle)
        z += base.bounds.top
      }
      // 小物は左右に並べ、三つ以上や大きな荷が重なるときは包む。
      const span = models.reduce((s, m) => s + m.bounds.w + 0.09, 0) - 0.09
      if (
        models.length > 2 ||
        models.length + (base ? 1 : 0) !== pile.length ||
        span > (base?.bounds.w ?? 1.22)
      ) {
        bundle(p, x, y, z)
        continue
      }
      let u = -span / 2
      for (const model of models) {
        u += model.bounds.w / 2
        imprint(p, model, x + u * Math.cos(angle), y + u * Math.sin(angle), z, angle)
        u += model.bounds.w / 2 + 0.09
      }
    }
    this.piles.clear()
  }
}

export function bundle(p: Paint, x: number, y: number, z: number) {
  p.box(x, y, z, 0.46, 0.46, 0.36, 0xa86e35, mat.wood)
  p.box(x, y, z + 0.32, 0.27, 0.27, 0.091, dark)
  p.box(x, y, z + 0.41, 0.36, 0.24, 0.134, 0xc09858)
}
