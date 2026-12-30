import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { quarter } from './ground.ts'

const line = (...p: readonly (readonly [number, number])[]) => p.map(([x, y]) => ({ x, y }))
// 鐘楼が昼に座る所。戸は東の広場へ向く。
export const roost = { x: 1012.4, y: 364.4, turn: quarter } as const
// 夜に歩く道。広場を出て、大聖堂の前と市場を通り、同じ道を戻る。
export const round = line(
  [1012.4, 364.4],
  [1009.4, 358.4],
  [1002.6, 359.6],
  [995.4, 361.8],
  [984.6, 364],
  [972.6, 366.6],
  [962.6, 367.4],
  [950.6, 368.4],
  [944.8, 373],
)
// 夜ごとに一軒を踏み抜く。at は道を外れる番号、foot は足を下ろす時に立つ所。
export const crushes = [
  { flag: 'crush1', at: 8, x: 943, y: 385.2, foot: { x: 946.6, y: 379 } },
  { flag: 'crush2', at: 1, x: 1012, y: 384.4, foot: { x: 1012.2, y: 377.2 } },
  { flag: 'crush3', at: 1, x: 1027.6, y: 371, foot: { x: 1018.6, y: 367.4 } },
] as const
// 鐘楼の中。外から見た高さより広く、上の階ほど石の間に肉が見える。
export const inner: CavePlan = {
  id: 'city-belfry',
  name: '鐘楼の中',
  region: 'city',
  look: 'plain',
  wall: 'block',
  floor: 'tile',
  tall: 3.2,
  chambers: [
    { name: '鐘楼の入口', x: 1012, y: 384, w: 5.4, d: 5.4, z: 11 },
    { name: '綱の間', x: 1021.6, y: 378.6, w: 6, d: 5.4, z: 14 },
    { name: '鐘撞きの寝床', x: 1012, y: 372, w: 5, d: 4.6, z: 17 },
    { name: '鐘の間', x: 1022, y: 364.6, w: 9.4, d: 8.4, z: 20, wall: 'bone' },
  ],
  galleries: [
    { path: line([1014, 384.6], [1018.6, 385], [1021.4, 380.6]), wide: 1.7, z0: 11, z1: 14 },
    { path: line([1019.4, 377.6], [1015.6, 376.4], [1012.6, 373.6]), wide: 1.7, z0: 14, z1: 17 },
    {
      path: line([1012, 370.4], [1012.4, 366], [1015.6, 363.6], [1018.6, 364.4]),
      wide: 1.7,
      z0: 17,
      z1: 20,
      wall: 'flesh',
      floor: 'flesh',
    },
  ],
  patches: [
    { x: 1022, y: 364.4, r: 3, what: 'flesh' },
    { x: 1012.6, y: 371, r: 1.4, what: 'gore' },
  ],
}
export function belfry(s: Site) {
  s.seat('knell', 'knell', { ...s.at(roost.x, roost.y), turn: roost.turn })
  const layer = s.survey.caves.findIndex((c) => c.plan.id === inner.id) + 1
  // 座っている間だけ、足元の戸から入れる。
  s.pass(
    'belfry',
    '鐘楼の戸',
    { ...s.at(roost.x, roost.y + 3), turn: quarter },
    { layer, x: 1012, y: 385.6, z: s.ground(1012, 385.6, layer), turn: -quarter },
    { when: 'knellSits' },
  )
  s.under(inner.id, () => {
    things(s, [
      ['bench', 1010, 382, quarter],
      ['ropeCoil', 1013.8, 382, 0],
      ['candles', 1010, 386, 0, { lit: true }],
      ['boneArcade', 1012, 381.2, 0, { size: 0.7 }],
      ['winch', 1023.6, 377, 0],
      ['bellHammer', 1020.2, 376.8, 0.3],
      ['ladderLong', 1024, 380.6, 0],
      ['bellSmall', 1022, 376.2, 0],
      ['ropeCoil', 1020, 380.4, 0],
      ['straw', 1010.6, 370.6, 0.2],
      ['desk', 1012.6, 370.2, 0],
      ['candles', 1013.8, 373.4, 0, { lit: true }],
      ['corpseCloth', 1010.4, 373, 1.4],
      ['tendon', 1018.6, 361.6, 0.4],
      ['tendon', 1025.6, 367, 2.2],
      ['fleshMound', 1025.4, 361.8, 0.4],
      ['bones', 1019.4, 367.4, 0.6],
      ['bloodCrystal', 1025.8, 364.2, 0, { lit: true }],
      ['brazier', 1018.8, 366, 0, { lit: true }],
    ])
    s.put('bellGreat', 1022, 364, { when: '!bellDown' })
    s.put('bellGreatFallen', 1022, 364, { when: 'bellDown' })
    s.put('travelPack', 1011.7, 370.7, { turn: 0.5 })
    s.store('ringer', '鐘撞きの荷', s.at(1012.6, 370.2), {
      fixed: ['tallow*2', 'bread', 'bandage*2'],
      reach: 1.6,
    })
    s.post('ropes', 'sign', '綱の札', s.at(1022, 377.4), {
      text: '「上の留め金の綱だけは切るな。鐘が落ちれば、下の者が死ぬ」。下の者、の字だけ新しい。',
      reach: 1.8,
    })
    s.post('nights', 'sign', '寝床の壁', s.at(1011, 371.8), {
      text: '「昨夜も、床が傾いた。階段を下りて戸を開けると、外が市場だった」。',
      reach: 1.6,
    })
    s.post('cut', 'act', '大鐘の綱', s.at(1024, 364.6), {
      reach: 1.8,
      when: '!bellDown',
      data: {
        verb: '大鐘の綱を切る',
        time: 150,
        tool: ['knife', 'sword', 'hatchet', 'saw', 'greataxe'],
        sets: { bellDown: 1 },
        sound: 'crash',
        loud: 30,
        say: '鐘が床を割って落ちた。塔のどこかで、太い息が一つ抜けた',
      },
    })
    // 歩いている間は戸が閉まらず、外の地面が流れていく。
    s.post('leap', 'act', '揺れる戸口', s.at(1012, 385.6), {
      reach: 1.7,
      when: '!knellSits',
      data: { verb: '揺れる戸口から飛び降りる', time: 20, sets: { knellLeap: 1 }, again: true },
    })
    s.seat('belfry/hand', 'hand', s.at(1020.4, 379.6))
    s.seat('belfry/hand2', 'hand', s.at(1023, 377.8))
    s.seat('belfry/ringer', 'crawler', { ...s.at(1013.4, 372), turn: 2 }, { mood: 'hidden' })
    s.seat('belfry/flies', 'flies', s.at(1010.6, 372.8))
    s.seat('belfry/harpy', 'harpy', { ...s.at(1019.8, 362.4), turn: 1 })
  })
}
// 踏み抜かれた後の町。塞がる路地と、新しく通れる所が一組になる。
export function crushed(s: Site) {
  s.during('crush1', () => {
    things(s, [
      ['houseCrushed', 943, 385.2, 0.1],
      ['rubbleLane', 941.4, 377, quarter],
      ['scree', 947.4, 382.4, 0.4],
      ['joist', 948.6, 380.6, 0.8],
      ['potShards', 946.4, 381, 0.2],
    ])
    s.put('moneyTable', 943.4, 389.8, { turn: 0.4 })
    s.store('changer', '潰れた両替台', s.at(943.4, 389.8), { fixed: ['coin*18', 'ring'], reach: 2 })
  })
  s.during('crush2', () => {
    things(s, [
      ['houseCrushed', 1012, 384.8, -0.1],
      ['rubbleLane', 1000.6, 385.4, 0.1],
      ['scree', 1007.4, 381, 0.7],
      ['joist', 1016.6, 381.6, 2.1],
    ])
    s.put('luteCase', 1012, 389.8, { turn: 0.5 })
    s.store('player', '割れた楽器箱', s.at(1012, 389.8), {
      fixed: ['candle*2', 'coin*12', 'rope'],
      reach: 2,
    })
  })
  s.during('!crush3', () => {
    s.put('cityWall', 1035.57, 370.97, { turn: -1.425 })
  })
  s.during('crush3', () => {
    things(s, [
      ['houseCrushed', 1027.6, 371, quarter],
      ['scree', 1034, 372, 0.4],
      ['scree', 1036.4, 375.6, 1.4],
      ['rockA', 1033.8, 376.6, 0.3],
    ])
    s.post('breach', 'sign', '崩れた城壁', s.at(1033.6, 373.8), {
      text: '壁が外へ倒れている。石の一つに、指の幅の溝が四本、深く残っている。',
      reach: 2,
    })
  })
}
