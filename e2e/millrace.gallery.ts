import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('林の製材台と川の間。止め木、取水口、回転、板三枚、台と人の重なり', async ({ page }, info) => {
  await page.goto('/e2e/observe.ts')
  const result = await page.evaluate(async () => {
    const { canvas, draw, gl } = await import('./observe.ts')
    const { luma, readPixels } = await import('./frames.ts')
    const { generate } = await import('../src/world/land.ts')
    const { start } = await import('../tests/journey.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { blocked } = await import('../src/world/space.ts')
    const shots: { label: string; png: string }[] = []
    const changes: number[] = []
    for (const seed of [518, 3, 71, 9]) {
      const g = start(generate(seed), seed, '工兵'),
        b = g.props.find((t) => t.name === '製材台')!
      const p = g.player
      // 作業場は昼も暗い。松明の明かりで台を見る。
      p.items = p.items.filter((s) => s.slot !== 'off')
      p.items.push({ ...stack('lit', 'torch'), slot: 'off', litUntil: g.time + 3600 })
      function take(label: string, dx: number, dy: number, angle = 30, k = 24, low = false) {
        Object.assign(p, { x: b.x + dx, y: b.y + dy, angle: Math.atan2(-dy, -dx) })
        if (blocked(g, p)) throw Error('足場 ' + [seed, dx, dy])
        draw(g, { x: p.x, y: p.y, k, angle, alpha: 0, reveal: true, low })
        shots.push({ label, png: canvas.toDataURL().split(',')[1]! })
        return readPixels(gl, 640, 360)
      }
      if (seed === 518) {
        take('valley', -6, 3.75, 30, 20)
        take('bank', -8, 0, 300, 24)
        const early = take('stop', 0, 1.45)
        b.stage = 1
        const blockedRace = take('jam', 0, 1.45)
        b.stage = 2
        const idle = take('idle', 0, 1.45)
        b.ready = g.time + 321
        g.tick = 348
        const saw = take('run', 0, 1.45)
        b.ready = g.time
        const end = take('done', 0, 1.45)
        take('three', -0.55, 1.56)
        b.ready = g.time + 321
        take('side', 1.25, 0, 300)
        take('works', 1.25, 0)
        take('rear', 0, -1.45, 210)
        take('term', 0, 1.45, 120)
        take('front', -0.55, 1.56)
        take('over', 0, 0, 30)
        for (const [a, z] of [
          [early, blockedRace],
          [blockedRace, idle],
          [idle, saw],
          [saw, end],
        ] as const) {
          let d = 0
          for (let y = 130; y < 263; y++)
            for (let x = 215; x < 392; x++) {
              const i = y * 640 + x
              // 運転中は水車の影で部屋全体がわずかに明滅する。動いた部品だけを数える。
              if (Math.abs(luma(a[i]!) - luma(z[i]!)) > 8) d++
            }
          changes.push(d)
        }
      }
      if (seed === 3) take('raid', 0, 1.55, 30)
      if (seed === 71) take('moved', 0, 1.55, 120, 20, true)
      if (seed === 9) take('west', 0, 1.55, 210, 24)
    }
    return { shots, changes }
  })
  await Promise.all(
    result.shots.map(({ label, png }) =>
      writeFile(info.outputPath(label + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  console.log(result.changes)
  for (const pixels of result.changes) {
    expect(pixels).toBeGreaterThan(90)
    expect(pixels).toBeLessThan(2500)
  }
})

test('製材台の2秒。水輪、連接棒と鋸、既存の運転音を同時に残す', async ({ page }, info) => {
  await page.goto('/e2e/observe.ts')
  const result = await page.evaluate(async () => {
    const { canvas, draw } = await import('./observe.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { workshop, jobs } = await import('./works.ts')
    const { record, encode } = await import('./record.ts')
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { actions } = await import('../src/game/life.ts')
    const w = workshop(valley518(), jobs[0])
    const { g, b } = w
    Object.assign(g.player, { x: b.x - 0.55, y: b.y + 1.56, angle: Math.atan2(-1.56, 0.55) })
    const { blocked } = await import('../src/world/space.ts')
    if (blocked(g, g.player)) throw Error('製材の足場')
    delete b.stage
    actions(g, b)[0]!.start()
    w.advance(120)
    actions(g, b)[0]!.start()
    // 次の60 tick境界の直前。以前は投入した音に1 tick差で次が重なった。
    w.advance(299)
    w.start()

    const { ctx, count } = record(2)
    unlock()
    const begin = g.tick
    Object.defineProperty(ctx, 'currentTime', { get: () => (g.tick - begin) / 30 })
    const frames: string[] = []
    const notes: string[] = []
    const angle = 30
    for (let i = 0; i < 60; i++) {
      w.advance(begin + i)
      const before = count()
      const cue = listen(g, angle, 0.8, 0.15)
      if (count() !== before) notes.push(i + ' ' + cue)
      if (i % 2 === 0) {
        draw(g, { x: g.player.x, y: g.player.y, angle, k: 24, alpha: 0, reveal: true, low: false })
        frames.push(canvas.toDataURL().split(',')[1]!)
      }
    }
    const buffer = await ctx.startRendering()
    w.advance(1049)
    return { frames, pcm: encode(buffer), notes, heard: w.heard.length, finished: w.finish() }
  })
  await Promise.all(
    result.frames.map((png, i) =>
      writeFile(info.outputPath(String(i).padStart(3, '0') + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  await writeFile(info.outputPath('saw.pcm'), Buffer.from(result.pcm, 'base64'))
  console.log(result.notes)
  expect(result.notes).toHaveLength(1)
  expect(result.notes[0]).toBe('0 右奥・製材台')
  expect(result.heard).toBe(13)
  expect(result.finished).toBe(true)
})

test('戸口側から製材台を調べ、止め木とごみを外して板を二束で受け取る', async ({ page }, info) => {
  await page.clock.install()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const operate = async (name: string) => {
    await page.keyboard.press('e')
    await click(name)
  }
  // 描画しない間も30Hzで進める。作業と受け取りはすべて製品のメニューを使う。
  const wait = async (ticks: number) => {
    await page.evaluate(async (steps) => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      const aim = g.props.find((b) => b.name === '製材台')!
      const input = { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim }
      for (let i = 0; i < steps; i++) step(g, input)
    }, ticks)
    await page.clock.fastForward(135)
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((t) => t.name === '製材台')!
    g.actors = []
    Object.assign(g.player, {
      x: b.x + 0.85,
      y: b.y + 1.31,
      items: [{ ...stack('feed', 'log'), slot: 'hand' }],
    })
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(135)
  await expect(page.locator('#prompt')).toContainText('製材台')
  await operate('止め木を外す · 4秒')
  await wait(120)
  await operate('水路のごみを払う · 4秒')
  await wait(120)
  await expect(page.locator('#notice')).toContainText('水路を通した。丸太を載せられる')
  await page.screenshot({ path: info.outputPath('clear.png') })
  await operate('丸太1を板3に挽く · 10分')
  await wait(750)
  await page.screenshot({ path: info.outputPath('finished.png') })
  await operate('板3を取り出す')
  const boards = await page.evaluate(() =>
    window.road.props.at(-1)?.items.map((i) => [i.item, i.count]),
  )
  expect(boards).toEqual([
    ['plank', 2],
    ['plank', 1],
  ])
})

for (const index of [0, 3] as const) {
  const name = index === 0 ? '製材台' : '水車'
  test(name + 'の25秒目に最後の1秒だけ鳴り、完成時に消える', async ({ page }) => {
    await page.goto('/e2e/observe.ts')
    const audio = await page.evaluate(async (id) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { workshop, jobs } = await import('./works.ts')
      const { record } = await import('./record.ts')
      const { listen, unlock } = await import('../src/view/audio.ts')
      const w = workshop(valley518(), jobs[id])
      w.advance(59)
      w.start()
      w.advance(779)
      const { ctx, count } = record(2)
      unlock()
      const cue = listen(w.g, 30, 0.8, 0)
      const before = count()
      const stop = ctx.suspend(1)
      const done = ctx.startRendering()
      await stop
      w.advance(809)
      listen(w.g, 30, 0.8, 0)
      await ctx.resume()
      const samples = await done
      function energy(from: number, to: number) {
        let power = 0
        for (let j = 0; j < 2; j++) {
          const data = samples.getChannelData(j)
          for (let i = from; i < to; i++) power += data[i]! ** 2
        }
        return power
      }
      return { cue, before, after: count(), early: energy(4800, 21600), late: energy(27600, 47200) }
    }, index)
    console.log(name, audio)
    expect(audio.cue).toContain(name)
    expect(audio.before).toBe(1)
    expect(audio.after).toBe(1)
    expect(audio.early).toBeGreaterThan(0.1)
    expect(audio.late).toBeLessThan(audio.early / 1000)
  })
}
