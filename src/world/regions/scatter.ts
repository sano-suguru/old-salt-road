import { chance, cloud } from '../../art/grain.ts'
import { TAU } from '../../core/math.ts'
import { roads, size } from '../chart.ts'
import { curved } from '../land.ts'
import { roadside, vacant } from '../lay/outside.ts'
import type { Pos, Seat, Site } from '../site.ts'
import { hushed } from './flower/land.ts'

// 道を外れた野原にも、近づいて確かめたくなる跡を散らす。暮らしの跡には、同じ仕事を続ける死者がいる。
const step = 31
const hash = (k: number) => chance(Math.floor(k * 1024), 7, 97)
// 渡し場から村へ初めて歩く間は、道のそばの死者を減らし、戦い方を覚える前に囲まれないようにする。
const opening = curved(roads.find((r) => r.id === 'ferry-village')!.path, 6)
const first = (p: { x: number; y: number }) =>
  opening.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 22)
type Plot = {
  key: string
  put(name: string, a: number, b: number, turn?: number, o?: { lit?: boolean; size?: number }): void
  // 前後左右へ少しずれた置き方。並べ過ぎた印象を避ける。
  loose(name: string, a: number, b: number): void
  at(a: number, b: number): Pos
  foe(kind: string, a: number, b: number, o?: Partial<Seat> & { turn?: number }): void
  // part は、その場面にほかに荷に見える物がない時に置く。
  find(name: string, a: number, b: number, things: readonly string[], part?: string): void
  read(name: string, a: number, b: number, text: string): void
  // 夜の間だけ血が湧き、汲める所。
  well(a: number, b: number): void
  // 0〜1の、場面ごとに決まった値。
  odds(n: number): number
  pick<T>(n: number, list: readonly T[]): T
}
export function wellUp(s: Site, id: string, p: Pos, turn: number) {
  s.put('bloodSpring', p.x, p.y, { turn, when: 'wellsUp' })
  s.put('bloodSpringDry', p.x, p.y, { turn, when: '!wellsUp' })
  s.post(id, 'gather', '血の泉', p, {
    data: { gives: ['bloodVial'], back: 14, verb: '汲む', tide: true },
    reach: 2.4,
  })
}
type Scene = { id: string; r: number; steep?: true; lay(p: Plot): void }
const q = Math.PI / 2

const furrow: Scene = {
  id: 'furrow',
  r: 6,
  lay(p) {
    const crop = p.pick(1, ['bareCrop', 'wheatDead', 'turnipPatch', 'cabbagePatch'])
    for (const b of [-3, -1, 1, 3])
      for (const a of [-3.6, -1.2, 1.2, 3.6])
        // 籠の手前は刈ってある。残すと、籠が作物に隠れる。
        if ((a !== 1.2 || b !== 1) && p.odds(a * 3 + b) > 0.22) p.put(crop, a, b)
    p.put('scarecrow', 0, 0, q)
    for (const a of [-4.4, -1.4, 1.6]) p.put(p.pick(a, ['fenceWattle', 'fenceBroken']), a, -4.8)
    if (p.odds(2) > 0.35) p.foe('walker', 1.6, 2, { routine: 'hoe', turn: 0.4 })
    if (p.odds(3) > 0.5) p.foe('crow', -2, 0)
    if (p.odds(4) > 0.6) p.find('案山子の足元の籠', 1.3, 0.9, ['turnip*2', 'seeds'], 'basket')
  },
}
const orchard: Scene = {
  id: 'orchard',
  r: 8,
  lay(p) {
    for (const a of [-5.4, 0, 5.4])
      for (const b of [-3, 3]) if (p.odds(a + b) > 0.16) p.loose('appleTree', a, b)
    p.put('ladder', 0.9, -1.4, 0.4)
    p.put('basket', 1.8, -0.8)
    p.put('basket', 2.6, -0.2, 1)
    p.put('beehive', -2.6, 0.2)
    p.put('beehive', -3.8, 0, 0.3)
    p.find('落ちた林檎の籠', 2.1, -0.5, ['apple*3'])
    if (p.odds(5) > 0.4) p.foe('walker', 3, 0.6, { routine: 'stand', turn: 2 })
  },
}
const chimney: Scene = {
  id: 'chimney',
  r: 6,
  lay(p) {
    // 家は焼け落ち、煙突と炉だけが残っている。
    p.put('chimneyStack', 0, -3, 0)
    p.put('rubbleLane', -4, 0.4, p.odds(1) * 3)
    p.put('table', 1.2, 1, 0.2)
    p.put('stool', 0.3, 1.6)
    p.put('stool', 2.2, 1.7, 1)
    p.put('corpseCloth', 3.6, -0.6, 0.8)
    p.put('fenceBroken', 3.4, 4, 0.2)
    p.put('nettle', -1.6, 2.6)
    p.put('nettle', 4.2, 1.2)
    p.find(
      '炉の脇の箱',
      1.9,
      -1.2,
      p.pick(2, [['pot', 'tallow'], ['nails*5', 'candle'], ['cheese']]),
      'coffer',
    )
    if (p.odds(3) > 0.45) p.foe('walker', 1.2, 2, { routine: 'sit', turn: -q })
    else if (p.odds(4) > 0.5) p.foe('crawler', 3.2, -1.6, { mood: 'corpse' })
  },
}
const wagon: Scene = {
  id: 'wagon',
  r: 5,
  lay(p) {
    p.put(p.pick(1, ['wagonWreck', 'cartOverturned']), 0, 0, 0.3)
    p.put('horseSkeleton', 4, 0.6, 0.4)
    p.loose('crate', -2.8, 1.6)
    p.loose('barrel', -2.4, 2.8)
    p.put('sack', 0.8, 2.6)
    p.put('corpseCloth', -1.4, -2.8, 1.2)
    p.find('車の荷', 0, 2.4, p.pick(2, [['cloth*2'], ['grain*2', 'rope'], ['arrow*4'], ['coin*6']]))
    p.foe('crow', 4, 1.6)
    if (p.odds(3) > 0.55) p.foe('runner', -3.2, -2, { mood: 'corpse' })
  },
}
const burial: Scene = {
  id: 'burial',
  r: 6,
  lay(p) {
    for (const [a, b] of [
      [-3.4, -1.6],
      [0, -1.8],
      [3.4, -1.4],
      [-3.2, 2],
      [0.2, 2.2],
    ] as const) {
      p.loose(p.pick(a + b, ['graveMound', 'graveMound', 'graveMark']), a, b)
      p.loose(p.pick(a - b, ['gravestoneA', 'gravestoneB', 'flowersPale']), a, b - 1.4)
    }
    p.put('graveOpen', 3.6, 2.4, 0.2)
    p.put('candles', 0.2, 0.2, 0, { lit: true })
    if (p.odds(1) > 0.6) p.foe('walker', 0.6, 0.9, { routine: 'pray', turn: -q })
    if (p.odds(2) > 0.5) p.foe('walker', 3.6, 1.2, { mood: 'corpse' })
    if (p.odds(3) > 0.6) p.find('掘り返された墓', 2.6, 3.8, ['ring'])
  },
}
const ribs: Scene = {
  id: 'ribs',
  r: 7,
  steep: true,
  lay(p) {
    // 土の下の巨人の骨が、所々で地上に出ている。
    p.put(p.pick(1, ['ribPale', 'ribBroken']), -4.4, 0, 0)
    p.put(p.pick(2, ['ribBroken', 'ribPale']), 3.4, 0.6, 0.12)
    p.put('vertebra', 0, -4, 0.2)
    p.loose('boneSpur', 1, 3.4)
    p.put('bloodVein', -0.6, 0.8, 0.5)
    p.put('mossMound', -3, 3)
    p.foe('crow', -1.4, 2.2)
    if (p.odds(3) > 0.86) p.foe('harpy', 1.4, 5)
  },
}
const stones: Scene = {
  id: 'stones',
  r: 6,
  lay(p) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU
      if (p.odds(i) > 0.16) p.put('standingStone', Math.cos(a) * 4.4, Math.sin(a) * 4.4, a)
    }
    p.put(p.pick(8, ['petalStone', 'cairn', 'skulls']), 0, 0)
    p.put('candles', 0.9, 0.7, 0, { lit: p.odds(9) > 0.4 })
    p.put('flowersWhite', -1.6, 0.8)
    if (p.odds(10) > 0.7)
      for (const [a, b] of [
        [1.8, 0],
        [-1, 1.7],
        [-0.9, -1.7],
      ] as const)
        p.foe('walker', a, b, { routine: 'pray', turn: Math.atan2(-b, -a) })
  },
}
const camp: Scene = {
  id: 'camp',
  r: 5,
  lay(p) {
    const lit = p.odds(1) > 0.6
    p.put('brazier', 0, 0, 0, { lit })
    p.put('logFallen', 0, -2.4, 0.1)
    p.put('cot', -2.6, 1.4, 0.4)
    p.put('cot', 2.6, 1.6, -0.5)
    p.put('woodpile', 3.2, -1.4, 0.3)
    p.put('bucket', 1.2, -1)
    p.find(
      '野営の荷物',
      -2.6,
      -1,
      p.pick(2, [['meatDried', 'waterskin'], ['bandage', 'torch'], ['snare*2']]),
      'travelPack',
    )
    if (p.odds(3) > 0.6) p.foe('walker', -2.4, 1.4, { mood: 'corpse' })
    else p.put('bones', 2.4, 1.6, 0.6)
  },
}
const battle: Scene = {
  id: 'battle',
  r: 6,
  lay(p) {
    p.put('spearRow', 0, -2.6, 0.1)
    p.put('impaled', -3.6, 0.6)
    p.put('horseSkeleton', 2.6, 1.2, 1.1)
    p.put('bannerTorn', 0.6, 0.4)
    p.loose('corpseHeap', -1.2, 3.2)
    p.put('bloodPool', 1.4, 3, 0.4)
    p.foe('crow', 2.6, 2.6)
    p.foe('crow', -1, 2)
    if (p.odds(1) > 0.5) p.foe('armored', -3, 3, { mood: 'corpse' })
    p.find('倒れた兵の荷', -1.5, -0.5, p.pick(2, [['arrow*4'], ['bandage'], ['bolt*3']]), 'bundle')
  },
}
const felling: Scene = {
  id: 'felling',
  r: 6,
  lay(p) {
    for (const [a, b] of [
      [-3.4, -2.6],
      [0.8, -3.4],
      [3.8, -1],
      [-4, 2],
    ] as const)
      p.loose('stump', a, b)
    p.put('logFallen', 0, 0.4, 0.2)
    p.put('logFallen', 0.6, 2.4, 0.34)
    p.put('chopBlock', -2, 0.6)
    p.put('woodpile', -2.6, 3.6, 0.1)
    p.find('積んだ薪', -2.1, 3.2, ['wood*3'])
    if (p.odds(1) > 0.35) p.foe('walker', -1.2, 0.9, { routine: 'chop', turn: Math.PI })
  },
}
const crag: Scene = {
  id: 'crag',
  r: 6,
  steep: true,
  lay(p) {
    p.put(p.pick(1, ['fistRock', 'rockBigB', 'rockBig']), 0, 0, p.odds(2) * TAU)
    p.loose('rockBig', 4.4, 2.6)
    p.loose('scree', -3.8, 2.4)
    p.put('pineDead', -3.6, -2.4)
    p.put('mushroomBig', 2.6, 3.8)
    p.put('fern', 0.8, 4)
    if (p.odds(3) > 0.78) p.foe('hound', -1.6, 4, { turn: q })
  },
}
const carcass: Scene = {
  id: 'carcass',
  r: 5,
  lay(p) {
    p.put('horseSkeleton', 0, 0)
    p.put('bones', 2, 1.4, 0.7)
    p.put('bloodPool', 0.4, 1, 0.2)
    p.put('bramble', -3.4, -1.6)
    p.loose('rockA', 3, -1.8)
    for (const n of [0, 1, 2]) p.foe('crow', n * 1.3 - 1.2, 1.8 - (n % 2))
    if (p.odds(1) > 0.7) p.foe('hound', -1.4, 0.8, { turn: 0.3 })
  },
}
const spring: Scene = {
  id: 'spring',
  r: 5,
  lay(p) {
    // 土が裂け、神の血が染み出した所。花だけがよく育つ。
    p.well(0, 0)
    p.put('bloodVein', 3.4, 0.8, 0.2)
    p.put('bloodVein', -3.2, -0.6, 0.4)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4
      p.loose(
        p.pick(i, ['flowersPale', 'flowersWhite', 'mushroomRing']),
        Math.cos(a) * 3.6,
        Math.sin(a) * 3,
      )
    }
    p.put('oakDead', -1.8, -3.6)
    if (p.odds(8) > 0.45) p.foe('ghoul', 1.6, 2.2, { turn: -q })
  },
}
const shrine: Scene = {
  id: 'shrine',
  r: 4.5,
  lay(p) {
    p.put(p.pick(1, ['shrineRoad', 'saint']), 0, -1.6, 0, { lit: true })
    p.put('candles', 1.5, -0.6, 0, { lit: true })
    p.put('bench', 0, 1.8)
    p.put('flowersWhite', -1.8, -0.8)
    p.put('ribbonPole', 3.2, 0.4, 0.4)
    p.put('birch', -3.6, -2.2)
    if (p.odds(2) > 0.4) p.foe('walker', 0, 0.4, { routine: 'pray', turn: -q })
    if (p.odds(3) > 0.5)
      p.find('供え物', 0.8, -0.4, p.pick(4, [['candle*2'], ['bread'], ['coin*3']]))
  },
}
const gallows: Scene = {
  id: 'gallows',
  r: 5,
  lay(p) {
    p.put('gibbet', 0, 0)
    p.put('hangedCage', 3.4, -0.6, 0.2)
    p.put('thornTree', -3.6, -1.6)
    p.put('skulls', 0.8, 1.6)
    p.put('stainB', 0.2, 0.7)
    for (const n of [0, 1]) p.foe('crow', n * 3 + 0.4, 1.2)
    if (p.odds(1) > 0.6) p.foe('headless', -1.6, 2.4, { mood: 'corpse' })
  },
}
const pen: Scene = {
  id: 'pen',
  r: 6,
  lay(p) {
    for (const a of [-3, 0, 3]) {
      p.put(p.pick(a, ['fenceRail', 'fenceBroken']), a, -3.4)
      p.put('fenceRail', a, 3.4)
    }
    for (const b of [-1.7, 1.7]) p.put('fenceRail', -4.6, b, q)
    p.put('trough', 1, -2)
    p.put('hayStack', -2.6, -1.2)
    p.put('hayBale', 0, 1.6, 0.6)
    p.put('bones', 2.4, 0.8)
    p.find('餌の桶', 1, -1, ['grain*2'])
    if (p.odds(1) > 0.5) p.foe('hen', 0.6, 0.4)
    if (p.odds(2) > 0.55) p.foe('walker', 2.2, -1, { routine: 'tend', turn: Math.PI })
  },
}
// 読める跡。同じ文を繰り返さないよう、それぞれ一度だけ置く。
const words: readonly (readonly [string, string, string])[] = [
  [
    'furrow',
    '畝の端の札',
    '「ここまで耕した。明日は、向こうの端から」。明日の分は、毎日少しずつ耕されている。',
  ],
  [
    'orchard',
    '幹の刻み目',
    '子どもの背丈を測った線が、幹に七本ある。いちばん上の線だけ、ずっと後から彫り足されている。',
  ],
  ['chimney', '炉の灰', '灰の中に、焼けた鍵が三本ある。どれも内側から掛ける鍵だ。'],
  ['wagon', '荷台の裏の板', '「渡し場まで二日」。板には、日を数えた傷が十九本ある。'],
  ['burial', '新しい墓標', '名の代わりに「起きたら、北へ歩いてください」と書いてある。'],
  ['ribs', '骨に彫った字', '「山だと思って登った。温かかった」'],
  ['stones', '石の内側の跡', '石の内側だけ、草が踏み固められている。足跡は、輪から出ていない。'],
  ['camp', '焚き火の石', '石は五つ、寝床は二つ。片方の寝床には、枕の代わりに薪が置いてある。'],
  [
    'battle',
    '折れた旗竿',
    '竿の先を削って、別の家の紋を付け直してある。下には、三つ目の紋の跡も残る。',
  ],
  ['felling', '倒した木の年輪', '外側の七つの輪だけ、赤く染まっている。'],
  [
    'carcass',
    '馬の鞍',
    '鞍の袋に、宛先のない手紙が入っている。「着いたら、先に火をおこしておくこと」',
  ],
  ['spring', '泉の杯', '杯が伏せて並べてある。底に刻まれた名は、どれも途中で終わっている。'],
  [
    'shrine',
    '祠の壁の字',
    '「聞こえなくなりますように」。その下に、違う手で「聞こえなくなった」とある。',
  ],
  ['gallows', '罪状の板', '「死んだのに、働くのをやめた罪」'],
  ['pen', '柵の結び目', '柵は、外から入れないように結んである。中には、何もいない。'],
  [
    'crag',
    '岩の下の寝床',
    '岩の下に、人が一人だけ入れる穴がある。壁には、内側から何度も押した手の跡が付いている。',
  ],
]
const farm = [furrow, orchard, chimney, wagon, pen, shrine, burial, camp, stones, furrow, ribs],
  war = [battle, burial, wagon, gallows, carcass, ribs, battle, chimney, camp, crag],
  woods = [felling, crag, camp, stones, ribs, carcass, spring, shrine, felling, burial],
  south = [spring, shrine, stones, burial, ribs, orchard, carcass, camp, crag, wagon],
  middle = [chimney, wagon, burial, ribs, spring, stones, gallows, furrow, crag, camp, carcass]
const scenesAt = (x: number, y: number) =>
  x > 1080 && y < 600
    ? woods
    : y > 640 && x > 800
      ? south
      : y > 470 && x < 800
        ? war
        : x < 700
          ? farm
          : middle
export function scatter(s: Site, inside: (x: number, y: number) => boolean) {
  const { land } = s.survey
  const rest = [...words]
  let row: (Scene | undefined)[] = []
  for (let j = 0; j < size.h / step; j++) {
    const past = row
    row = []
    for (let i = 0; i < size.w / step; i++) {
      const k = i * 3.77 + j * 91.3,
        x = (i + 0.18 + 0.64 * hash(k)) * step,
        y = (j + 0.18 + 0.64 * hash(k + 0.37)) * step
      // 詰め過ぎると、どれも目に留まらない。
      if (cloud(x * 0.013, y * 0.013, 61) + 0.5 * hash(k + 0.71) < 0.58) continue
      const h = land.peek(x, y).h
      if (h < 0.9 || inside(x, y)) continue
      const list = scenesAt(x, y).filter(
        (o) => o !== past[i] && o !== row[i - 1] && o !== past[i + 1],
      )
      const dip = Math.max(
        ...[0, 1, 2, 3, 4, 5].map((n) =>
          Math.abs(land.peek(x + Math.cos(n) * 4.5, y + Math.sin(n) * 4.5).h - h),
        ),
      )
      const open = list.filter(
        (o) => dip < (o.steep ? 3 : 1.1) && vacant(s, x, y, o.r, o.r * 0.75 + 1.5),
      )
      const scene = open[Math.floor(hash(k + 0.53) * open.length)]
      if (!scene) continue
      row[i] = scene
      const plot = plotAt(s, `wild/${i}.${j}`, x, y, hash(k + 0.19) * TAU, k)
      scene.lay(plot)
      const said = rest.find(([id]) => id === scene.id)
      if (said && hash(k + 0.83) > 0.55) {
        rest.splice(rest.indexOf(said), 1)
        plot.read(said[1], 0.4, 1.4, said[2])
      }
    }
  }
}
function plotAt(s: Site, key: string, x: number, y: number, turn: number, k: number): Plot {
  const c = Math.cos(turn),
    n = Math.sin(turn),
    { land } = s.survey
  let count = 0
  const spot = (a: number, b: number) => ({ x: x + a * c - b * n, y: y + a * n + b * c })
  const odds = (v: number) => hash(k + 1.3 + v * 0.0713 + 7)
  // 道と水にははみ出さない。
  const fits = (p: { x: number; y: number }) =>
    roadside(p.x, p.y) > 0.8 && land.peek(p.x, p.y).deep < 0.05
  const plot: Plot = {
    key,
    odds,
    pick: (v, list) => list[Math.floor(odds(v + 0.31) * list.length)]!,
    put(name, a, b, t = 0, o = {}) {
      const p = spot(a, b)
      if (fits(p)) s.put(name, p.x, p.y, { turn: turn + t, ...o })
    },
    loose(name, a, b) {
      const v = a * 2.3 + b * 5.1
      plot.put(name, a + odds(v) - 0.5, b + odds(v + 1) - 0.5, (odds(v + 2) - 0.5) * 0.9)
    },
    at(a, b) {
      const p = spot(a, b)
      return s.at(p.x, p.y)
    },
    foe(kind, a, b, { turn: t = 0, ...o } = {}) {
      const p = spot(a, b)
      const nth = count++
      // カラスのいる場面と、荷の残る場面を、どれも同じ割合にはしない。
      if (kind === 'crow' && odds(20 + nth) < 0.45) return
      if (kind !== 'crow' && hushed(p)) return
      const rule = first(p) ? { when: 'been/village', ...o } : o
      if (fits(p)) s.seat(`${key}/${nth}`, kind, { ...s.at(p.x, p.y), turn: turn + t }, rule)
    },
    find(name, a, b, things, part) {
      const p = spot(a, b)
      if (odds(31) < 0.6) return
      if (!fits(p)) return
      if (part) plot.put(part, a, b, odds(33) * 2)
      s.store(`${key}/${count++}`, name, s.at(p.x, p.y), { fixed: [...things], reach: 2 })
    },
    read(name, a, b, text) {
      s.post(key, 'sign', name, plot.at(a, b), { text, reach: 2.4 })
    },
    well(a, b) {
      const p = spot(a, b)
      if (fits(p)) wellUp(s, `${key}/well`, s.at(p.x, p.y), turn)
    },
  }
  return plot
}
