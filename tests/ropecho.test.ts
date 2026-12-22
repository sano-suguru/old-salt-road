import { expect, it } from 'vitest'
import { savedVillage } from './saveFixture'
import { step } from '../src/game/simulation'
import { kit } from '../src/game/catalog'
import { sound, type Game } from '../src/game/model'
import { wound } from '../src/game/strikes'
import { Voices } from '../src/view/sound'
import { listen, restoreAudio } from '../src/view/audio'

function scene(name = '溺死者', y = 1607) {
  const g = savedVillage()
  g.generatorVersion = 4
  g.props = []
  g.player.items = []
  Object.assign(g.player, { x: 2504.5, y })
  const a = g.actors[0]!
  const at = { x: 2503.5, y, floor: 0 }
  Object.assign(a, at, { home: at, hp: 60, name })
  return g
}
function tick(g: Game, attack = false, push = false) {
  step(g, { aim: g.actors[0]!, x: 0, y: 0, attack, push, guard: false, run: false })
}
function prepare(g: Game) {
  const a = g.actors[0]!
  for (let i = 0; i < 20 && !a.windup; i++) tick(g)
  return a
}
function restored(g: Game) {
  const copy = structuredClone(g)
  restoreAudio(copy, 30)
  return danger(copy)
}
const danger = (g: Game) => listen(g, 30, 0, 0, true)

it.each([
  [1607, 17, '呻き声', 16],
  [1612, 24, '縄が張る', 10],
] as const)(
  '08C 堤と浅瀬の溺死者（y=%i）を声・構え・被害で区別し、接触前後の読込で警告を重ねない',
  (y, duration, cue, damage) => {
    const g = scene('溺死者', y)
    expect(danger(g)).toBe('')
    const a = prepare(g)
    expect(a.windup).toBe(duration)
    expect(g.noises.filter((n) => n.name === cue)).toHaveLength(1)
    for (let i = 0; i < duration; i++) {
      expect(danger(g)).toBe('左・' + cue)
      const copy = structuredClone(g)
      expect(danger(copy)).toBe('左・' + cue)
      copy.noises = []
      expect(restored(copy)).toBe('左・' + cue)
      tick(g)
    }
    expect(a.windup).toBe(0)
    expect(g.player.hp).toBeCloseTo(100 - damage, 2)
    expect(danger(g)).toBe('')
    expect(restored(g)).toBe('')
  },
)
it('08C 旧版の溺死者の縄と、現行の別方向の警告を残す', () => {
  const g = scene()
  g.generatorVersion = 3
  const a = g.actors[0]!
  a.windup = 11
  expect(danger(g)).toBe('左・縄が張る')
  const now = scene()
  prepare(now)
  const b = { ...now.actors[0]!, id: 'other', name: '元衛兵', x: 2506, windup: 24 }
  now.actors.push(b)
  sound(now, b, '鎖の音', 9)
  expect(restored(now).split('　').toSorted()).toEqual(['右手前・鎖の音', '左・呻き声'].toSorted())
})

it.each([0, 12])('07 構え始めから鉄槌が当たるまで（初期硬直%i）と保存直後に残る声', (stun) => {
  const g = scene('歩く死者')
  const a = g.actors[0]!
  g.player.job = '修道騎士'
  g.player.items = kit('修道騎士')
  a.stun = stun
  expect(danger(g)).toBe('')
  for (let i = 0; i < 13; i++) {
    if (i === 12 && stun) a.hit = 6
    tick(g, i === 0)
    if (i === 11) expect(danger(g)).toBe(stun ? '' : '左・呻き声')
  }
  expect(a.stun).toBe(24)
  expect(a.windup).toBe(0)
  const voice = g.noises.find((n) => n.name === '呻き声')!
  expect(voice).toBeDefined()
  if (stun) expect(voice.tick).toBe(g.tick)
  expect(danger(g)).toBe('')
  expect(restored(g)).toBe('')
})
it('08A 倒した個体の予告は履歴に残っても再開しない', () => {
  const g = scene('食屍鬼')
  const a = prepare(g)
  expect(danger(g)).toBe('左・歯軋り')
  tick(g)
  wound(g, a, 100)
  expect(danger(g)).toBe('')
  expect(restored(g)).toBe('')
})

it('07 初めて描画するまでに押し返された死者の声は、本人の空振りで終わる', () => {
  const g = scene('歩く死者')
  const a = g.actors[0]!
  a.hit = 6
  const x = a.x
  expect(danger(g)).toBe('')
  tick(g, false, true)
  expect(a.x).toBeCloseTo(x - 0.8, 4)
  expect(a.windup).toBe(17)
  expect(danger(g)).toBe('左・呻き声')
  for (let i = 0; i < 17; i++) tick(g)
  expect(a.windup).toBe(0)
  expect(g.player.hp).toBe(100)
  expect(danger(g)).toBe('')
  expect(restored(g)).toBe('')
})

it('08E 構えの終わったガーゴイルの滑空中に読み直しても翼を開く声を引き継がない', () => {
  const g = scene('ガーゴイル')
  const a = g.actors[0]!
  a.windup = 27
  a.combat = { flight: { phase: 'warn', route: 0, progress: 0, attack: g.tick } }
  sound(g, a, '翼を広げる', 12)
  expect(restored(g)).toBe('左・翼を広げる')
  a.windup = 0
  a.combat.flight!.phase = 'dive'
  g.tick = 27
  expect(restored(g)).toBe('')
})

it('08 別階の構えは鐘楼の格子から一度だけ聞こえ、中断後は再開しない', () => {
  const g = scene('歩く死者')
  g.generatorVersion = 1
  const a = g.actors[0]!
  a.floor = -1
  a.windup = 17
  g.props.push({
    id: 'grate',
    kind: 'bell',
    name: '鐘',
    x: g.player.x + 2,
    y: a.y,
    floor: 0,
    hp: 40,
    w: 1,
    h: 1,
    items: [],
    to: { ...a },
  })
  sound(g, a, '呻き声', 9)
  expect(g.noises).toHaveLength(2)
  expect(danger(g)).toBe('右手前・呻き声')
  g.tick++
  a.windup = 16
  expect(restored(g)).toBe('右手前・呻き声')
  wound(g, a, 100)
  expect(restored(g)).toBe('')
})

it('20 中断した声は減衰中も八音に含め、新しい効果音に枠を譲る', () => {
  const voices = new Voices()
  const stopped: boolean[] = []
  voices.play(0, 2, 1, () => ({
    until: 2,
    interrupted: () => true,
    stop: (fade = false) => stopped.push(fade),
  }))
  voices.prune(0.3)
  voices.prune(0.301)
  expect(stopped).toEqual([true])
  for (let i = 0; i < 8; i++) voices.play(0.302, 0, 1, () => ({ until: 1, stop: () => {} }))
  expect(stopped).toEqual([true, false])
})
