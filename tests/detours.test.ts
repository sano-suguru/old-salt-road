import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { distance, pos, type Job, type Land, type Pos } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { human } from '../src/game/strikes'
import { reach, choices } from '../src/ui/interact'
import { generateWithSurvey } from '../src/world/land'
import { blocked, nearby } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { steer, towns, type Point, type Walk } from './townBypasses'
import { encounters, passed, across, register, type Site } from './encounterSites'

// OSR_DETOUR=1 nice -n 12 pnpm test tests/detours.test.ts --maxWorkers=1
// OSR_DETOUR=return で道路28区間の進行方向を反転する。
const returning = process.env.OSR_DETOUR === 'return'
// 08B・26 C04・27。区間ごとに出発地点と作中時刻を指定する。敵・天候・装備は
// 生成直後のまま。プレイヤーを動かすのは30Hzの入力と実際の階段の操作だけ。
const paths: Walk[] = [
  {
    name: '石橋村・水を飲んで農家へ',
    hour: 14,
    start: [510, 1510],
    route: [[507.5, 1509], '井戸', [511, 1506.6], '戸', [511, 1501]],
    foes: [],
  },
  {
    name: '納屋の荷車を北へ回り、倒れた荷車は横道から石橋へ',
    hour: 14,
    start: [518, 1510],
    route: [
      [524, 1508],
      [532, 1513],
      [552, 1513],
      [558, 1511],
      [568, 1511],
    ],
    foes: ['D-dead0', 'D-dead20', 'D-dead21', 'D-dead22'],
  },
  {
    name: '墓地の南・開いた墓と人型を石塀の陰から回る',
    hour: 14,
    start: [578, 1486],
    route: [
      [580, 1490],
      [596, 1490],
      [601, 1492],
    ],
    foes: ['m1', 'D-dead2', 'D-dead3'],
  },
  {
    name: '正門から納骨堂の南回廊・裏庭へ',
    hour: 14,
    start: [588, 1511],
    route: [
      [588, 1507],
      '戸',
      [588, 1498],
      [585, 1497],
      '下る',
      [585, 1503],
      [604, 1503],
      [604, 1488],
      [603, 1488],
      '横木',
      '上る',
      [603, 1492],
    ],
    foes: ['m3', 'D-dead23'],
  },
  {
    name: '夜の猟師宅・炭窯北側の林縁',
    hour: 20,
    start: [474, 459],
    route: [
      [462, 459],
      [444.5, 459],
    ],
    foes: ['m10', 'm7', 'm8'],
  },
  {
    name: '上流の浅瀬を避けて丸木橋へ',
    hour: 14,
    start: [453, 477],
    route: [
      [444.5, 474],
      [444.5, 468],
      [434, 468],
      [434, 477],
    ],
    foes: ['m11'],
  },
  {
    name: '北塔の南を抜けて峠へ',
    hour: 15,
    start: [1474, 365],
    route: [
      [1480, 363],
      [1506, 363],
    ],
    foes: ['m12'],
  },
  {
    name: '閉じた城門・地下牢から排水路へ',
    hour: 15,
    start: [1479, 386],
    route: [
      [1471, 391],
      [1469, 393],
      [1461, 393],
      [1461, 383.8],
      [1466, 383],
      '下る',
      [1460, 385.5],
      [1466, 386],
      [1469, 384.2],
      [1469, 381.7],
      [1475, 382],
      [1477, 383],
      '上る',
      [1485, 405],
    ],
    foes: ['m9', 'B-dead30'],
  },
  {
    name: 'ふいご稼働中の坑口・遮蔽板の北',
    hour: 10,
    start: [2498, 515],
    route: [
      [2504, 512],
      [2516, 512],
      [2524, 515],
    ],
    foes: ['m15'],
  },
  {
    name: '夜の炉屋・柱沿いに斜坑へ',
    hour: 20,
    start: [2523, 515],
    route: [
      [2516, 518],
      [2504, 518],
      [2504, 515],
    ],
    foes: ['m15'],
  },
  {
    name: '夜の西門・軍馬の南を庇へ',
    hour: 20,
    start: [1446, 1533],
    route: [
      [1459, 1532.8],
      [1462, 1533.6],
      [1476, 1533.6],
    ],
    foes: ['m2', 'm13'],
  },
  {
    name: '夜の荷揚げ場・倉と石柱の間',
    hour: 20,
    start: [1550, 1611],
    route: [
      [1556, 1610.4],
      [1577, 1610.4],
    ],
    foes: ['m14'],
  },
  {
    name: '夜の葦原・三つの入り江を堤伝いに',
    hour: 20,
    start: [2489, 1606],
    route: [[2561, 1606]],
    foes: ['m4', 'm5', 'm6', 'm16'],
  },
]

function caches(land: Land): Walk[] {
  const routes: Walk[] = []
  for (const b of land.props) {
    if (!b.id.startsWith('road-') || !b.id.endsWith('-chest')) continue
    const trace = land.props.find((p) => p.id === b.id.replace(/chest$/, 'trace'))!
    const foes = land.actors.filter((a) => human(a) && distance(a, trace) < 7).map((a) => a.id)
    expect(foes.length).toBeGreaterThanOrEqual(1)
    expect(foes.length).toBeLessThanOrEqual(3)
    // 木箱の反対側の路肩を使う。小径に見張りがいれば、狭い切れ目を避けて柵の外から回る。
    const x = Math.cos(trace.angle!),
      y = Math.sin(trace.angle!)
    const side = Math.sign((b.x - trace.x) * y - (b.y - trace.y) * x)
    const edge = (d: number, away = 0.8): Point => [
      trace.x + x * d - y * side * away,
      trace.y + y * d + x * side * away,
    ]
    const cut = b.id.endsWith('-cut-chest') && blocked(land, trace, 0.9)
    const out = returning ? -1 : 1
    const route = cut
      ? [edge(-4 * out, 4.35), edge(4 * out, 4.35), edge(10 * out)]
      : [edge(10 * out)]
    routes.push({ name: b.id, hour: 14, start: edge(-10 * out), route, foes })
  }
  expect(routes).toHaveLength(14)
  const guards = routes.flatMap((r) => r.foes)
  expect(guards).toHaveLength(28)
  expect(new Set(guards).size).toBe(28)
  return routes
}

function pass(land: Land, job: Job, path: Walk, sites: Site[], keys: boolean) {
  const g = start(structuredClone(land), 518, job)
  const p = g.player
  Object.assign(p, at(...path.start))
  g.time = path.hour * 3600
  const label = job + ' ' + path.name
  const enemies = g.actors.filter((a) => human(a) || a.id.startsWith('m'))
  const foes = path.foes.map((id) => enemies.find((a) => a.id === id)!)
  const knight = foes.find((a) => a.id === 'm9')
  const gate = knight && g.props.find((b) => b.kind === 'door' && b.name === '城門')
  if (knight) expect(gate?.barred).toBeTruthy()
  if (path.foes.includes('D-dead22')) {
    const wreck = g.props.find((b) => b.name === '倒れた荷車')!
    const watch = foes.slice(1)
    expect(watch.map((a) => a.name)).toEqual(['歩く死者', '歩く死者', '元衛兵'])
    for (const a of watch) expect(distance(wreck, a)).toBeLessThanOrEqual(9)
  }
  if (path.foes.includes('m1')) {
    const pit = g.props.find((b) => b.kind === 'grave' && b.open)!
    const ghoul = foes[0]!
    expect(distance(pit, ghoul)).toBeLessThanOrEqual(4)
    for (const a of foes.slice(1)) {
      expect(human(a)).toBe(true)
      expect(distance(ghoul, a)).toBeLessThanOrEqual(12)
    }
  }
  const nearest = new Map<string, number>()
  const dry = path.foes.includes('m16')
  const near = new Map<string, number>()
  const track: Pos[] = []
  const through: string[] = []
  function endFloor() {
    through.push(...passed(sites, track, near))
    for (const [id, d] of near) nearest.set(id, Math.min(d, nearest.get(id) ?? Infinity))
    track.length = 0
    near.clear()
  }
  function wait(n: number) {
    for (let i = 0; i < n; i++) {
      step(g, { x: 0, y: 0, aim: pos(p), run: false, attack: false, guard: false, push: false })
      if (!p.hp) fail('死亡')
    }
  }
  let entered: Pos | undefined
  let steps = 0,
    metres = 0
  function fail(reason: string): never {
    throw Error(
      label +
        reason +
        JSON.stringify({
          p: pos(p),
          hp: p.hp,
          tick: g.tick,
          notice: g.notice,
          actors: g.actors.filter((a) => distance(p, a) < 3).map((a) => [a.name, a.x, a.y]),
          props: nearby(g, p, 1).map((a) => a.name),
        }),
    )
  }
  if (blocked(g, p) || g.actors.some((a) => distance(a, p) < 0.55 && !a.z))
    fail('出発点が塞がっている')
  for (const move of path.route) {
    if (typeof move === 'object' && 'wait' in move) {
      wait(move.wait)
      continue
    }
    if (typeof move === 'string') {
      const bar = move === '横木' ? '搬入口の横木' : move === '地下倉の横木' ? move : undefined
      const kind = move === '戸' ? 'door' : move === '井戸' ? 'well' : bar ? 'facility' : 'stairs'
      const action =
        move === '戸'
          ? '戸を開ける'
          : move === '井戸'
            ? 'その場で水を飲む'
            : bar
              ? '横木を抜く'
              : '通り抜ける'
      const b = reach(g).find((a) => 'kind' in a && a.kind === kind && (!bar || a.name === bar))
      if (!b || !('kind' in b)) fail('手が届かない ' + move)
      const pick = choices(g, b, () => {}).find((c) => c.name.includes(action))
      if (!pick) fail('選択肢がない ' + action)
      pick.start()
      if (move === '井戸') expect(p.water).toBeGreaterThan(65)
      if (move === '地下倉の横木') wait(90)
      if (bar || move === '戸') expect(b.open, label).toBe(true)
      if (move === '下る' || move === '上る') {
        expect(p.floor).toBe(move === '下る' ? -1 : 0)
        endFloor()
        if (move === '下る') entered = pos(b)
        else expect(distance(entered!, p), label).toBeGreaterThan(5)
        steps++
      }
      continue
    }
    const dest = at(...move, p.floor)
    // 従来の27区間は入力を保つ。追加分は各視点の8方向へ丸める。
    const towards = keys ? steer(p, dest) : () => ({ x: dest.x - p.x, y: dest.y - p.y })
    const limit = g.tick + Math.ceil(distance(p, dest) * 18) + 30
    while (distance(p, dest) > 0.09) {
      if (g.tick >= limit) fail('進めない ' + move.join(','))
      const before = pos(p)
      step(g, {
        ...towards(),
        aim: dest,
        // 羽音で死者が中庭へ出るのを待ち、番所の真南から走って西端へ回り込む。
        run: !knight || p.floor < 0 || p.x <= 1466 || p.y < 386,
        attack: false,
        push: false,
        guard: false,
      })
      if (!p.hp) fail('死亡')
      if (knight?.combat?.quarry === p.id) fail('黒騎士に追われた')
      if (gate && (gate.open || !gate.barred)) fail('城門が開いた')
      if (dry && water(p.x, p.y, g.template, g.generatorVersion)) fail('入水')
      metres += distance(before, p)
      track.push(pos(p))
      for (const a of enemies) {
        if (Math.abs(a.x - p.x) > 14 || Math.abs(a.y - p.y) > 14 || !a.combat) continue
        const d = distance(p, a)
        if (d <= 14 && d < (near.get(a.id) ?? Infinity)) near.set(a.id, d)
      }
    }
  }
  endFloor()
  expect(steps, label).toBe(path.route.includes('下る') ? 2 : 0)
  expect(p.floor, label).toBe(0)
  expect(metres, label).toBeGreaterThan(8)
  for (const a of foes) {
    expect(nearest.get(a.id), label + a.id).toBeLessThanOrEqual(14)
    expect(a.combat, label + a.id).toBeDefined()
  }
  expect(
    enemies.filter((a) => !a.hp).map((a) => a.id),
    label,
  ).toEqual([])
  return {
    job,
    site: path.name,
    keys,
    through,
    hour: path.hour,
    metres: Number(metres.toFixed(2)),
    ticks: g.tick,
    hp: p.hp,
    nearest: Object.fromEntries([...nearest].map(([id, d]) => [id, Number(d.toFixed(2))])),
  }
}

it('27　片側からの接近、引き返し、階や距離が離れた2回の接近を通過判定から除外する', () => {
  const origin = at(0, 0)
  const west = at(-5, 8),
    east = at(5, 8)
  expect(across([west, at(0, 8), east], origin, 10)).toBe(true)
  expect(across([east, at(0, 8), west], origin, 10)).toBe(true)
  expect(across([west, at(1, 8)], origin)).toBe(false)
  expect(across([west, east, west], origin)).toBe(false)
  expect(across([west, at(0, 8, -1), east], origin)).toBe(false)
  expect(across([west, at(0, 15), east], origin)).toBe(false)
  expect(across([at(11, -6), at(11, 6)], origin, 10)).toBe(false)
})

it.runIf(process.env.OSR_DETOUR === '1' || returning)(
  '27　4クラスで全遭遇地点を敵を倒さずに通過できることを確認する',
  () => {
    const { land, groups, facilities, history } = generateWithSurvey(518)
    expect(history.rejected).toEqual([])
    const { sites, verges } = encounters(land, groups, facilities, returning)
    const routes = [...paths, ...caches(land)]
    expect(routes).toHaveLength(27)
    const initial = new Set(routes.map((r) => r.name))
    const ids = new Set(routes.flatMap((r) => r.foes))
    routes.push(...verges, ...towns)
    expect(new Set(routes.map((r) => r.name)).size).toBe(routes.length)
    expect(land.actors.filter((a) => a.id.startsWith('m') && ids.has(a.id))).toHaveLength(16)
    expect(
      new Set(land.actors.filter((a) => ids.has(a.id) && human(a)).map((a) => a.name)).size,
    ).toBe(4)
    const output = returning ? 'coverage/detours-return' : 'coverage/detours'
    mkdirSync(output, { recursive: true })
    writeFileSync(output + '/sites.json', JSON.stringify(register(sites), null, 2))
    const startTime = process.threadCpuUsage()
    for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
      const errors: string[] = []
      const rows = []
      for (const route of routes)
        try {
          rows.push(pass(land, job, route, sites, !initial.has(route.name)))
        } catch (error) {
          errors.push(String(error))
        }
      const reached = new Set(rows.flatMap((r) => r.through))
      const prior = new Set(rows.filter((r) => !r.keys).flatMap((r) => r.through))
      const missed = sites.filter((s) => !reached.has(s.name))
      for (const s of missed)
        errors.push('未通過 ' + s.name + ' ' + s.members.map((a) => a.id).join(' '))
      console.log(job, '従来', prior.size, '→', reached.size, '/', sites.length, '地点')
      writeFileSync(
        output + '/' + job + '.json',
        JSON.stringify({ seed: 518, version: land.generatorVersion, rows, errors }, null, 2),
      )
      const elapsed = process.threadCpuUsage(startTime)
      console.log(
        job,
        rows.length,
        '区間',
        rows.reduce((t, r) => t + r.ticks, 0),
        'tick',
        '最低体力',
        Math.min(...rows.map((r) => r.hp)),
        '累計スレッドCPU秒',
        ((elapsed.user + elapsed.system) / 1e6).toFixed(2),
      )
      expect(errors).toEqual([])
      expect(rows).toHaveLength(routes.length)
      expect(new Set(rows.flatMap((r) => Object.keys(r.nearest))).size).toBe(312)
    }
  },
  600000,
)
