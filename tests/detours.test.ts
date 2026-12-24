import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { distance, pos, type Game, type Job, type Land, type Pos } from '../src/game/model'
import { human } from '../src/game/strikes'
import { generateWithSurvey } from '../src/world/land'
import { blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { across, encounters, passed, register, type Site } from './encounterSites'
import { start } from './journey'
import { traveller } from './traveller'

// OSR_DETOUR=1 pnpm test tests/detours.test.ts --maxWorkers=1
// OSR_DETOUR=return で進む向きを反転する。
const returning = process.env.OSR_DETOUR === 'return'
// 夜に動く怪物は、動いている時刻に通る。
const nocturnal = new Set([
  '人狼',
  '首のない軍馬',
  '食屍鬼',
  '溺死者',
  '水馬',
  '死んだ猟犬',
  '鬼火',
  'ガーゴイル',
])
const hourOf = (s: Site) => (s.members.some((a) => nocturnal.has(a.name)) ? 20 : 14)

type Crossing = { from: Pos; to: Pos; gap: number }
// 群れの両側にある、立てる所の組。敵から離れて通れる順に試す。
function crossings(land: Land, site: Site): Crossing[] {
  const n = site.members.length
  const floor = site.members[0]!.floor
  const mid =
    site.center ??
    at(
      site.members.reduce((t, a) => t + a.x, 0) / n,
      site.members.reduce((t, a) => t + a.y, 0) / n,
      floor,
    )
  const found: Crossing[] = []
  for (let i = 0; i < 8; i++)
    for (const side of [10, 8, 6, 4, 2, 0, -2, -4, -6, -8, -10])
      for (const r of [15, 12, 9, 6]) {
        const a = ((returning ? i + 8 : i) * Math.PI) / 8
        const end = (d: number) =>
          at(
            mid.x + d * Math.cos(a) - side * Math.sin(a),
            mid.y + d * Math.sin(a) + side * Math.cos(a),
            floor,
          )
        const from = end(-r),
          to = end(r)
        if ([from, to].some((q) => blocked(land, q, 0.5) || inside(land, q))) continue
        const gap = Math.min(
          ...[-r, -r / 2, 0, r / 2, r].flatMap((d) => site.members.map((m) => distance(m, end(d)))),
        )
        if (gap > 2) found.push({ from, to, gap })
      }
  return found.toSorted((p, q) => q.gap - p.gap)
}

function cross(land: Land, job: Job, site: Site, path: Crossing) {
  const g = start(structuredClone(land), 518, job)
  Object.assign(g.player, path.from)
  g.time = hourOf(site) * 3600
  const enemies = g.actors.filter((a) => human(a) || /^m\d+$/.test(a.id))
  if (g.actors.some((a) => a.hp > 0 && !a.z && distance(a, g.player) < 1)) return '出発点が近い'
  const near = new Map<string, number>()
  const alive = enemies.filter((a) => a.hp > 0)
  const track: Pos[] = [pos(g.player)]
  let ticks = 0
  const t = traveller(
    g,
    (world: Game) => {
      ticks++
      track.push(pos(world.player))
      for (const a of enemies) {
        const d = distance(world.player, a)
        if (d <= 14 && d < (near.get(a.id) ?? Infinity)) near.set(a.id, d)
      }
    },
    true,
  )
  // 歩き出す前に、道筋が地点を通り過ぎることを確かめる。
  const plan = [pos(g.player), ...(t.route(path.to, 0.5) ?? [])]
  const reach = new Map(
    site.members.flatMap((a) => (plan.some((q) => distance(q, a) <= 14) ? [[a.id, 0]] : [])),
  )
  if (!passed([site], plan, reach).length) return '道がない'
  try {
    t.sneak(() => t.walk(path.to, 0.5))
  } catch (error) {
    return String(error).slice(0, 160)
  }
  if (!passed([site], track, near).length) return '通り過ぎていない'
  const fallen = alive.filter((a) => !a.hp)
  if (fallen.length) return '倒れた ' + fallen.map((a) => a.id).join(' ')
  return { job, site: site.name, ticks, metres: Math.round(t.metres), hp: Math.round(g.player.hp) }
}

it('片側からの接近、引き返し、階や距離が離れた2回の接近を通過判定から除外する', () => {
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

it.runIf(!!process.env.OSR_DETOUR)(
  '4クラスで全遭遇地点を敵を倒さずに通過できることを確認する',
  () => {
    const { land, groups, facilities, history } = generateWithSurvey(518)
    expect(history.rejected).toEqual([])
    const sites = encounters(land, groups, facilities)
    const output = returning ? 'coverage/detours-return' : 'coverage/detours'
    mkdirSync(output, { recursive: true })
    writeFileSync(output + '/sites.json', JSON.stringify(register(sites), null, 2))
    const errors: string[] = []
    const paths = new Map(sites.map((s) => [s, crossings(land, s)]))
    for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
      const rows = []
      for (const site of sites) {
        const tried: string[] = []
        for (const path of paths.get(site)!) {
          const result = cross(land, job, site, path)
          if (typeof result === 'string') {
            tried.push(result)
            continue
          }
          rows.push({ ...result, tries: tried.length + 1 })
          // 次の職では、通れた道から先に試す。
          paths.set(site, [path, ...paths.get(site)!.filter((p) => p !== path)])
          break
        }
        if (rows.at(-1)?.site !== site.name)
          errors.push(job + ' ' + site.name + ' ' + [...new Set(tried)].join(' / '))
      }
      writeFileSync(output + '/' + job + '.json', JSON.stringify(rows, null, 2))
      console.log(
        job,
        rows.length + '/' + sites.length + ' 地点',
        '一度で通過 ' + rows.filter((r) => r.tries === 1).length,
        '最低体力 ' + Math.min(...rows.map((r) => r.hp)),
      )
    }
    writeFileSync(output + '/errors.json', JSON.stringify(errors, null, 2))
    expect(errors).toEqual([])
  },
  3_600_000,
)
