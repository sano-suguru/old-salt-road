import type { ClassId } from '../../sim/state.ts'
import { things } from '../lay/outside.ts'
import type { Site } from '../site.ts'

// クラスごとの知識で通れる近道。どの近道にも、誰でも通れる別の道がある。
const why: Record<ClassId, string> = {
  knight: '騎士団の印がある。開け方は、団の者しか知らない',
  headsman: '役人の鍵穴だ。合う鍵を持っていない',
  hunter: '獣が分けた跡がある。どこへ続くか読めない',
  robber: '石の縁に、鉤の傷がある。登り方が分からない',
}
const quarter = Math.PI / 2
type End = readonly [layer: string, x: number, y: number, turn: number]
type Way = {
  id: string
  cls: ClassId
  name: string
  a: End
  b: End
  puts?: Parameters<typeof things>[1]
}
const ways: Readonly<Record<string, readonly Way[]>> = {
  field: [
    {
      id: 'order',
      cls: 'knight',
      name: '騎士団の墓の戸',
      a: ['', 565.4, 793.2, 0],
      b: ['field-ossuary', 548.2, 795.6, 0],
      puts: [
        ['cellarDoor', 566.8, 793.2, 0],
        ['graveMark', 567, 791.6, 0.1],
        ['bannerTorn', 564, 791.4, 0.3],
      ],
    },
    {
      id: 'toll',
      cls: 'headsman',
      name: '関所の役人の口',
      a: ['', 493, 599.6, 2],
      b: ['', 484.2, 609.4, 2],
      puts: [['milestone', 493.4, 598, 0.3]],
    },
  ],
  marsh: [
    {
      id: 'trail',
      cls: 'hunter',
      name: '葦の中の獣道',
      a: ['', 740, 596.6, 0.3],
      b: ['', 790.6, 599.4, -0.4],
      puts: [
        ['bones', 741.4, 597.4, 0.4],
        ['tallGrass', 741.6, 596, 0.2],
        ['bones', 789.4, 598.4, 1.2],
      ],
    },
  ],
  mine: [
    {
      id: 'chute',
      cls: 'robber',
      name: '石を捨てる穴',
      a: ['', 1048.8, 517.8, quarter],
      b: ['mine-deep', 1057.4, 511.6, 0],
      puts: [
        ['cellarDoor', 1049.6, 518.8, 0.2],
        ['chainPost', 1050.4, 516.6, 0],
        ['ropeCoil', 1047.8, 516.8, 0],
      ],
    },
  ],
  city: [
    {
      id: 'wall',
      cls: 'robber',
      name: '城壁の鉤の跡',
      a: ['', 898.4, 350, 0],
      b: ['', 905.4, 350, 0],
      puts: [
        ['ropeCoil', 899.2, 351.2, 0],
        ['scree', 898.6, 348.6, 0.4],
      ],
    },
    {
      id: 'postern',
      cls: 'headsman',
      name: '遺体を運ぶ役人の戸',
      a: ['', 977, 305.6, quarter],
      b: ['', 977, 310.2, quarter],
      puts: [
        ['doorIron', 977, 306.5, Math.PI + 0.09],
        ['doorIron', 977, 309.3, 0.09],
        ['bier', 979, 302.2, 0.3],
        ['chopBlock', 975.2, 302.6, 0],
        // 外側の戸は城壁の陰で見えない。陰にならない所へ、灯りと運び残した遺体を置く。
        ['lanternPost', 978.8, 295.4, 0, { lit: true }],
        ['corpseCloth', 976.4, 296, 0.3],
        ['corpseCloth', 976.9, 297.5, 0.2],
        ['stainB', 977, 299.6, 1.4],
        ['stainB', 977.2, 301.4, 1.7],
      ],
    },
  ],
  forest: [
    {
      id: 'trail',
      cls: 'hunter',
      name: '鹿の通り道',
      a: ['', 1262, 424.6, -1],
      b: ['', 1290, 346.6, -1.2],
      puts: [
        ['bones', 1262.8, 423, 0.4],
        ['fern', 1260.8, 423.4, 0],
        ['fern', 1291.4, 347.4, 0],
      ],
    },
  ],
  fortress: [
    {
      id: 'order',
      cls: 'knight',
      name: '騎士団の通用口',
      a: ['', 1152.6, 188, 0],
      b: ['', 1158, 188, 0],
      puts: [
        ['bannerTorn', 1151.6, 186.6, 0.2],
        ['doorIron', 1153.6, 187.5, quarter],
        ['doorIron', 1156.9, 188.5, -quarter],
      ],
    },
  ],
}
export function known(s: Site) {
  const at = ([layer, x, y, turn]: End) => {
    const n = layer ? s.survey.caves.findIndex((c) => c.plan.id === layer) + 1 : 0
    return { layer: n, x, y, z: s.ground(x, y, n), turn }
  }
  for (const w of ways[s.region] ?? []) {
    s.pass(`known/${w.id}`, w.name, at(w.a), at(w.b), { cls: w.cls, why: why[w.cls] })
    if (w.puts) things(s, w.puts)
  }
}
