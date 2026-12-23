// 21〜22A節。変更前後のビルドで入力をそろえ、測定と状態照合を交互に行う。
// docs/acceptance.md の手順で CPU 時間を比較する。描画性能は test:measure で計測する。
import { deepStrictEqual, ok } from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { places, type Place } from '../e2e/places'
import { advance, crowd } from '../e2e/crowds'
import { meter } from '../e2e/meter'
import { respawn, start, step } from '../src/game/simulation'
import { generate } from '../src/world/land'
import type { Land } from '../src/game/model'

const seed = 518
type Trial = Place | '射撃' | '再出発'
export function trial(land: Land, place: Trial) {
  const shoot = place === '射撃'
  const mortal = place === '再出発'
  const scene = crowd(
    start(structuredClone(land), seed, shoot ? '弓兵' : '従士'),
    shoot ? 'town' : mortal ? 'chapel' : place,
  )
  const { g } = scene
  const aim = { x: g.player.x + 12, y: g.player.y, floor: g.player.floor }
  const input = { aim, x: 0, y: 0, run: false, guard: shoot, push: false, attack: false }
  const elapsed: number[] = [],
    cpu: number[] = []
  let shots = 0,
    deaths = 0
  meter.fight.length = 0
  function run(n: number) {
    if (!n) return
    const begin = process.threadCpuUsage()
    for (let i = 0; i < n; i++) {
      const now = performance.now()
      if (!mortal || !g.tick) advance(scene)
      if (mortal && !g.player.hp) {
        deaths++
        respawn(g, '従士')
      }
      input.attack = shoot && g.tick % 40 === 2
      if (place === 'village') input.x = Math.floor(g.tick / 45) % 2 ? -1 : 1
      step(g, input)
      elapsed.push(performance.now() - now)
      if (g.shots.length) shots++
    }
    const duration = process.threadCpuUsage(begin)
    cpu.push((duration.user + duration.system) / 1000 / n)
  }
  return {
    g,
    run,
    clear() {
      elapsed.length = cpu.length = meter.fight.length = 0
    },
    results() {
      if (shoot) ok(shots > 0, '飛翔する矢なし')
      if (mortal) ok(deaths > 0 && g.props.some((p) => p.name === '死亡袋'), '死亡と再出発なし')
      ok(meter.fight.length === elapsed.length, '--mode measure を指定')
      return {
        cpu: distribution(cpu),
        step: distribution(elapsed),
        fight: distribution(meter.fight),
      }
    },
  }
}

function distribution(values: number[]) {
  const order = values.toSorted((a, b) => a - b)
  const at = (q: number) => Number(order[Math.ceil(q * order.length) - 1]!.toFixed(3))
  return {
    mean: Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(3)),
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
  }
}
function hasTrial(value: unknown): value is { trial: typeof trial } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'trial' in value &&
    typeof value.trial === 'function'
  )
}

async function main(path: string) {
  const baseline: unknown = await import(/* @vite-ignore */ pathToFileURL(path).href)
  ok(hasTrial(baseline) && baseline.trial !== trial, '比較元には別にビルドした検査を指定')
  const blocks = Number(process.env.OSR_BLOCKS ?? 10)
  const warmup = Number(process.env.OSR_WARMUP ?? 60)
  const only = process.env.OSR_PLACE
  const list: Trial[] = [
    ...Object.keys(places).filter((name): name is Place => Object.hasOwn(places, name)),
    '射撃',
    '再出発',
  ]
  ok(Number.isSafeInteger(blocks) && blocks > 0 && Number.isSafeInteger(warmup) && warmup >= 0)
  ok(!only || list.some((name) => name === only), '指定した配置なし')
  const land = generate(seed)
  for (const place of list) {
    if (only && only !== place) continue
    const a = baseline.trial(land, place),
      b = trial(land, place)
    a.run(warmup)
    b.run(warmup)
    deepStrictEqual(a.g, b.g)
    a.clear()
    b.clear()
    for (let i = 0; i < blocks; i++) {
      const first = i % 2 ? b : a
      const second = i % 2 ? a : b
      first.run(30)
      second.run(30)
      deepStrictEqual(a.g, b.g)
    }
    ok(a.g.tick === warmup + blocks * 30, '固定更新不足')
    console.log(
      JSON.stringify({
        place,
        tick: a.g.tick,
        checks: blocks + 1,
        before: a.results(),
        after: b.results(),
      }),
    )
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  ok(process.argv[2], '比較元のビルドを指定')
  await main(process.argv[2])
}
