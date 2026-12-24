import { test, expect } from '@playwright/test'
import { appendFileSync, readFileSync } from 'node:fs'
import type { Pos } from '../src/game/model'
const pos = ({ x, y, floor }: Pos) => ({ x, y, floor })
function parse(data: string) {
  const state: unknown = JSON.parse(data)
  if (
    !state ||
    typeof state !== 'object' ||
    !('tick' in state) ||
    typeof state.tick !== 'number' ||
    !('seed' in state) ||
    typeof state.seed !== 'number' ||
    !('player' in state)
  )
    throw Error('世界が不正')
  const p = state.player
  if (
    !p ||
    typeof p !== 'object' ||
    !('x' in p) ||
    typeof p.x !== 'number' ||
    !('y' in p) ||
    typeof p.y !== 'number' ||
    !('floor' in p) ||
    typeof p.floor !== 'number' ||
    !('hp' in p) ||
    typeof p.hp !== 'number'
  )
    throw Error('移動記録が不正')
  return {
    tick: state.tick,
    seed: state.seed,
    player: { x: p.x, y: p.y, floor: p.floor, hp: p.hp },
  }
}

// 実時間で操作する。死亡や補給の影響を分けるため、閉めた農家の中から出発。
test('四方位・三倍率・二品質を切替えながら60分間歩く', async ({ page }, info) => {
  const duration = Number(process.env.OSR_SECONDS ?? 3600) * 1000
  expect(Number.isFinite(duration)).toBe(true)
  expect(duration).toBeGreaterThan(0)
  // 24秒以上の短い予行でも全組を試す。一時間の本番は一分ごとに停止。
  const laps = duration < 24000 ? 1 : Math.max(24, Math.ceil(duration / 60000))
  const buffer = readFileSync('coverage/farm.json')
  const g = parse(buffer.toString('utf8'))
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // 製品に計測用の入口を設けず、地形の描画へ渡した投影の値を控える。
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const names = new WeakMap<WebGLUniformLocation, string>()
    const find: typeof gl.getUniformLocation = Reflect.get(gl, 'getUniformLocation')
    const send: typeof gl.uniform4f = Reflect.get(gl, 'uniform4f')
    gl.getUniformLocation = function (program, name) {
      const at = find.call(this, program, name)
      if (at) names.set(at, name)
      return at
    }
    gl.uniform4f = function (at, x, y, z, w) {
      if (at && names.get(at) === 'projection')
        document.documentElement.dataset.projection = JSON.stringify([x, y, z])
      send.call(this, at, x, y, z, w)
    }
  })
  await page.goto('/')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click({ timeout: 60000 })
  await click('世界を選ぶ')
  const pick = page.waitForEvent('filechooser')
  await click('取り込む')
  await (
    await pick
  ).setFiles({
    name: 'farm.json',
    mimeType: 'application/json',
    buffer,
  })
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await page.mouse.move(640, 360)
  async function exported() {
    const got = page.waitForEvent('download', { timeout: 60000 })
    await click('書き出す')
    const file = await (await got).path()
    return readFileSync(file, 'utf8')
  }
  let elapsed = 0,
    round = 0,
    tick = 0,
    changes = 0
  let last = pos(g.player)
  const views = new Set<string>()
  // 農家の中の倍率。
  let previous = 32
  async function walk() {
    // 一倍率で四方を見る。端の倍率からは折り返し、余分な入力を送らない。
    const angle = [300, 210, 120, 30][round % 4]!
    const k = [40, 32, 24, 24, 32, 40][Math.floor(round / 4) % 6]!
    const low = Math.floor(round / 12) % 2 === 1
    await page.keyboard.press('q')
    if (k !== previous) {
      await page.mouse.move(640, 360)
      await page.mouse.wheel(0, k > previous ? -150 : 150)
      previous = k
    }
    const view = await page.waitForFunction(
      (expected) => {
        const projection: unknown = JSON.parse(
          document.documentElement.dataset.projection ?? 'null',
        )
        if (!Array.isArray(projection)) return null
        const [x, y, size] = projection.map(Number)
        const prefs: unknown = JSON.parse(localStorage.getItem('road-settings') ?? 'null')
        if (
          !prefs ||
          typeof prefs !== 'object' ||
          !('low' in prefs) ||
          typeof prefs.low !== 'boolean'
        )
          throw Error('描画設定が不正')
        const azimuth = (360 + Math.round((Math.atan2(-y!, x!) * 180) / Math.PI)) % 360
        if (azimuth !== expected.angle || size !== expected.k) return null
        return {
          angle: azimuth,
          k: size,
          low: prefs.low,
        }
      },
      { angle, k },
      { timeout: 30000 },
    )
    const actual = await view.jsonValue()
    await view.dispose()
    expect(actual).toEqual({ angle, k, low })
    views.add(JSON.stringify(actual))
    const begun = performance.now()
    const end = begun + duration / laps
    let i = 0
    while (performance.now() < end) {
      const key = ['w', 'd', 's', 'a'][i++ % 4]!
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.down(key)
      // oxlint-disable-next-line no-await-in-loop
      await page.waitForTimeout(Math.max(20, Math.min(1950, end - performance.now())))
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.up(key)
    }
    elapsed += performance.now() - begun
    await page.keyboard.press('Escape')
    const state = parse(await exported())
    expect(state.player.hp).toBeGreaterThan(0)
    expect(state.tick).toBeGreaterThan(tick)
    const here = pos(state.player)
    if (Math.hypot(last.x - here.x, last.y - here.y) > 0.05) changes++
    last = here
    tick = state.tick
    appendFileSync(
      info.outputPath('walk.jsonl'),
      JSON.stringify({ round, tick, elapsed, here, hp: state.player.hp, ...actual, errors }) + '\n',
    )
    if (round % 12 === 11 && round + 1 < laps) {
      await click('設定')
      const label = Math.floor(round / 12) % 2 ? '入' : '切'
      await click('軽量描画　' + label)
      await expect(
        page.getByRole('button', { name: '軽量描画　' + (low ? '切' : '入') }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
    }
    await click('再開')
    round++
  }
  while (round < laps) {
    // oxlint-disable-next-line no-await-in-loop
    await walk()
  }
  await page.screenshot({ path: info.outputPath('finish.png') })
  await page.keyboard.press('Escape')
  // 再開した時点では世界が進む。直前の確定状態を停止画面と保存枠から一度ずつ書き出す。
  const paused = await exported()
  await click('保存してタイトルへ')
  await click('世界を選ぶ')
  const stored = await exported()
  expect(stored === paused, '最後の停止時と読み直した世界が一致する').toBe(true)
  await click('戻る')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('Escape')
  const saved = parse(await exported())
  const stopped = parse(paused).tick
  expect(stopped).toBeGreaterThanOrEqual(tick)
  expect(saved.tick).toBeGreaterThanOrEqual(stopped)
  expect(saved.seed).toBe(518)
  expect(errors).toEqual([])
  expect(changes).toBeGreaterThan(round / 2)
  expect(elapsed).toBeGreaterThanOrEqual(duration)
  if (laps >= 24) expect(views.size).toBe(24)
  console.log({
    elapsed,
    tick,
    round,
    changes,
    views: views.size,
    stopped,
    bytes: Buffer.byteLength(stored),
    resumed: saved.tick,
  })
})
