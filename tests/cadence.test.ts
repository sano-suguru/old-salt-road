import { crc32 } from 'node:zlib'
import { expect, test } from 'vitest'
import { FrameClock, Motion } from '../src/view/motion'
import { compose } from '../src/view/scene'
import { frame } from '../src/view/pixels'
import { start, step } from '../src/game/simulation'
import { pos, type Game } from '../src/game/model'
import { valley518 } from './valleyFixture'

test('18　200msのうち4回だけ進め、端数を残す。停止中の経過は復帰時に破棄', () => {
  const t = new FrameClock()
  t.reset(100)
  expect(t.advance(98)).toBe(0)
  expect(t.advance(125)).toBe(0)
  expect(t.alpha).toBe(0.75)
  expect(t.advance(5125)).toBe(4)
  expect(t.dropped).toBe(2)
  expect(t.alpha).toBe(0.75)
  t.reset(9000)
  expect(t.advance(9010)).toBe(0)
  expect(t.alpha).toBe(0.3)
})

function replay(fps: number, low: boolean) {
  const g = start(valley518(), 518, '従士')
  Object.assign(g.player, { x: 1480, y: 380 })
  g.time = 15 * 3600
  g.weather = '晴れ'
  const a = g.actors.find((b) => b.name === 'ワイバーン')!
  const t = new FrameClock()
  const motion = new Motion()
  // 余分な描画や休止・軽量切替で、同じ着地・風切り音を重ねたり省いたりしない。
  const cues: string[] = []
  const seen = new WeakSet<Game['noises'][number]>()
  const poses: string[] = [],
    vertices: number[] = []
  const draw = compose((p, opaque, _, _light, _fog, lamps, seconds) => {
    let key = crc32(new Uint8Array(lamps.buffer, lamps.byteOffset, lamps.byteLength))
    for (const b of [p, p.people, p.distant, p.player]) {
      const size = b === p ? 28 : 16
      key = crc32(new Uint8Array(b.data.buffer, 0, b.count * size * 4), key)
    }
    vertices.push(seconds, opaque, key)
  })
  let base = 782.172
  t.reset(base)
  const show = () => draw(g, { motion, alpha: t.alpha, x: 1480, y: 380, angle: 30, k: 16, low })
  for (let i = 1; i <= fps * 10; i++) {
    const ms = (i * 1000) / fps
    for (let n = t.advance(base + ms); n > 0; n--) {
      motion.capture(g)
      if (g.tick === 140) g.weather = '雨'
      const run = g.tick >= 115 && g.tick < 135
      step(g, { x: run ? 1 : 0, y: 0, guard: false, run, aim: pos(a), attack: false, push: false })
    }
    for (const event of g.noises) {
      if (seen.has(event)) continue
      seen.add(event)
      cues.push([event.name, event.tick, event.x, event.y, event.floor].join('/'))
    }
    if (i % (fps / 30) !== 0) continue
    poses.push(
      [
        g.tick,
        t.alpha,
        frame(g.tick, t.alpha, 12, 4),
        a.combat?.flight?.phase,
        a.windup,
        g.player.hp,
        ...g.noises.filter((n) => n.tick === g.tick).map((n) => n.name),
      ].join('/'),
    )
    if (g.tick % 10 === 0) show()
    if (i === 5 * fps) {
      base += 60000
      t.reset(base + ms)
      show()
      expect(vertices.slice(-3)).toEqual(vertices.slice(-6, -3))
    }
  }
  expect(g.tick).toBe(300)
  expect(t.dropped).toBe(0)
  expect(poses.some((row) => row.includes('warn'))).toBe(true)
  expect(poses.some((row) => row.includes('dive'))).toBe(true)
  expect(cues.some((cue) => cue.startsWith('翼をたたむ/'))).toBe(true)
  return { poses, vertices, cues, save: crc32(JSON.stringify(g)) }
}
test('P06　砦の雨と降下。停止を挟む10秒で30、60、120fpsの状態と描画用データが揃う', () => {
  const baseline = replay(30, false)
  for (const hz of [60, 120]) expect(replay(hz, false)).toEqual(baseline)
  const low = replay(120, true)
  expect(low.cues).toEqual(baseline.cues)
  expect(low.poses).toEqual(baseline.poses)
  expect(low.save).toBe(baseline.save)
  expect(low.vertices).not.toEqual(baseline.vertices)
}, 60000)
