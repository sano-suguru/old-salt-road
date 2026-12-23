import { type Game, pos } from '../src/game/model'
import { start } from '../src/game/simulation'
import { make } from '../src/world/generation'
import { settings } from '../src/ui/settings'
import { advance, crowd } from './crowds'
import { known } from './places'
import { gpuTime } from './gpu-time'
import { load } from '../src/game/limits'
import { submissions } from './submissions'
import { meter } from './meter'

function stats(values: number[]) {
  if (!values.length) throw Error('計測試料なし')
  const all = values.toSorted((a, b) => a - b)
  const p = (n: number) => all[Math.ceil(all.length * n) - 1]!
  return {
    n: values.length,
    mean: values.reduce((a, b) => a + b) / values.length,
    p95: p(0.95),
    p99: p(0.99),
    slow: values.filter((v) => v > 50).length,
  }
}
export async function measure(
  gl: WebGL2RenderingContext,
  enter: (g: Game, slot: number) => void,
  pause: () => void,
) {
  const q = new URLSearchParams(location.search)
  const place = q.get('place')
  if (!known(place)) throw Error('場面が不明です')
  const warm = Number(q.get('warm')) * 1000,
    duration = Number(q.get('seconds')) * 1000
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '取得不可'
  const samples: number[] = []
  const levels = [0, 0, 0, 0]
  const g = start(await make(1, 518), 518, '従士')
  settings.low = q.has('low')
  settings.hints = false
  const scene = crowd(g, place)
  const origin = pos(g.player)
  meter.advance = () => {
    if (place === 'village' && g.tick % 45 === 0) {
      const right = g.tick % 90 === 0
      for (const code of ['KeyD', 'KeyA'])
        window.dispatchEvent(
          new KeyboardEvent((code === 'KeyD') === right ? 'keydown' : 'keyup', { code }),
        )
    }
    advance(scene)
  }
  const wyvern = scene.beasts.find((a) => a.name === 'ワイバーン')
  const troll = scene.beasts.find((a) => a.name === 'トロール')
  const wolf = scene.beasts.find((a) => a.name === '人狼')
  const dog = scene.beasts.find((a) => a.name === '死んだ猟犬')
  const submitted = submissions(scene)
  const actions = { warn: 0, dive: 0, feast: 0, hunt: 0 }
  let first = 0,
    last = 0,
    began = 0
  const gpu = gpuTime(gl)
  const traffic = { maxSight: 0, maxNodes: 0, sightDeferred: 0, pathsDeferred: 0 }
  meter.begin = () => {
    // 予熱中の一枚や前フレームの提出で、以降の欠落を見逃さない。
    submitted.begin()
    if (began) gpu?.start()
  }
  meter.afterTick = () => {
    if (!began) return
    if (wyvern?.combat?.flight?.phase === 'warn') actions.warn++
    if (wyvern?.combat?.flight?.phase === 'dive') actions.dive++
    if (troll?.combat?.feast) actions.feast++
    if (wolf && dog?.combat?.quarry === wolf.id) actions.hunt++
    const count = load(g)
    traffic.maxSight = Math.max(traffic.maxSight, count.sight)
    traffic.maxNodes = Math.max(traffic.maxNodes, count.nodes)
    traffic.pathsDeferred += count.pathsDeferred
    traffic.sightDeferred += count.sightDeferred
  }
  function finish() {
    const times = gpu?.finish()
    const report = {
      place,
      traffic,
      gpu: times?.samples.length ? stats(times.samples) : null,
      gpuMissing: times?.missed ?? null,
      low: settings.low,
      width: innerWidth,
      height: innerHeight,
      renderer,
      warm,
      duration,
      elapsed: last - began,
      frames: stats(samples),
      tick: stats(meter.ticks),
      fight: stats(meter.fight),
      prepare: stats(meter.prepare),
      levels,
      ticks: g.tick,
      broken: scene.broken,
      origin,
      end: pos(g.player),
      ...submitted.result(),
      beasts: scene.beasts.map((a) => a.id),
      actions,
      fish: scene.fish?.items[0]?.count,
      crowd: scene.visitors.length,
      actors: g.actors.length,
      lost: gl.isContextLost(),
      error: gl.getError(),
    }
    meter.begin = () => {}
    meter.afterTick = () => {}
    meter.advance = () => {}
    meter.done = () => {}
    pause()
    Object.assign(window, { report })
  }
  meter.done = (now, level) => {
    gpu?.end()
    if (!first) first = now
    if (now - first < warm) return
    if (!began) {
      began = last = now
      submitted.ready()
      meter.fight.length = meter.ticks.length = meter.prepare.length = 0
      return
    }
    submitted.record()
    levels[settings.low ? 3 : level]!++
    samples.push(now - last)
    last = now
    if (now - began >= duration) finish()
  }
  enter(g, 1)
}
