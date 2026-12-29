import { afterEach, expect, it, vi } from 'vitest'
import { Controls } from '../src/app/controls.ts'
import { loadSettings } from '../src/app/settings.ts'
import type { Command, Input } from '../src/sim/input.ts'

afterEach(() => vi.unstubAllGlobals())
const aim = { angle: 2, far: 3, height: 0 }
// マウスを一度動かしてから時間を置き、操作を一つ入れた時の1 tick 分。
function after(seconds: number, does: (c: Controls, page: EventTarget) => void): Input {
  const page = new EventTarget()
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page))
  vi.stubGlobal('performance', { now: () => 1000 })
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 操作の受け取りだけに使う。
  const c = new Controls(page as HTMLElement, loadSettings())
  c.live = true
  page.dispatchEvent(Object.assign(new Event('mousemove'), { clientX: 5, clientY: 5 }))
  vi.stubGlobal('performance', { now: () => 1000 + seconds * 1000 })
  does(c, page)
  return c.take(0, aim, false)
}
const key = (code: string) => (_: Controls, page: EventTarget) =>
  void page.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false }))
const send = (o: Command) => (c: Controls) => c.send(o)

it('マウスを止めていても、攻撃、押す、投げる、鉤は照準へ向き、歩くだけなら体の向きを変えない', () => {
  for (const does of [
    key('KeyV'),
    key('KeyF'),
    send({ do: 'quick', slot: 0 }),
    send({ do: 'cast' }),
  ])
    expect(after(10, does)).toMatchObject({ aimed: true, aim: 2 })
  expect(after(10, key('KeyW')).aimed).toBe(false)
  expect(after(1, key('KeyW')).aimed).toBe(true)
})
