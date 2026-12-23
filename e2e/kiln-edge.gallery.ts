import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

for (const drying of [true, false])
  test(
    drying ? '肉が乾く直前に支柱を外す' : '焼き上がる直前に炉の屋根が崩れる',
    async ({ page }, info) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.addInitScript(() =>
        localStorage.setItem('road-settings', JSON.stringify({ low: true, toggle: true })),
      )
      const act = (name: RegExp) => page.getByRole('button', { name }).first().click()
      const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
      await page.clock.install()
      await page.goto('/')
      await act(/^世界を選ぶ$/)
      await act(/^新しい世界を作る$/)
      await page.getByLabel('シード').fill('518')
      await act(/^工兵$/)
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
      await act(/^アルブルック村へ$/)
      await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
      await seasoned(page)
      const scene = await page.evaluateHandle(async () => {
        const { kitchen } = await import('../tests/kitchen.ts')
        const { step } = await import('../src/game/simulation.ts')
        const { stack, advanceItems, work } = await import('../src/game/items.ts')
        const { breakPart } = await import('../src/game/strikes.ts')
        const { uid } = await import('../src/game/model.ts')
        const g = window.road
        const input = {
          x: 0,
          y: 0,
          aim: g.spawn,
          attack: false,
          run: false,
          guard: false,
          push: false,
        }
        g.time = 16 * 3600 - 0.8
        g.tick = 8999
        step(g, input)
        const { oven, roof, post } = kitchen(g)
        g.player.items.push(stack(uid(g), 'raw', 1, g.time), stack(uid(g), 'wood', 2))
        return { g, oven, roof, post, breakPart, advanceItems, work, step, input }
      })
      await page.clock.fastForward(17)
      await page.keyboard.press('e')
      if (drying) {
        await act(/^肉を干す/)
        // 火をつけたまま干して待つ時間のみ短縮。解体操作から先は固定更新をすべて通す。
        await scene.evaluate(({ g, advanceItems }) => {
          g.tick += 8855
          g.time += 8855 * 0.8
          advanceItems(g, false)
        })
        await page.keyboard.press('e')
        await act(/支柱を外す/)
      } else await act(/^焼き肉/)
      const before = await scene.evaluate(({ g, work, post, step, input, breakPart }, dry) => {
        const duration = work(g)?.left
        if (!duration) throw Error(g.notice)
        for (let i = 0; i < duration - (dry ? 0 : 25); i++) step(g, input)
        // 調理の間は別の仕事を始められない。この場面だけ支柱の破壊を与える。
        if (!dry) breakPart(g, post, post.hp)
        step(g, input)
        return { duration, weather: g.weather }
      }, drying)
      expect(before).toEqual({ duration: drying ? 120 : 180, weather: '雨' })
      await page.clock.fastForward(134)
      await photo('warning')
      await scene.evaluate(({ g, step, input }) => {
        for (let i = 0; i < 19; i++) step(g, input)
      })
      await page.clock.fastForward(34)
      await photo('after')
      const status = await scene.evaluate(({ g, oven, roof }) => ({
        time: g.time,
        tick: g.tick,
        falls: roof.falls,
        oven: oven.id,
        hp: g.player.hp,
        fuel: oven.fuel,
        notice: g.notice,
        stage: oven.stage,
        items: oven.items.map((i) => i.item),
        carried: g.player.items
          .filter((s) => s.item === 'roast' || s.item === 'raw')
          .map((i) => i.item),
      }))
      console.log(status)
      await page.keyboard.press('e')
      await photo('inspect')
      expect(status.time).toBe(drying ? 64800 : 57744)
      expect(status.falls).toBe(status.tick)
      expect(status.hp).toBe(100)
      expect(status.fuel).toBe(0)
      if (drying) {
        expect(status.stage).toBeCloseTo(0.8)
        expect(status.items).toEqual([])
        const stopped = page.getByRole('heading', { name: /乾燥中断.*あと1分未満/ })
        await expect(stopped).toBeVisible()
        await expect(page.getByRole('button', { name: /干し肉を取る/ })).toHaveCount(0)
        // 乾燥だけが止まっている。崩落の後で実際に保存し、同じ残り時間から一食分を仕上げる。
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await page.clock.resume()
        await act(/^保存してタイトルへ$/)
        await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
        await page.reload()
        await act(/^続きから$/)
        await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 30000 })
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
        await page.keyboard.press('e')
        await expect(stopped).toBeVisible()
        await page.setViewportSize({ width: 640, height: 360 })
        await page.clock.fastForward(134)
        await photo('small')
        await act(/^炉に火を起こす/)
        expect(await page.evaluate(() => window.road.notice)).toContain('雨')
        const loaded = await page.evaluateHandle(async (id) => {
          const { step } = await import('../src/game/simulation.ts')
          const { work } = await import('../src/game/items.ts')
          const g = window.road
          const oven = g.props.find((p) => p.id === id)!
          // 晴れ間が来るのを待つ間だけ省く。
          g.weather = '晴れ'
          const idle = {
            x: 0,
            y: 0,
            aim: g.spawn,
            guard: false,
            push: false,
            attack: false,
            run: false,
          }
          return { g, oven, step, work, idle }
        }, status.oven)
        expect(await loaded.evaluate(({ oven }) => oven.stage)).toBe(status.stage)
        await page.keyboard.press('e')
        await act(/^炉に火を起こす/)
        const end = await loaded.evaluate(({ g, oven, step, work, idle }) => {
          if (work(g)?.left !== 120) throw Error(g.notice)
          for (let i = 0; i < 120; i++) step(g, idle)
          const remaining = oven.stage
          step(g, idle)
          return { remaining, items: oven.items.map((s) => s.item) }
        })
        expect(end).toEqual({ remaining: status.stage, items: ['meat'] })
        await page.clock.fastForward(134)
        await page.keyboard.press('e')
        await act(/^干し肉を取る/)
        expect(
          await loaded.evaluate(({ g, oven }) => [
            g.player.items.filter((s) => s.item === 'meat').map((s) => s.count),
            g.player.items.some((s) => s.item === 'raw' || s.item === 'wood'),
            oven.items.length,
          ]),
        ).toEqual([[1], false, 0])
      } else {
        expect(status.notice).toContain('雨で火が消えた')
        expect(status.carried).toEqual(['raw'])
      }
    },
  )
