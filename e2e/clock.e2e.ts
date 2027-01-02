import { expect, test } from '@playwright/test'
import { act, pause } from '../tools/playtest/session.ts'

test('試遊で短く押したキーも、途中で様子を見た後の端数も、離す前に描く', async ({ page }) => {
  await page.clock.install()
  await pause(page)
  const frames = await page.evaluateHandle(() => {
    Object.assign(window, {
      app: { mode: 'play', started: 0, canvas: document.createElement('canvas') },
    })
    const began = performance.now()
    const times: number[] = []
    let held = false
    window.onkeydown = () => (held = true)
    window.onkeyup = () => (held = false)
    function draw(t: number) {
      if (held) times.push(t - began)
      requestAnimationFrame(draw)
    }
    requestAnimationFrame(draw)
    return times
  })
  const hold = (seconds: number) =>
    act(page, { do: 'hold', codes: ['KeyW'], seconds }, async () => false)
  await hold(0.04)
  expect(await frames.jsonValue()).toEqual([40])
  await hold(0.501)
  const times = (await frames.jsonValue()).slice(1)
  // 最初のキーを離した後の0.1秒と、途中で様子を見た後の1msを含む。
  expect(times.at(-1)).toBe(641)
  expect(times.length).toBeLessThan(15)
  expect(times.every((t, i) => t - (times[i - 1] ?? 140) <= 66)).toBe(true)
})
