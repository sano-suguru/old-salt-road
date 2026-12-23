import { expect, test } from 'vitest'
import { pos, type Prop } from '../src/game/model'
import { breakPart, projectiles } from '../src/game/strikes'
import { compose } from '../src/view/scene'
import { addProp, clearBag } from '../src/world/space'
import { picture } from './parts'
import { savedVillage } from './saveFixture'

test('木壁に矢を刺して抜く間は背景を保ち、同数の壁に置き替わると日陰も作り直す', () => {
  const g = savedVillage()
  const wall: Prop = {
    ...g.props[0]!,
    name: '木壁',
    id: 'wall',
    kind: 'wall',
    items: [],
    x: g.player.x + 1,
    w: 0.18,
    h: 1,
    hp: 40,
  }
  g.props = [wall]
  const camera = { ...pos(g.player), angle: 30, k: 24, alpha: 0, low: false }
  const updates: boolean[] = []
  const faces: number[] = []
  const draw = compose(({ batch, background }) => {
    updates.push(!!background)
    faces.push(picture(batch).length)
  })
  draw(g, camera)
  g.shots.push({ ...pos(g.player), dx: 1, dy: 0, z: 1, item: 'bow', range: 8 })
  projectiles(g)
  projectiles(g)
  const arrow = g.props.at(-1)!
  expect(arrow.pin?.face).toBe(wall.id)
  draw(g, camera)
  arrow.items = []
  clearBag(g, arrow)
  draw(g, camera)
  addProp(g, { ...wall, id: 'new', y: wall.y + 1 })
  draw(g, camera)
  breakPart(g, wall, 40)
  draw(g, camera)
  expect(updates).toEqual([true, false, false, true, true])
  // 同じtickの木片を残し、回収した矢だけが消える。
  expect(faces[1]!).toBeGreaterThan(faces[2]!)
  expect(faces[2]!).toBeGreaterThan(faces[0]!)
})
