import { it, expect } from 'vitest'
import type { House } from '../src/game/model'
import { roofline } from '../src/game/roofline'
import { homestead } from '../src/view/homestead'
import { upright, uprightProp } from '../src/world/frontage'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { pitch } from '../src/view/roofing'
import { ruts } from '../src/view/yard'
import { valley518 } from './valleyFixture'

const world = valley518()
const homes = world.houses.filter((h) => h.name === '農家')
function vertices(p: Paint, color?: number) {
  const a = []
  for (let i = 0; i < p.count * 28; i += 7)
    if (color === undefined || p.data[i + 4] === color)
      a.push({ x: p.data[i]!, y: p.data[i + 1]!, z: p.data[i + 2]!, material: p.data[i + 3]! })
  return a
}

it('持ち出した棟の両輪が敷居から道まで続き、切り取り中も消えない', () => {
  const p = new Paint()
  const taken = world.houses.filter((h) => h.history === 'moved')
  expect(taken.length).toBeGreaterThan(20)
  const signs = new Set<number>()
  for (const h of taken) {
    const local = upright(h),
      door = uprightProp(
        h,
        world.props.find((b) => b.house === h.id && b.kind === 'door' && b.name !== '裏木戸')!,
      )
    const front = Math.sign(door.y - h.y)
    signs.add(front)
    for (const cut of [false, true]) {
      p.count = 0
      homestead(p, local, cut)
      const inner = vertices(p, 0x785433)
      const outer = vertices(p, 0x624329)
      const end = vertices(p, 0x805f40)
      for (const side of [-1, 1]) {
        const atDoor = (point: { x: number; y: number }) =>
          Math.abs(point.y - door.y) < 0.001 && Math.abs(point.x - door.x - side * 0.39) < 0.07
        expect(inner.some(atDoor), h.id).toBe(true)
        expect(outer.some(atDoor), h.id).toBe(true)
      }
      expect(Math.max(...end.map((pt) => (pt.y - h.y) * front))).toBeGreaterThan(7.5)
      expect(outer.every((pt) => (pt.y - door.y) * front >= 0)).toBe(true)
    }
  }
  expect(signs.size).toBe(2)
  p.count = 0
  for (const h of world.houses) if (h.history !== 'moved') ruts(p, h, 1)
  expect(p.count).toBe(0)
})

it('泥の足跡と薪は実際の裏木戸側に残る', () => {
  const p = new Paint()
  expect(homes).toHaveLength(16)
  for (const h of homes) {
    const door = world.props.find((b) => b.house === h.id && b.name === '裏木戸')!
    // 描画は南北を向けた写しで組み、東西を向く家は後から回す。
    const local = upright(h),
      wood = uprightProp(h, door)
    p.count = 0
    homestead(p, local, true)
    const prints = vertices(p, 0x5d4532)
    const facing = Math.sign(wood.y - h.y)
    expect(prints.length).toBe(24)
    expect(prints.every((pt) => (pt.y - h.y) * facing > local.h / 2 - 0.1)).toBe(true)
    expect(prints.some((pt) => (pt.y - h.y) * facing > local.h / 2 + 1.5)).toBe(true)
    expect(vertices(p).every((pt) => pt.z < 0.1)).toBe(true)
  }
})

it('屋根の材は地所で決め、被害や向きで葺き替えず、共通の棟と軒に載せる', () => {
  const p = new Paint()
  const seen = new Set<number>()
  function surface(h: House, angle: number) {
    p.start({ x: h.x, y: h.y, k: 24, angle, alpha: 0, low: false }, 0)
    const { peak, z } = roofline(h)
    expect(pitch(p, h)).toBeCloseTo(peak)
    const faces = vertices(p).filter((pt) =>
      [mat.straw, mat.shake, mat.tile].some((m) => m === pt.material),
    )
    expect(faces.length).toBe(8)
    expect(Math.min(...faces.map((pt) => pt.z))).toBeCloseTo(z, 4)
    expect(Math.max(...faces.map((pt) => pt.z))).toBeCloseTo(peak, 4)
    return faces[0]!.material
  }
  for (const h of homes) {
    const skin = surface(h, 30)
    expect(surface({ ...h, history: 'raid' }, 210)).toBe(skin)
    seen.add(skin)
  }
  expect(seen).toEqual(new Set([mat.tile, mat.straw, mat.shake]))
})
