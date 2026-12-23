import { projection } from '../src/view/projection'
import { expect } from '@playwright/test'
import { test } from './turn'

// 別タブへのフォーカス移動を検証するため、通常版のChromiumを使う。
test.use({ channel: 'chromium' })

test('余白入力と停止中の経過を捨て、GPU復旧後に改めて再開する', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1367, height: 769 })
  await page.goto('/')
  await page.getByRole('button', { name: '世界を選ぶ' }).click()
  await page.getByRole('button', { name: '新しい世界を作る' }).first().click()
  await page.getByLabel('シード').fill('517')
  await page.getByRole('button', { name: 'アルブルック村へ' }).click()
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const tick = () => page.evaluate(() => window.road.tick)
  const before = await tick()
  await page.mouse.click(10, 300)
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(before)
  expect(await page.evaluate(() => window.road.player.stamina)).toBe(100)
  await page.keyboard.press('Escape')
  const frozen = await tick()
  await page.keyboard.press('w')
  expect(await tick()).toBe(frozen)
  await page.getByRole('button', { name: '再開' }).click()
  const supported = await page.evaluate(() => {
    const world = document.querySelector<HTMLCanvasElement>('#world')!
    const ext = world.getContext('webgl2')!.getExtension('WEBGL_lose_context')
    if (!ext) return false
    world.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 300), {
      once: true,
    })
    ext.loseContext()
    return true
  })
  test.skip(!supported, 'この環境ではWEBGL_lose_contextが利用できません')
  await expect(page.getByRole('heading', { name: '一時停止' })).toBeVisible({ timeout: 20000 })
  const lost = await tick()
  await expect(page.locator('#warning')).toHaveText('', { timeout: 20000 })
  expect(await tick()).toBe(lost)
  await page.getByRole('button', { name: '再開' }).click()
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(lost)
  expect(errors).toEqual([])
})

test('GPU復旧の最初の画面に失敗したときは停止を維持し、記録を退避して描画だけ再試行できる', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ blood: false, flash: false, low: true }),
    ),
  )
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const supported = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#world')!
    const gl = canvas.getContext('webgl2')!
    const loss = gl.getExtension('WEBGL_lose_context')
    if (!loss) return false
    canvas.addEventListener(
      'webglcontextlost',
      () => setTimeout(() => loss.restoreContext(), 200),
      { once: true },
    )
    // 機器復帰後に無効な描画命令を1回挿入する。
    canvas.addEventListener('webglcontextrestored', () => gl.enable(0), {
      once: true,
      capture: true,
    })
    loss.loseContext()
    return true
  })
  test.skip(!supported, 'この環境ではWEBGL_lose_contextが利用できません')
  await expect(page.locator('#warning')).toContainText('復旧できません', { timeout: 20000 })
  await expect(page.getByRole('button', { name: '再開' })).toHaveCount(0)
  const tick = () => page.evaluate(() => window.road.tick)
  const stopped = await tick()
  const download = page.waitForEvent('download')
  await click('書き出す')
  expect((await download).suggestedFilename()).toContain('518-' + stopped)
  await click('描画を再試行')
  await expect(page.locator('#warning')).toHaveText('')
  expect(await tick()).toBe(stopped)
  await click('再開')
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(stopped)
})

test.describe('画面端と余白', () => {
  test.use({ deviceScaleFactor: 1.5, viewport: { width: 1360, height: 800 } })
  test('実描画2040×1200、3倍の四隅へ振り向き、右と下の外縁では攻撃しない', async ({ page }) => {
    await page.clock.install()
    await page.goto('/')
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    await click('世界を選ぶ')
    await click('新しい世界を作る')
    await page.getByLabel('シード').fill('518')
    await click('アルブルック村へ')
    await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 60000))
    expect(
      await page.locator('#world').evaluate((el: HTMLCanvasElement) => [el.width, el.height]),
    ).toEqual([2040, 1200])
    const pr = projection(30, 24)
    async function strike(x: number, y: number, accepted: boolean, z = 0) {
      const { x: cx, y: cy } = await page.evaluate(() => {
        const p = window.road.player
        p.cooldown = 0
        p.windup = 0
        p.stamina = 100
        if (p.combat) delete p.combat.swing
        return { x: p.x, y: p.y }
      })
      await page.mouse.click(x, y)
      await page.clock.fastForward(36)
      const state = await page.evaluate(() => {
        const p = window.road.player
        return { stamina: p.stamina, angle: p.angle }
      })
      if (!accepted) {
        expect(state.stamina).toBe(100)
        return
      }
      expect(state.stamina).toBeLessThan(100)
      const center = pr.project(cx, cy, 0)
      const v = pr.unproject(
        (x - 680) / 2 + Math.round(center.x) - center.x,
        (y - 400) / 2 + Math.round(center.y) - center.y,
        z,
      )
      expect(state.angle).toBeCloseTo(Math.atan2(v.y, v.x), 4)
    }
    await strike(39, 400, false)
    await strike(680, 39, false)
    await strike(1320, 400, false)
    await strike(680, 760, false)
    await strike(40, 40, true)
    await strike(1319, 40, true)
    // 種518の手前の二隅は農家の床。奥の二隅は地面。
    await strike(1319, 759, true, 0.075)
    await strike(40, 759, true, 0.075)
  })
})

test('生成待ち・攻撃直前にタブを離れ、入力と経過を捨てて再開する', async ({ page, context }) => {
  const other = await context.newPage()
  await page.bringToFront()
  const session = await context.newCDPSession(page)
  await page.clock.install()
  await page.goto('/')
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const paused = page.getByRole('heading', { name: '一時停止' })
  const state = () =>
    page.evaluate(() => {
      const { tick, player: p } = window.road
      return { tick, hp: p.hp, x: p.x, y: p.y, stamina: p.stamina, guard: !!p.guard }
    })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  // 生成が一瞬で終わる環境でも、ゲーム開始前に確実に切り替える。
  await page.evaluate(() => {
    const send: typeof Worker.prototype.postMessage = Reflect.get(Worker.prototype, 'postMessage')
    Worker.prototype.postMessage = function (data: unknown) {
      Worker.prototype.postMessage = send
      window.addEventListener('blur', () => send.call(this, data), { once: true })
    }
  })
  await click('アルブルック村へ')
  await other.bringToFront()
  expect(await page.evaluate(() => document.hasFocus())).toBe(false)
  await expect(paused).toBeVisible({ timeout: 45000 })
  await page.bringToFront()
  expect((await state()).tick).toBe(0)
  await click('再開')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 15000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))

  async function interrupt(hide: 'タブ' | '非表示') {
    const before = await state()
    await page.keyboard.down('w')
    await page.mouse.move(800, 360)
    await page.mouse.down()
    if (hide === 'タブ') {
      await other.bringToFront()
      expect(await page.evaluate(() => document.hasFocus())).toBe(false)
    } else {
      // Chromiumのヘッドレス実行では別のタブでもvisibleが続くため、非表示は別に模す。
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
    }
    await expect(paused).toBeVisible()
    await page.clock.fastForward(60000)
    if (hide === 'タブ') await page.bringToFront()
    else
      await page.evaluate(() => {
        Reflect.deleteProperty(document, 'hidden')
        document.dispatchEvent(new Event('visibilitychange'))
      })
    await page.clock.fastForward(1000)
    expect(await state()).toEqual(before)
    await click('再開')
    await page.clock.fastForward(36)
    expect(await state()).toEqual({ ...before, tick: before.tick + 1 })
    await page.mouse.up()
    await page.keyboard.up('w')
  }
  await interrupt('タブ')
  await interrupt('非表示')
  // 同じ入力が再開後なら実際に受理される。
  await page.mouse.click(800, 360)
  await page.clock.fastForward(36)
  expect((await state()).stamina).toBeLessThan(100)
})

test('調べる途中で地図や建築を開いても、背後の戸を操作せず一覧に戻らない', async ({
  page,
}, info) => {
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  await page.evaluate(() => Object.assign(window.road.player, { x: 511, y: 1506.6 }))
  const isOpen = () =>
    page.evaluate(
      () => !!window.road.props.find((b) => b.kind === 'door' && b.house === 'D-h0')?.open,
    )
  const heading = page.getByRole('heading').first()
  const swing = async () => {
    // 戸が開き切るまで、一コマずつ進める。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < 9; i++) await page.clock.fastForward(135)
  }
  // まず同じ位置で短押しが有効なことを確かめる。
  await page.keyboard.press('e')
  await swing()
  expect(await isOpen()).toBe(true)
  await page.keyboard.press('e')
  expect(await isOpen()).toBe(false)

  await page.keyboard.down('e')
  await page.keyboard.press('m')
  await page.keyboard.up('e')
  await expect(heading).toContainText('旅の地図')
  expect(await isOpen()).toBe(false)
  await page.keyboard.press('Escape')

  await page.keyboard.down('e')
  await page.keyboard.press('b')
  const start = await page.evaluate(() => window.road.tick)
  // 一度の描画で最大4 tick進め、長押し判定を越える。
  await page.clock.fastForward(150)
  await page.clock.fastForward(150)
  await page.clock.fastForward(150)
  await page.clock.fastForward(150)
  await page.keyboard.up('e')
  expect(await page.evaluate(() => window.road.tick)).toBeGreaterThan(start + 12)
  await expect(heading).toHaveText('建築')
  await page.screenshot({ path: info.outputPath('build-at-door.png') })
  await page.keyboard.press('Escape')
  await page.keyboard.press('e')
  await swing()
  expect(await isOpen()).toBe(true)
})

test('縮小中のGPU復旧は窓を広げた後の最初の画面を検査する', async ({ page }, info) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  const warning = page.locator('#warning')
  const world = page.locator('#world')
  const tick = () => page.evaluate(() => window.road.tick)
  const resume = page.getByRole('button', { name: '再開', exact: true })
  const retry = page.getByRole('button', { name: '描画を再試行' })
  async function recover(bad: boolean) {
    await page.setViewportSize({ width: 620, height: 348 })
    await expect(warning).toContainText('640×360')
    const stopped = await tick()
    const supported = await world.evaluate((canvas: HTMLCanvasElement, fail: boolean) => {
      const gl = canvas.getContext('webgl2')!
      const ext = gl.getExtension('WEBGL_lose_context')
      if (!ext) return false
      canvas.addEventListener(
        'webglcontextlost',
        () => setTimeout(() => ext.restoreContext(), 150),
        { once: true },
      )
      canvas.addEventListener(
        'webglcontextrestored',
        () => {
          canvas.dataset.restored = String(fail)
          canvas.dataset.first = '未転送'
          const blit = gl.blitFramebuffer.bind(gl)
          gl.blitFramebuffer = (...args) => {
            blit(...args)
            if (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) !== null) return
            canvas.dataset.first = gl.drawingBufferWidth + '×' + gl.drawingBufferHeight
            // 最初の画面を転送するまでは失敗を発生させない。
            gl.blitFramebuffer = blit
            if (fail) gl.enable(0)
          }
        },
        { capture: true, once: true },
      )
      ext.loseContext()
      return true
    }, bad)
    test.skip(!supported, 'WEBGL_lose_context非対応')
    await expect(world).toHaveAttribute('data-restored', String(bad), { timeout: 20000 })
    await expect(world).toHaveAttribute('data-first', '未転送')
    await expect(resume).toBeDisabled()
    await page.keyboard.press('Escape')
    expect(await tick()).toBe(stopped)
    await page.screenshot({ path: info.outputPath('small.png') })
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(world).toHaveAttribute('width', '1280', { timeout: 15000 })
    await page.screenshot({ path: info.outputPath(bad ? 'fault.png' : 'verified.png') })
    await expect(world).toHaveAttribute('data-first', '1280×720')
    expect(await tick()).toBe(stopped)
    return stopped
  }
  const stopped = await recover(true)
  await expect(warning).toContainText('復旧できません')
  await expect(resume).toHaveCount(0)
  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await click('書き出す')
  expect((await download).suggestedFilename()).toContain('518-' + stopped)
  await retry.click()
  await expect(warning).toHaveText('')
  expect(await tick()).toBe(stopped)
  await resume.click()
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(stopped)
  const verified = await recover(false)
  await expect(warning).toHaveText('')
  await resume.click()
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(verified)
})
