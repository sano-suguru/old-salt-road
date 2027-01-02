import { execFile, spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import { pack } from '../src/save/shelf.ts'
import { start } from '../tools/director/play.ts'
import { act, pause } from '../tools/playtest/session.ts'

test.describe.configure({ mode: 'parallel' })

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

// 道具を起動し、命令を送る関数と記録を読む関数を渡す。
async function session(
  name: string,
  args: string[],
  use: (o: {
    cwd: string
    play: (...args: string[]) => Promise<string[]>
    log: () => string
  }) => Promise<void>,
) {
  const id = `e2e-${name}-${process.pid}`,
    out = `coverage/playtest/${id}`
  const tool = spawn(
    'node',
    ['tools/playtest/main.ts', '--scenes=e2e/playtest.json', `--name=${id}`, ...args],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
  try {
    let said = ''
    tool.stdout.on('data', (d) => (said += String(d)))
    await expect.poll(() => said, { timeout: 90000 }).toContain('準備ができました')
    const cwd = /担当のフォルダー: (.+)/.exec(said)![1]!
    await use({
      cwd,
      play: async (...sent) =>
        (await run('node', ['play.mjs', ...sent], { cwd })).stdout.trim().split('\n'),
      log: () => readFileSync(`${out}/log.md`, 'utf8'),
    })
  } finally {
    tool.kill()
    await new Promise((resolve) => tool.once('exit', resolve))
    rmSync(out, { recursive: true, force: true })
  }
}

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
test('試遊の環境で場所を移ると、移った先の景色が映り、行動が記録される', async ({ page }) => {
  const args = ['--scene=tavern', '--calm', '--start=厨房にいます。']
  await session('move', args, async ({ cwd, play, log }) => {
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
    expect(log()).toMatch(/続きから.*地上/)
    expect(log()).toMatch(/梯子を下りる.*都の地下水路/)
  })
})
test('試遊中に掴まれると、残りの命令を行わずに返す', async () => {
  await session('grab', ['--scene=grab', '--start=道にいます。'], async ({ play, log }) => {
    const said = await play('key Enter, wait 9, wait 9, hold D 9', '立って待つ')
    expect(said).toContain('途中で止めました')
    expect(log()).toMatch(/0:00〜0:0\d.*立って待つ.*掴まれたので中断/)
  })
})
test('試遊中に壁に当たって進めなくなると、残りの命令を行わずに返す', async () => {
  const args = ['--scene=tavern', '--calm', '--start=厨房にいます。']
  await session('wall', args, async ({ play, log }) => {
    await play('key Enter, wait 2')
    expect(await play('hold W 9, wait 9', '奥へ歩く')).toContain('途中で止めました')
    expect(log()).toMatch(/0:02〜0:0\d.*奥へ歩く.*進めないので中断/)
    // 画面を開いている間は、歩くキーを押しても止めない。
    expect(await play('key Tab, hold W 1, key Esc', '持ち物を見る')).not.toContain(
      '途中で止めました',
    )
  })
})
test('試遊中に倒れると、暗い画面に出る文も画像に残る', async ({ page }, info) => {
  // 倒れるまで長く待たないように、力尽きる寸前から始める。
  const { game } = start({ x: 110, y: 315, hour: 13, foes: [['walker', 110.9, 315]] })
  game.state.hero.hp = 1
  const save = info.outputPath('save.json')
  writeFileSync(save, pack(game.state))
  await session('fall', [`--save=${save}`, '--start=道にいます。'], async ({ play, log }) => {
    const shots: string[] = []
    await play('key Enter, wait 1')
    // 掴まれると命令が止まるので、起き上がるまで待ち直す。
    await expect(async () => {
      shots.push(...(await play('wait 4')).filter((l) => l.endsWith('.png')))
      expect(log()).toContain('体力100')
    }).toPass({ timeout: 120000, intervals: [0] })
    // 文の出る中央だけが明るく、隅は暗い画像。
    const word = await Promise.all(
      shots.map(
        async (f) =>
          (await light(page, f, [480, 340, 320, 40])) > 8 &&
          (await light(page, f, [0, 0, 400, 200])) < 7,
      ),
    )
    expect(word.filter(Boolean)).toHaveLength(1)
  })
})
