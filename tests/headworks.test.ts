import { foundry } from '../src/view/furnace'
import { barrier } from '../src/world/space'
import { it, expect } from 'vitest'
import { door, start } from '../src/game/simulation'
import { maintenance } from '../src/game/build'
import { distance, pos } from '../src/game/model'
import { parse } from '../src/save/check'
import { buildingPrompt, reach, subject } from '../src/ui/interact'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { headworks } from '../src/view/headworks'
import { valley518 } from './valleyFixture'

class Capture extends Paint {
  faces: Parameters<Paint['quad']>[] = []
  override quad(...q: Parameters<Paint['quad']>) {
    this.faces.push(q)
  }
}
const angles = [30, 120, 210, 300]
it('地上の四地域で八つの仕事の跡を描き分け、既存の段と地下はそのまま', () => {
  const g = start(valley518(), 518, '工兵')
  const p = new Capture()
  const n = new Set<string>()
  for (const stairs of g.props.filter((b) => b.kind === 'stairs')) {
    for (const angle of angles)
      for (const k of [20, 24, 32]) {
        p.start({ ...pos(stairs), angle, k, alpha: 0, low: k === 20 }, 0)
        p.faces = []
        headworks(p, stairs)
        if (!/^([ABCF])-cellar-[46]$/.test(stairs.id)) {
          expect(p.faces).toHaveLength(0)
          continue
        }
        n.add(stairs.id)
        const added = p.faces.length
        expect(added).toBeGreaterThan(25)
        expect(added).toBeLessThan(160)
        expect(p.faces.every((f) => f.every(Number.isFinite))).toBe(true)
        expect(
          p.faces.every(
            ([x, y, z]) =>
              Math.abs(x - stairs.x) < 4 && Math.abs(y - stairs.y) < 5 && z >= 0 && z < 2.25,
          ),
        ).toBe(true)
        p.faces = []
        prop(p, g, stairs, undefined, false)
        expect(p.faces.length - added).toBe(45)
        p.faces = []
        prop(p, g, { ...stairs, hp: 0 }, undefined, false)
        expect(p.faces).toHaveLength(0)
      }
  }
  expect(n.size).toBe(8)
})

it('砦の門楼を28 m西にある地下牢の番所と取り違えない。保存の戸名は残す', () => {
  const g = start(valley518(), 518, '工兵')
  const b = g.props.find((t) => t.id === 'B-h0-0')!
  const stairs = g.props.find((t) => t.id === 'B-cellar-4')!
  expect(b.name).toBe('番所の戸')
  expect(stairs.name).toBe('地下牢・番所')
  expect(distance(b, stairs)).toBeCloseTo(28.04, 2)
  Object.assign(g.player, { x: b.x, y: b.y - 0.89 })
  expect(reach(g)).toContain(b)
  expect(subject(b)).toContain('門楼の戸　耐久')
  expect(buildingPrompt(g, b, false)).toContain('門楼の戸を開ける')
  expect(maintenance(g, b).some((c) => c.name.includes('門楼の戸を外す'))).toBe(true)
  door(g, b)
  expect(g.notice).toBe('門楼の戸を開けた')
  const r = parse(JSON.stringify(g))
  const open = r.props.find((t) => t.id === b.id)!
  expect(open.name).toBe('番所の戸')
  expect(buildingPrompt(r, open, true)).toBe('門楼の戸を閉める')
  door(r, open)
  expect(r.notice).toBe('門楼の戸を閉めた')
  expect(open.open).toBe(false)
})

it('斜坑を選んで遮蔽板を低くしたときも、石化の視線は遮る', () => {
  const g = start(valley518(), 518, '工兵')
  const stairs = g.props.find((b) => b.id === 'C-cellar-4')!
  const plank = g.props.find((b) => b.id === 'C-screen-portal')!
  const mine = g.props.find((b) => b.id === 'C-screen-rock')!
  const snake = g.actors.find((a) => a.name === 'バジリスク')!
  const p = new Capture()
  Object.assign(g.player, { x: stairs.x, y: stairs.y - 1.31 })
  const height = (angle: number, selected: boolean) => {
    p.start({ ...pos(stairs), angle, k: 24, alpha: 0, low: false }, 0)
    p.faces = []
    foundry(p, g, [plank, mine], selected ? stairs : undefined)
    return Math.max(
      ...p.faces
        .filter(([x, y]) => Math.abs(x - plank.x) < 0.36 && Math.abs(y - plank.y) < 0.83)
        .map((q) => q[2]),
    )
  }
  expect(height(120, false)).toBeGreaterThan(2)
  expect(height(120, true)).toBeLessThan(0.6)
  expect(height(300, true)).toBeGreaterThan(2)
  expect(barrier(g, snake, stairs, 'sight')).toBe(plank)
  expect(plank.hp).toBe(60)
})
