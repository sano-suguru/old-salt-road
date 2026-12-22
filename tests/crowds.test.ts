import { crc32 } from 'node:zlib'
import { active } from '../src/game/activity'
import { FrameClock } from '../src/view/motion'
import { compose } from '../src/view/scene'
import { expect, test } from 'vitest'
import { places } from '../e2e/places'
import { advance, crowd } from '../e2e/crowds'
import { valley518 } from './valleyFixture'
import { start, step } from '../src/game/simulation'
import { blocked, inside } from '../src/world/space'
import { parse } from '../src/save/check'
import { pos } from '../src/game/model'

type Scene = ReturnType<typeof crowd>
function still({ g }: Scene) {
  return { x: 0, y: 0, guard: false, push: false, attack: false, run: false, aim: pos(g.player) }
}

for (const place of ['village', 'chapel', 'siege', 'woods', 'fort', 'town'] as const) {
  test('負荷配置の事前点検 ' + place, () => {
    const g = start(valley518(), 518, '従士')
    const scene = crowd(g, place)
    expect(scene.visitors.length).toBe(places[place][2])
    expect(blocked(g, g.player)).toBe(false)
    expect(scene.visitors.every((a) => !inside(g, a) && !blocked(g, a))).toBe(true)
    const idle = still(scene)
    for (let i = 0; i < Number(process.env.OSR_FRAMES ?? 2); i++) {
      advance(scene)
      step(g, idle)
      if (g.player.hp > 100) throw Error('回復上限 ' + g.tick)
      if (!g.player.hp) throw Error('死亡 ' + g.tick)
    }
    expect(parse(JSON.stringify(g)).actors.length).toBe(g.actors.length)
  })
}

// 林での摂食、砦と町の最初の降下・接触を照合。補間率も変えて描画は抜き取る。
function replay(initial: Scene, fps: number, low: boolean) {
  const scene = structuredClone(initial)
  const { g, place } = scene
  const idle = still(scene)
  const doors = g.props.filter((b) => b.kind === 'door')
  const clock = new FrameClock()
  clock.reset(0)
  const draw = compose(() => {})
  // 人型の足場を分けると、トロールが二体を同時に払えずもう一度振る。
  // 林でもその攻撃と魚を取るまでの4秒を同じ入力で再生する。
  const seconds = 4
  let meal: number | undefined
  const states: number[] = []
  const phases = new Set<string>()
  const hits: number[] = []
  for (let i = 1; i <= fps * seconds; i++) {
    for (let steps = clock.advance((i * 1000) / fps); steps > 0; steps--) {
      advance(scene)
      step(g, idle)
      if (scene.fish?.items[0]?.count === 2 && meal === undefined) {
        meal = g.tick
        expect(scene.beasts.find((a) => a.name === 'トロール')?.combat?.feast).toBe(240)
      }
      const hit = g.actors.filter((a) => a.hit === 6).map((a) => a.id)
      if (g.player.hit === 6) hit.push(g.player.id)
      if (hit.length) hits.push(g.tick)
      for (const a of scene.beasts) if (a.combat?.flight) phases.add(a.combat.flight.phase)
      states.push(
        crc32(
          JSON.stringify([
            g.tick,
            hit,
            g.actors
              .filter((a) => a.windup || a.combat?.dash)
              .map((a) => [
                a.id,
                a.combat?.quarry,
                a.combat?.victim,
                a.target,
                a.combat?.flight?.hits,
              ]),
            g.actors.filter((a) => a.hp && !active(a, g.player, g.noises)).map((a) => a.id),
            doors.map((d) => [d.id, d.hp, d.open]),
            scene.fish?.items[0]?.count,
          ]),
        ),
      )
    }
    if ((i - 1) % (fps / 2) === 0)
      draw(g, { ...pos(g.player), k: 16, angle: 30, alpha: clock.alpha, low })
  }
  expect(g.tick).toBe(initial.g.tick + seconds * 30)
  if (place === 'woods') {
    expect(scene.fish?.items[0]?.count).toBe(2)
    expect(scene.beasts.some((a) => a.combat?.feast)).toBe(true)
  } else {
    expect(phases.has('warn') && phases.has('dive')).toBe(true)
    expect(hits.length).toBeGreaterThan(0)
  }
  return { states, hits, meal }
}

test.each(['woods', 'fort', 'town'] as const)(
  '22A %s　30・60・120fpsで標的・命中・戸・魚・休止IDが同じ',
  (place) => {
    const initial = crowd(start(valley518(), 518, '従士'), place)
    // 魚を食べる直前まで15秒の予熱は一度で済ませる。
    if (place === 'woods') {
      const idle = still(initial)
      let hit = false
      for (let i = 0; i < 450; i++) {
        advance(initial)
        step(initial.g, idle)
        if (initial.g.player.hit || initial.g.actors.some((a) => a.hit)) hit = true
      }
      expect(hit).toBe(true)
      expect(initial.fish?.items[0]?.count).toBe(3)
    }
    const baseline = replay(initial, 30, false)
    expect(replay(initial, 60, true)).toEqual(baseline)
    expect(replay(initial, 120, false)).toEqual(baseline)
  },
)
