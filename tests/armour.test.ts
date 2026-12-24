import { giantArm } from '../src/view/giant'
import { expect, it } from 'vitest'
import { savedVillage } from './saveFixture'
import { parse } from '../src/save/check'
import { wound } from '../src/game/strikes'
import { bounces, breastplate, tumble } from '../src/view/clatter'
import { figure } from '../src/view/figures'
import { extent, lowest, parts, picture } from './parts'
import { grip, knightScale } from '../src/view/arms'
import { Paint } from '../src/view/paint'

it('予備動作の30 tickで肩を引き100度で振り抜く。長柄斧の長さと両手の間隔を保つ', () => {
  const a = savedVillage().actors[0]!
  a.name = '黒騎士'
  a.hp = 115
  const poses = []
  for (let tick = -30; tick <= 33; tick++) {
    a.windup = Math.max(0, -tick)
    a.cooldown = tick < 0 ? 0 : 33 - tick
    const pose = grip(a, 'poleaxe')
    poses.push(pose)
    const { x, y, z, dx, dy, rise, left } = pose
    const [u, v, w] = left!
    expect(Math.hypot(dx, dy, rise)).toBeCloseTo(1.36, 8)
    expect(Math.hypot(u - x, v - y, w - z)).toBeCloseTo(1.36 * 0.22, 8)
    expect(Math.hypot(u - 0.13, v + 0.31, w - 1.22)).toBeLessThan(0.82)
    const reach = knightScale * Math.hypot(x + dx * 1.15, y + dy * 1.15)
    expect(reach).toBeLessThanOrEqual(2.3)
    if (!tick) expect(reach).toBeGreaterThan(2.27)
    if (tick === -8 || tick === 0)
      expect((Math.atan2(dy, dx) * 180) / Math.PI).toBeCloseTo(tick ? -50 : 50, 7)
    if (tick < 0 && tick % 2) expect(pose).toEqual(poses.at(-2))
  }
  for (let i = 24; i <= 30; i += 2) {
    const prev = poses[i - 2]!
    const pose = poses[i]!
    expect(Math.atan2(pose.dy, pose.dx)).toBeGreaterThan(Math.atan2(prev.dy, prev.dx))
    expect(pose.z).toBeLessThan(prev.z)
  }
  expect(poses[0]).toEqual(poses.at(-1))
  expect(poses[22]!.z).toBeGreaterThan(poses[0]!.z + 0.81)
})

it('胸甲の後、兜が床に当たり、二度跳ねて転がりきる', () => {
  const frames = Array.from({ length: 61 }, (_, i) => tumble(i / 30))
  expect(breastplate * 30).toBe(12)
  expect(bounces.map((time) => time * 30)).toEqual([17, 27, 32])
  expect(frames[0]!.z).toBeCloseTo(2.075)
  expect(frames[0]!.pitch).toBeCloseTo(0, 9)
  // 接地後も回転で重心は下がるので、兜の底と地面の隙間で検査する。
  const gaps = frames.map(
    ({ z, pitch }) => z - 0.075 - 0.31 * (Math.abs(Math.cos(pitch)) + Math.abs(Math.sin(pitch))),
  )
  for (const time of bounces) {
    const k = Math.round(time * 30)
    expect(gaps[k]).toBeCloseTo(0, 9)
    expect(gaps[k - 1]!).toBeGreaterThan(0.01)
    if (time < bounces[2]) expect(gaps[k + 1]!).toBeGreaterThan(0.01)
  }
  for (const gap of gaps.slice(32)) expect(gap).toBeCloseTo(0, 9)
  expect(frames[22]!.z).toBeGreaterThan(frames[29]!.z)
  for (let i = 1; i <= 44; i++) {
    expect(frames[i]!.back).toBeGreaterThan(frames[i - 1]!.back)
    expect(frames[i]!.pitch).toBeLessThan(frames[i - 1]!.pitch)
  }
  expect(frames[44]!.pitch).toBeLessThan(-Math.PI)
  expect(frames[44]).toEqual(frames.at(-1))
})

it('黒騎士は膝から崩れ、外れた兜が音と同じ時刻に床へ当たる。読み込み後も途中から続く', () => {
  const g = savedVillage()
  const a = g.actors[0]!
  a.name = '黒騎士'
  a.hp = 1
  wound(g, a, 1)
  const paint = new Paint()
  const draw = (game: typeof g) => {
    paint.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, game.tick / 30, game)
    figure(paint, game, game.actors[0]!, true)
    return parts(paint.volumes)
  }
  const tops: number[] = []
  const death = g.time
  for (const elapsed of [1, 6, 12, 17, 23, 27, 32, 43, 55]) {
    g.time = death + elapsed * 0.8
    g.tick = elapsed
    const body = draw(g)
    const original = picture(paint)
    expect(original.every(Number.isFinite)).toBe(true)
    // 倒れた鎧は床へわずかに沈むだけで、深くは刺さらない。
    expect(lowest(body)).toBeGreaterThan(-0.15)
    draw(parse(JSON.stringify(g)))
    expect(picture(paint)).toEqual(original)
    tops.push(Math.max(...body.map((part) => extent(part).high[2])))
  }
  expect(tops[0]).toBeGreaterThan(1.7)
  expect(tops.at(-1)).toBeLessThan(0.75)
})

it('倒れた黒騎士の長柄斧は地面に残り、取ると消える', () => {
  const g = savedVillage()
  const a = g.actors[0]!
  a.name = '黒騎士'
  a.hp = 1
  wound(g, a, 1)
  g.time += 60
  g.tick += 75
  const paint = new Paint()
  const draw = () => {
    paint.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, g.tick / 30, g)
    figure(paint, g, a, true)
    return parts(paint.volumes)
  }
  const armed = draw()
  const axe = a.items.findIndex((s) => s.item === 'poleaxe')
  expect(axe).toBeGreaterThanOrEqual(0)
  a.items.splice(axe, 1)
  const bare = draw()
  expect(armed.length).toBe(bare.length + 1)
  const lying = armed.map((part) => extent(part)).filter((e) => e.high[2] < 0.2)
  expect(lying.some((e) => Math.hypot(e.high[0] - e.low[0], e.high[1] - e.low[1]) > 1.2)).toBe(true)
})

it('巨人の攻撃アニメーションを15 fpsで再生し、腕の長さを保って命中から48 tickで待機姿勢に戻る', () => {
  const frames = Array.from({ length: 85 }, (_, t) =>
    giantArm({
      windup: Math.max(0, 36 - t),
      cooldown: t < 36 ? 0 : 84 - t,
    }),
  )
  expect(frames[0]).toEqual(giantArm({}))
  expect(frames.at(-1)).toEqual(frames[0])
  for (const [t, frame] of frames.entries()) {
    const { x, y, z, elbowX, elbowY, elbowZ, wristX, wristY, wristZ, yaw } = frame
    expect(Math.hypot(2 * (elbowX - x), 2 * (elbowY - y), ((elbowZ - z) * 2.3) / 1.75)).toBeCloseTo(
      0.65,
      8,
    )
    expect(
      Math.hypot(2 * (wristX - elbowX), 2 * (wristY - elbowY), ((wristZ - elbowZ) * 2.3) / 1.75),
    ).toBeCloseTo(0.7, 8)
    // 中指が距離2.8mの予告線より先に出ない。
    const tip = 2 * Math.hypot(wristX + 0.288 * Math.cos(yaw), wristY + 0.288 * Math.sin(yaw))
    expect(tip).toBeLessThanOrEqual(2.8)
    if (t === 36) expect(tip).toBeGreaterThan(2.45)
    if (t % 2) expect(frame).toEqual(frames[t - 1])
    if (t >= 2 && t <= 32 && t % 2 === 0) {
      expect(x).toBeLessThan(frames[t - 2]!.x)
      expect(wristZ).toBeGreaterThan(frames[t - 2]!.wristZ)
    }
    if (t >= 34 && t <= 40 && t % 2 === 0) expect(yaw).toBeLessThan(frames[t - 2]!.yaw)
  }
  expect((frames[32]!.yaw * 180) / Math.PI).toBeCloseTo(50, 8)
  expect(frames[36]!.yaw).toBeCloseTo(0, 8)
  expect((frames[40]!.yaw * 180) / Math.PI).toBeCloseTo(-50, 8)
})
