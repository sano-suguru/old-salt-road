import { execFile, spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'

const run = promisify(execFile)

// 画像の中の四角の、明るさの平均（0〜255）。
const light = async (page: import('@playwright/test').Page, file: string, box: number[]) =>
  page.evaluate(
    async ({ url, box: [x = 0, y = 0, w = 0, h = 0] }) => {
      const image = new Image()
      image.src = url
      await image.decode()
      const c = new OffscreenCanvas(w, h).getContext('2d')!
      c.drawImage(image, -x, -y)
      const { data } = c.getImageData(0, 0, w, h)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i]! + data[i + 1]! + data[i + 2]!
      return sum / (w * h * 3)
    },
    { url: `data:image/png;base64,${readFileSync(file).toString('base64')}`, box },
  )

test('試遊の環境で場所を移ると、移った先の景色が映り、行動が記録される', async ({ page }) => {
  const name = `e2e-${process.pid}`,
    out = `coverage/playtest/${name}`
  const tool = spawn(
    'node',
    [
      'tools/playtest/main.ts',
      '--scenes=e2e/playtest.json',
      '--scene=tavern',
      '--calm',
      '--start=厨房にいます。',
      `--name=${name}`,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
  try {
    let said = ''
    tool.stdout.on('data', (d) => (said += String(d)))
    await expect.poll(() => said, { timeout: 90000 }).toContain('準備ができました')
    const cwd = /担当のフォルダー: (.+)/.exec(said)![1]!
    const play = async (...args: string[]) =>
      (await run('node', ['play.mjs', ...args], { cwd })).stdout.trim().split('\n')
    expect(existsSync(`${cwd}/prompt.md`)).toBe(true)
    const kitchen = (await play('key Enter, wait 2', '続きから')).at(-2)!
    // 酒場の外の屋根と石畳。地下へ下りた後に残っていれば、前の場所の絵を見せている。
    const outside = [900, 40, 340, 300],
      // 灯りを持った主人公の足元。
      feet = [520, 240, 200, 160]
    expect(await light(page, kitchen, outside)).toBeGreaterThan(40)
    const sewer = (await play('key E, wait 1, key L, wait 2', '梯子を下りる')).at(-2)!
    expect(await light(page, sewer, outside)).toBeLessThan(8)
    expect(await light(page, sewer, feet)).toBeGreaterThan(40)
    expect((await play('fly'))[1]).toContain('失敗: fly')
    const log = readFileSync(`${out}/log.md`, 'utf8')
    expect(log).toMatch(/続きから.*地上/)
    expect(log).toMatch(/梯子を下りる.*都の地下水路/)
  } finally {
    tool.kill()
    await new Promise((resolve) => tool.once('exit', resolve))
    rmSync(out, { recursive: true, force: true })
  }
})
