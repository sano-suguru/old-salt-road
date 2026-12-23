import { meter } from '../e2e/meter'
import { submissions } from '../e2e/submissions'
import { mapVersion } from '../src/world/district'
import { covered } from '../src/world/rain'
import { crc32 } from 'node:zlib'
import { active } from '../src/game/activity'
import { FrameClock } from '../src/view/motion'
import { compose } from '../src/view/scene'
import { expect, test, vi } from 'vitest'
import { places } from '../e2e/places'
import { advance, crowd } from '../e2e/crowds'
import { valley518 } from './valleyFixture'
import { start, step } from './journey'
import { blocked, inside } from '../src/world/space'
import { parse } from '../src/save/check'
import { distance, pos } from '../src/game/model'

type Scene = ReturnType<typeof crowd>
function still({ g }: Scene) {
  return { x: 0, y: 0, guard: false, push: false, attack: false, run: false, aim: pos(g.player) }
}

for (const place of ['village', 'chapel', 'siege', 'woods', 'fort', 'town'] as const) {
  test('負荷配置の事前点検 ' + place, () => {
    const g = start(valley518(), 518, '従士')
    const scene = crowd(g, place)
    expect(scene.visitors.length).toBe(places[place][2])
    if (place === 'chapel' || place === 'siege') {
      expect(new Set(scene.flames.map((b) => b.id)).size).toBe(6)
    }
    if (place === 'town') expect(scene.cart).toMatchObject({ stage: 1, hp: 60 })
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
      draw(g, { ...pos(g.player), k: 24, angle: 30, alpha: clock.alpha, low })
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
  '%s　30・60・120fpsで標的・命中・戸・魚・休止IDが同じ',
  (place) => {
    const initial = crowd(start(valley518(), 518, '従士'), place)
    // 魚を食べ始めるまでの予熱は一度で済ませる。
    if (place === 'woods') {
      const idle = still(initial)
      const dog = initial.beasts.find((a) => a.name === '死んだ猟犬')!
      const wolf = initial.beasts.find((a) => a.name === '人狼')!
      let hit = false,
        hunt = false
      const troll = initial.beasts.find((a) => a.name === 'トロール')!
      const feasting = () =>
        troll.combat?.quarry === undefined && distance(troll, initial.fish!) < 1.5
      for (let i = 0; i < 900 && !(hit && hunt && feasting()); i++) {
        advance(initial)
        step(initial.g, idle)
        if (dog.combat?.quarry === wolf.id) hunt = true
        if (initial.g.player.hit || initial.g.actors.some((a) => a.hit)) hit = true
      }
      expect(hit && hunt && feasting()).toBe(true)
      expect(initial.fish?.items[0]?.count).toBe(3)
    }
    const baseline = replay(initial, 30, false)
    expect(replay(initial, 60, true)).toEqual(baseline)
    expect(replay(initial, 120, false)).toEqual(baseline)
  },
)

test('砦の開門と屋根の掛け替えで通り道と雨の当たりが変わる', () => {
  const scene = crowd(start(valley518(), 518, '従士'), 'fort')
  const { g, gate } = scene
  const roof = scene.roof!
  expect(roof.supports).toHaveLength(1)
  expect(roof).toMatchObject({ w: 1, h: 1 })
  expect(gate.barred).toBe(true)
  expect(blocked(g, gate)).toBe(true)
  expect(covered(g, roof)).toBe(false)
  const initial = mapVersion(g)
  for (let n = 0; n < 3; n++) {
    g.tick = 45 * n
    advance(scene)
    const open = n % 2 === 0
    expect(gate.open).toBe(open)
    expect(gate.barred).toBeUndefined()
    expect(scene.latch?.open).toBe(true)
    expect(mapVersion(g)).toBe(initial + 2 * (n + 1))
    expect(blocked(g, gate)).toBe(!open)
    expect(covered(g, roof)).toBe(open)
  }
})

test('画面に入っても断面のない個体と消えた炎は描画数に含めない', () => {
  vi.stubEnv('MODE', 'measure')
  try {
    const scene = crowd(start(valley518(), 518, '従士'), 'chapel')
    const draw = compose(() => {})
    const check = submissions(scene)
    const visit = () => {
      check.begin()
      draw(scene.g, { ...pos(scene.g.player), k: 24, angle: 30, alpha: 0, low: true, reveal: true })
      check.record()
      return check.result()
    }
    expect(visit()).toMatchObject({ drawn: 60, missing: [], shown: { fire: 1 } })
    expect(visit()).toMatchObject({ drawn: 60, missing: [], shown: { fire: 2 } })
    const a = scene.visitors[0]!
    a.hp = 0
    a.harvestedAt = scene.g.time
    const flame = scene.flames[0]!
    flame.hp = 0
    expect(visit()).toMatchObject({ drawn: 59, missing: [a.id, flame.id], shown: { fire: 2 } })
  } finally {
    vi.unstubAllEnvs()
    meter.props.clear()
  }
})

test('砦の背景を再利用する間も門の開閉を保ち、支えた一枚だけを数える', () => {
  vi.stubEnv('MODE', 'measure')
  try {
    const scene = crowd(start(valley518(), 518, '従士'), 'fort')
    const draw = compose(() => {})
    const check = submissions(scene)
    for (const tick of [0, 1, 45, 46, 90]) {
      scene.g.tick = tick
      advance(scene)
      check.begin()
      draw(scene.g, {
        ...pos(scene.g.player),
        k: 24,
        angle: 30,
        alpha: 0,
        low: false,
        reveal: true,
      })
      check.record()
    }
    expect(check.result()).toMatchObject({
      drawn: 20,
      missing: [],
      shown: { open: 3, closed: 2, switches: 2 },
    })
  } finally {
    vi.unstubAllEnvs()
    meter.props.clear()
    meter.gate = undefined
  }
})
