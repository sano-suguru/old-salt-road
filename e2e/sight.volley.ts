import { expect } from '@playwright/test'
import { test } from './turn'
import { readFile, writeFile } from 'node:fs/promises'
import { kit } from '../tests/outfit'
import type { Game } from '../src/game/model'
import { projection } from '../src/view/projection'
import { generatorVersion } from '../src/world/version'
import { savedVillage } from '../tests/saveFixture'

// CPU試験と同じ4 m先の支柱と8 m先の歩く死者。左右に一人ずつ固定し、三射の間は移動させない。
function yard() {
  const g = savedVillage()
  g.generatorVersion = generatorVersion
  const p = g.player
  p.job = '弓兵'
  p.items = kit(p.job)
  g.props = [
    {
      id: 'post',
      name: '支柱',
      kind: 'post',
      x: p.x + 4,
      y: p.y,
      floor: 0,
      w: 0.3,
      h: 0.3,
      hp: 60,
      items: [],
    },
  ]
  g.actors = [-1, 1].map((side) => {
    const home = { x: p.x + 8, y: p.y + side * 0.7, floor: 0 }
    return {
      x: home.x,
      y: home.y,
      floor: home.floor,
      home,
      id: 'target-' + side,
      name: '歩く死者',
      hp: 100,
      angle: Math.PI,
      stun: 180,
      items: [],
    }
  })
  return g
}

for (const angle of [30, 120, 210, 300])
  for (const k of [20, 24, 32])
    test(
      angle + '度 ' + k + 'px/mで柱の両側と中央を短弓で狙い、照準の表示と当たり判定を照合する',
      async ({ page }, info) => {
        const g = yard()
        const click = (name: string) =>
          page.getByRole('button', { name, exact: true }).first().click()
        await page.clock.install()
        await page.goto('/')
        expect(await page.evaluate(() => 'road' in window)).toBe(false)
        await click('世界を選ぶ')
        const choose = page.waitForEvent('filechooser')
        await click('取り込む')
        await (
          await choose
        ).setFiles({
          name: 'sight.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(g)),
        })
        await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled()
        await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
        await click('続きから')
        await expect(page.locator('#hud')).toBeVisible()
        const turn = () => page.keyboard.press('f')
        if (angle === 300) await page.keyboard.press('q')
        if (angle === 120 || angle === 210) await turn()
        if (angle === 210) await turn()
        await page.mouse.move(640, 360)
        if (k !== 24) await page.mouse.wheel(0, k === 32 ? -120 : 120)
        async function advance(n: number) {
          // 1フレーム4 tick。初回は構え17 tick、次からは戻しの残りも含む。
          // oxlint-disable-next-line no-await-in-loop
          for (let i = 0; i < n; i++) await page.clock.fastForward(135)
        }
        const pr = projection(angle, k)
        const foot = pr.project(g.player.x, g.player.y, 0)
        const capture = (name: string) =>
          page.screenshot({
            path: info.outputPath(name + '.png'),
            clip: { x: 256, y: 144, width: 768, height: 432 },
          })
        async function shoot(side: number) {
          // 先読み中は射手から標的までの4割だけ視点が寄る。表示先は2倍。
          const point = pr.project(8, side * 0.7, 0)
          const x = Math.round(640 + point.x * 1.2),
            y = Math.round(360 + point.y * 1.2)
          await page.mouse.move(x, y)
          await page.mouse.down({ button: 'right' })
          await advance(side === -1 ? 5 : 9)
          const png = await capture('aim-' + side)
          // 放す直前の画面を読む。中心を狙う場合だけ支柱の手前で照準が止まる。
          const marks = await page.evaluate(async (src) => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + src
            await img.decode()
            const canvas = document.createElement('canvas')
            canvas.width = img.width
            canvas.height = img.height
            const ctx = canvas.getContext('2d')!
            ctx.drawImage(img, 0, 0)
            const { data } = ctx.getImageData(0, 0, img.width, img.height)
            let blocked = 0,
              dots = 0
            // 最後の色調整と減色でずれた画素も、同じ印として数える。
            const near = (i: number, ...rgb: number[]) =>
              rgb.every((v, c) => Math.abs(data[i + c]! - v) <= 14)
            for (let i = 0; i < data.length; i += 4) {
              if (near(i, 255, 130, 85)) blocked++
              if (near(i, 255, 236, 185)) dots++
            }
            return { blocked, dots }
          }, png.toString('base64'))
          if (!side) expect(marks.blocked).toBeGreaterThanOrEqual(40)
          else expect(marks.blocked).toBe(0)
          expect(marks.dots).toBeGreaterThan(20)
          await page.mouse.down()
          await page.mouse.up()
          await page.mouse.up({ button: 'right' })
          await advance(2)
          await capture('hit-' + side)
          await page.keyboard.press('Escape')
          const download = page.waitForEvent('download')
          await click('書き出す')
          const data: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
          const across = 4 * Math.tan(data.player.angle)
          // 実際に送った整数座標から、カメラの中心座標を一度だけ丸める。
          const u = x / 2 - 320,
            v = y / 2 - 180
          const target = pr.unproject(
            u + Math.round(foot.x + (2 * u) / 3) - foot.x,
            v + Math.round(foot.y + (2 * v) / 3) - foot.y,
            0,
          )
          expect(across).toBeCloseTo((4 * target.y) / target.x, 6)
          const pins = data.props.filter((b) => b.pin?.face === 'post')
          expect(data.shots).toHaveLength(0)
          expect(data.player.items.find((s) => s.item === 'arrow')?.count).toBe(4 - side)
          expect(data.player.items.find((s) => s.item === 'bow')?.wear).toBe(58 - side)
          expect(data.actors.map((a) => a.hp)).toEqual([58, side === 1 ? 58 : 100])
          expect(pins).toHaveLength(side === -1 ? 0 : 1)
          if (side) expect(side * across).toBeGreaterThan(0.15)
          else expect(Math.abs(across)).toBeLessThan(0.15)
          const release = data.noises.filter((n) => n.name === '放つ')
          const hit = data.noises.filter((n) => n.name === (side ? '肉を打つ' : '木への着弾'))
          expect(release).toHaveLength(1)
          expect(hit).toHaveLength(1)
          expect(hit[0]!.tick - release[0]!.tick).toBe(side ? 7 : 3)
          if (side !== 1) await click('再開')
          return { side, x, y, across, marks, impact: hit[0] }
        }
        const shots = [await shoot(-1), await shoot(0), await shoot(1)]
        console.log('V01', angle, k, shots.map((s) => s.across.toFixed(4)).join(' / '))
        await writeFile(info.outputPath('shots.json'), JSON.stringify(shots, null, 2))
      },
    )
