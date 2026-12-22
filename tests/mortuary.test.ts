import { expect, test } from 'vitest'
import { advanceItems, stack, swap } from '../src/game/items'
import { maintenance } from '../src/game/build'
import { actions } from '../src/game/life'
import { pos, type Game, type Prop } from '../src/game/model'
import { door, start } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { buildingPrompt } from '../src/ui/interact'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { valley518 } from './valleyFixture'

const beam = (g: Game) => g.props.find((b) => b.id === 'D-bar')!
const gate = (g: Game) => g.props.find((b) => b.name === '搬入口の板戸')!
function picture(g: Game) {
  const b = beam(g)
  const p = new Paint()
  p.start({ x: b.x, y: b.y, k: 24, angle: 30, alpha: 0, low: false }, 0)
  prop(p, g, b, undefined, false)
  const used = p.data.slice(0, p.count * 28)
  expect(used.every(Number.isFinite)).toBe(true)
  return used
}
function read(g: Game) {
  const b = beam(g)
  Object.assign(g.player, pos(b), { y: b.y + 1 })
  return actions(g, b)[0]!
}
function alter(g: Game, b: Prop, name: string) {
  Object.assign(g.player, pos(b), { y: b.y + 1.1 })
  maintenance(g, b)
    .find((a) => a.name.startsWith(name))!
    .start()
  for (let i = 0; i < 120; i++) advanceItems(g, false)
  expect(g.notice).toContain('完了')
}
test('04　納骨堂の横木から地上の開閉を知る。解除後に読み直し、戸板を取り外して戻す', () => {
  let g = start(valley518(), 518, '工兵')
  const set = picture(g)
  const unlock = read(g)
  expect(unlock.name).toBe('搬入口の横木を抜く')
  unlock.start()
  expect(gate(g).open).toBe(true)
  const open = picture(g)
  expect(open).not.toEqual(set)
  expect(read(g).name).toContain('開いている')
  expect(buildingPrompt(g, beam(g), false)).toContain('開いている')
  unlock.start()
  expect(g.noises.filter((n) => n.name === '横木')).toHaveLength(1)
  g = parse(JSON.stringify(g))
  expect(picture(g)).toEqual(open)
  const b = gate(g)
  Object.assign(g.player, pos(b), { y: b.y - 1.1 })
  door(g, b)
  expect(read(g).name).toContain('閉まっている')
  const shut = picture(g)
  expect(shut).not.toEqual(open)
  expect(shut).not.toEqual(set)
  alter(g, b, '搬入口の板戸を外す')
  expect(read(g).name).toContain('外してある')
  const empty = picture(g)
  expect(empty).not.toEqual(shut)
  alter(g, b, '戸板を元の枠に戻す')
  expect(picture(g)).toEqual(shut)
})
test('04・11B　板戸を先に壊してから別の戸に建て替える。補強板は横木から外せない', () => {
  const g = start(valley518(), 518, '工兵')
  swap(g)
  const b = gate(g)
  const set = picture(g)
  breakPart(g, b, b.hp)
  expect(read(g).name).toContain('壊れている')
  const broken = picture(g)
  expect(broken).not.toEqual(set)
  g.player.items.push(stack('spare', 'plank'))
  const id = b.id
  alter(g, b, '板戸を新設')
  expect(b.id).not.toBe(id)
  expect(beam(g).open).toBeUndefined()
  expect(read(g).name).toContain('閉まっている')
  expect(picture(g)).not.toEqual(broken)
  g.player.items.push(stack('other', 'plank'))
  alter(g, b, '板と釘2で塞ぐ')
  expect(read(g).name).toContain('補強板')
  read(g).start()
  expect(g.notice).toContain('補強板')
  expect(b.open).toBe(false)
  expect(picture(g)).not.toEqual(set)
  expect(picture(parse(JSON.stringify(g)))).toEqual(picture(g))
})
