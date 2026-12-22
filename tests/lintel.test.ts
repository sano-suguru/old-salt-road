import { test, expect } from 'vitest'
import { buildingPrompt, choices, reach } from '../src/ui/interact'
import { savedVillage } from './saveFixture'
import type { Prop } from '../src/game/model'

function home(kind: Prop['kind'], name: string, hp: number) {
  const g = savedVillage()
  const b: Prop = {
    ...g.spawn,
    y: g.player.y - 1,
    w: 1,
    h: 0.2,
    id: 'entry',
    kind,
    name,
    hp,
    items: [],
  }
  g.props = [b]
  const list = () => choices(g, b, () => {}).map((a) => a.name)
  const hint = (toggle = false) => buildingPrompt(g, b, toggle)
  expect(reach(g)[0]).toBe(b)
  return { g, b, list, hint }
}
test('06・06A　板戸で開けると手入れを区別。補修量は現在の傷みと一致し、横木のある戸を外す案内はしない', () => {
  const { b, list, hint } = home('door', '板戸', 40)
  expect(hint()).toBe('板戸を開ける　長押しで手入れ')
  expect(hint(true)).not.toContain('長押し')
  expect(list()).toContain('板戸を外す')
  b.hp = 31
  expect(hint()).toContain('長押しで補修')
  expect(list()).toContain('板1で補修　+9（上限超過 11）')
  b.barred = true
  expect(hint()).toContain('内側に横木')
  expect(list()).not.toContain('板戸を外す')
})
test('11B　木壁と支柱は傷みと破損で操作を区別する', () => {
  for (const kind of ['wall', 'post'] as const) {
    const { b, list, hint } = home(kind, kind === 'wall' ? '木壁' : '支柱', 60)
    expect(hint()).toContain('長押しで解体')
    expect(list().some((action) => action.includes('を外す'))).toBe(true)
    b.hp = 25
    expect(hint()?.includes('補修')).toBe(kind === 'wall')
    expect(list().some((action) => action.includes('補修'))).toBe(kind === 'wall')
    b.hp = 0
    expect(hint()).toContain('建て直す')
    expect(list()[0]).toContain('建て直す')
    expect(hint(true)).not.toContain('長押し')
  }
})
test('21A　階段は開いた一覧で通行を選ぶ。操作の切替設定でも同じ選択肢を示す', () => {
  const { g, b, list, hint } = home('stairs', '納骨堂・裏庭の搬入口', 60)
  b.to = { ...g.spawn, floor: -1 }
  expect(hint()).toContain('長押しで「通り抜ける」')
  expect(hint(true)).toContain('一覧で「通り抜ける」')
  expect(list()).toContain('通り抜ける')
  expect(g.player.floor).toBe(0)
  choices(g, b, () => {})[0]!.start()
  expect(g.player.floor).toBe(-1)
})
