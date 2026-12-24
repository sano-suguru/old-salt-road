import { expect, it } from 'vitest'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { foe, room } from './ranks'

const units = (name: string) => {
  const a = foe('a1', name, 2)
  const p = new Paint()
  p.start({ x: 100, y: 100, k: 32, angle: 30, alpha: 0, low: false }, 0)
  figure(p, room(a), a, true)
  return p.volumes.models.map((m) => m.unit)
}
it('人の断面は1/48 m、大型の敵は1/32 mより粗くしない', () => {
  for (const name of ['歩く死者', '食屍鬼', '溺死者']) {
    const list = units(name)
    expect(list.length, name).toBeGreaterThan(5)
    expect(Math.max(...list), name).toBeLessThanOrEqual(1 / 48)
  }
  for (const name of [
    '黒騎士',
    '首のない軍馬',
    '死んだ猟犬',
    '水馬',
    '人狼',
    'トロール',
    'ワイバーン',
    'バジリスク',
    'ガーゴイル',
    '納骨堂の巨人',
  ]) {
    const list = units(name)
    expect(list.length, name).toBeGreaterThan(5)
    expect(Math.max(...list), name).toBeLessThanOrEqual(1 / 32)
  }
})
