import { expect, it } from 'vitest'
import { generate } from '../src/world/land'
import { nearby, isChannel } from '../src/world/space'
import { vault } from '../src/view/church'
import { cellars } from '../src/view/cellars'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'

class Capture extends Paint {
  faces: Parameters<Paint['quad']>[] = []
  override quad(...f: Parameters<Paint['quad']>) {
    this.faces.push(f)
  }
}

const world = generate(518)
function room(area: string) {
  const chest = world.props.find(
    (b) => b.floor === -1 && b.name === '木箱' && b.id.startsWith(area + '-cellar-'),
  )!
  const center = { x: chest.x, y: chest.y + 4, floor: -1 }
  return { center, all: nearby(world, center, 21) }
}

it('五地域で床と光を変え、四方位とも手前の外壁だけを低くする', () => {
  const lights = new Set<string>()
  const bg = new Capture(),
    p = new Capture()
  for (const area of 'ABCEF') {
    const { center, all } = room(area)
    for (const angle of [30, 120, 210, 300]) {
      const camera = { ...center, k: 24, alpha: 0, angle, low: false }
      bg.faces = []
      p.faces = []
      bg.start(camera, 0)
      p.start(camera, 0)
      const cut = new Set<string>()
      const light = cellars(bg, p, all, cut, true)
      expect(light).toHaveLength(3)
      lights.add(String(light))
      expect(cut.size).toBeGreaterThanOrEqual(2)
      const walls = all.filter((b) => cut.has(b.id))
      expect(walls.some((b) => b.w > b.h && (b.y - center.y) * bg.cos > 0)).toBe(true)
      expect(walls.some((b) => b.h > b.w && (b.x - center.x) * bg.sin > 0)).toBe(true)
      expect(bg.faces.length).toBeGreaterThan(500)
      expect(bg.faces.every((f) => f.every(Number.isFinite))).toBe(true)
      const n = bg.faces.length
      p.start(camera, 1)
      expect(cellars(bg, p, all, new Set(), false)).toEqual(light)
      expect(bg.faces.length).toBe(n)
      expect(p.used).toBeGreaterThanOrEqual(2)
      // 奥壁の装飾は壁面を越えて通路に張り出さない。
      bg.faces = []
      const frame = all.filter((b) => b.name === '石壁' || b.kind === 'stairs')
      cellars(bg, p, frame, new Set(), true)
      const relief = bg.faces.filter(
        ([x, y, z]) =>
          Math.abs(x - center.x) < 13 &&
          Math.abs(y - center.y) > 5.23 &&
          z > 0.5 &&
          (y - center.y) * bg.cos < 0,
      )
      expect(relief.some((f) => f[2] > 1.5)).toBe(true)
      expect(
        relief.every(([, v, , , a, , , b]) =>
          [v, v + a, v + b, v + a + b].every((q) => Math.abs(q - center.y) >= 5.75),
        ),
      ).toBe(true)
    }
  }
  expect(lights.size).toBe(5)
})

it('納骨堂は四方位で外周だけを切り、奥の壁龕を主人公の立てる範囲より外に収める', () => {
  const grate = world.props.find((b) => b.id === 'D-bars')!
  const walls = nearby(world, grate, 30)
  const p = new Capture()
  const x = grate.x + 6,
    y = grate.y - 4
  for (const angle of [30, 120, 210, 300]) {
    p.faces = []
    p.start({ x, y, angle, k: 24, low: false, alpha: 0 }, 0)
    const cut = new Set(['D-pier-590'])
    vault(p, grate, walls, cut)
    const front = walls.filter(
      (b) => b.id.startsWith('D-vault-') && (b.w > b.h ? (b.y - y) * p.cos : (b.x - x) * p.sin) > 0,
    )
    expect(front.length).toBeGreaterThanOrEqual(2)
    for (const b of front) expect(cut).toContain(b.id)
    expect(cut).toContain('D-pier-590')
    const raised = p.faces.filter((f) => f[2] > 0.07)
    expect(raised.some((f) => f[2] > 2.6)).toBe(true)
    expect(
      raised.every(([, v, , , a, , , b]) =>
        [v, v + a, v + b, v + a + b].every((q) => (q - y) * Math.sign(p.cos) <= -9.75),
      ),
    ).toBe(true)
  }
})

it('点検水路の流れは石縁の内側だけで動き、低画質でも手持ちの灯りを優先する', () => {
  const { center, all } = room('F')
  const p = new Capture(),
    bg = new Capture()
  const camera = { ...center, k: 24, alpha: 0, angle: 30, low: true }
  const channels = all.filter(isChannel)
  const frame = (t: number) => {
    p.faces = []
    p.start(camera, t)
    cellars(
      bg,
      p,
      all.filter((b) => b.kind !== 'crate'),
      new Set(),
      false,
    )
    return p.faces
  }
  const first = frame(0),
    second = frame(0.5)
  expect(first).not.toEqual(second)
  // 水路の先にある区画の水たまりは別に描かれる。
  const hall = second.filter((f) => Math.abs(f[0] - center.x) < 14 && Math.abs(f[1] - center.y) < 6)
  expect(hall.filter((f) => f[10] === mat.water)).toHaveLength(4)
  for (const [x, y, , w, , , , h] of hall)
    expect(
      channels.some(
        (b) =>
          Math.abs(x + w / 2 - b.x) + w / 2 <= b.w / 2 &&
          Math.abs(y + h / 2 - b.y) + h / 2 <= b.h / 2,
      ),
    ).toBe(true)
  // 上限まで埋まっていても、手持ちは必ず残る。
  while (p.used < 6) p.lamp(center.x + p.used, center.y, 1, 1)
  p.lamp(1, 2, 3, 1, true)
  expect(p.used).toBe(6)
  expect(Array.from(p.lamps.slice(20, 24))).toEqual([1, 2, 3, 1])
})

it('納骨堂の壁や灯りには介入しない', () => {
  const bg = new Capture(),
    p = new Capture()
  const cut = new Set<string>()
  const all = nearby(world, { x: 585, y: 1499, floor: -1 }, 28)
  expect(all.some((b) => b.name === '鉄格子')).toBe(true)
  expect(cellars(bg, p, all, cut, true)).toBeUndefined()
  expect(cut.size + bg.faces.length + p.used).toBe(0)
})

it('木箱と炭箱を移しても壁、床、照明はずれず、背景の再利用中も炭箱は追従する', () => {
  const { center, all } = room('A')
  const scene = structuredClone(all)
  const box = scene.find((b) => b.name === '木箱')!
  const store = scene.find((b) => b.name === '炭箱')!
  function draw(rebuild: boolean) {
    const bg = new Capture(),
      p = new Capture()
    const camera = { ...center, k: 24, angle: 30, alpha: 0, low: false }
    bg.start(camera, 0)
    p.start(camera, 0)
    cellars(bg, p, scene, new Set(), rebuild)
    return { floor: bg.faces, lamps: Array.from(p.lamps), box: p.faces }
  }
  const first = draw(true)
  box.x += 2
  box.y += 1
  store.x++
  const after = draw(true)
  expect(after.floor).toEqual(first.floor)
  expect(after.lamps).toEqual(first.lamps)
  const next = draw(false)
  expect(next.floor).toHaveLength(0)
  expect(next.box).toEqual(after.box)
  expect(next.box.length).toBeGreaterThan(0)
  expect(next.box[0]![0]).toBeCloseTo(first.box[0]![0] + 1)
})
