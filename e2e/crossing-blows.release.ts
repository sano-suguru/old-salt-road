import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

const at = (tick: number) => Math.ceil((tick * 1000) / 30)
const wing = (g: Game) => g.actors.find((a) => a.name === 'ワイバーン')!

test('剣と降下が重なる直前に保存しても双方が一度ずつ負傷する', async ({ page }, info) => {
  test.skip(!process.env.OSR_CROSSING, '配布版で北塔の相打ちを比較する際に実行')
  test.slow()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const hud = () => expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
  const title = () =>
    expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  async function save(): Promise<Game> {
    await page.keyboard.press('Escape')
    const download = page.waitForEvent('download')
    await click('書き出す')
    return JSON.parse(await readFile(await (await download).path(), 'utf8'))
  }
  await page.clock.install()
  await page.goto('/')
  await click('設定')
  await click('軽量描画　切')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await hud()
  const g = await save()
  expect(g.tick).toBe(0)
  await click('保存してタイトルへ')
  await title()
  // 新しい世界の時刻・主人公の位置・翼の残り体力だけを変える。予告から接触までを実際に進める。
  g.time = 15 * 3600
  Object.assign(g.player, { x: 1494, y: 373.8 })
  wing(g).hp = 32
  await click('世界を選ぶ')
  const picker = page.waitForEvent('filechooser')
  await click('取り込む')
  await (
    await picker
  ).setFiles({
    name: 'flight.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(g)),
  })
  await title()
  await click('世界を選ぶ')
  await page.getByRole('article').nth(1).getByRole('button', { name: '読み込む' }).click()
  await hud()
  // 493 tickまで待ち、南西から飛び込む翼へ片手剣の振り始めを合わせる。
  let ticks = 0
  const until = async (tick: number) => {
    while (ticks < tick) {
      const next = Math.min(ticks + 4, tick)
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(at(next) - at(ticks))
      ticks = next
    }
  }
  await until(493)
  await photo('dive')
  await page.mouse.click(578, 381)
  await until(502)
  await photo('swing')
  const before = await save()
  expect(before.tick).toBe(502)
  expect(before.player.windup).toBe(0)
  expect(before.player.hp).toBe(100)
  expect(wing(before).hp).toBe(32)
  expect(wing(before).combat?.flight?.phase).toBe('dive')
  await click('保存してタイトルへ')
  await title()
  await click('続きから')
  await hud()
  await page.clock.fastForward(40)
  await photo('crossing')
  const after = await save()
  console.log(
    after.tick,
    after.player.hp,
    wing(after).hp,
    after.noises.map((n) => n.name),
  )
  expect(after.tick).toBe(503)
  expect(wing(after).hp).toBe(0)
  expect(after.player.hp).toBe(69)
  expect(after.noises.filter((n) => n.name === '負傷')).toHaveLength(1)
})
