import { mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { oneOf } from '../../src/core/keys.ts'
import { prepareArt } from '../art.ts'
import { usage } from '../usage.ts'
import { open } from './browser.ts'

usage(`node tools/director/view.ts [village|field|flower …] [--hour 時刻]
高い所からの眺めを、ゲームに出る名札と文章を付けたまま撮る。場所を省くと3か所とも撮る。時刻を省くと23時になる。
保存先は coverage/shots/view-<場所>-<時刻>.png。同じ名前の画像は上書きする。`)

const places = ['village', 'field', 'flower'] as const
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { hour: { type: 'string', default: '23' } },
})
const chosen = positionals.map((p) => {
  if (!oneOf(places, p)) throw Error(`眺めがありません: ${p}`)
  return p
})
const hour = Number(values.hour)
if (!values.hour.trim() || !(hour >= 0 && hour < 24))
  throw Error('時刻は0以上24未満で指定してください')

await prepareArt()
mkdirSync('coverage/shots', { recursive: true })
const browser = await open(false),
  { page } = browser
try {
  await page.addStyleTag({ url: '/src/ui/style.css' })
  for (const place of chosen.length ? chosen : places) {
    // oxlint-disable-next-line no-await-in-loop -- 1つの画面で順に開く。
    await page.evaluate(
      async ({ target, time }) => {
        const { outlookPanel } = await import('../../src/ui/panels/outlook.ts')
        const { Screens } = await import('../../src/ui/screens.ts')
        const { Game } = await import('../../src/sim/game.ts')
        const { newState } = await import('../../src/sim/state.ts')
        // 撮るたびに同じ絵になるように、鼓動の光が野に出た時で止める。
        window.requestAnimationFrame = (paint) => window.setTimeout(paint, 0, 900)
        const state = newState(1, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 })
        state.time = time
        state.flags['stakesKnown'] = 1
        const layer = document.createElement('div')
        layer.className = 'screens'
        document.body.replaceChildren(layer)
        const root = outlookPanel(new Game(state), target, 1, () => {})
        new Screens(layer).push({ name: 'outlook', root })
      },
      { target: `post/${place}`, time: hour },
    )
    // oxlint-disable-next-line no-await-in-loop -- 名札は、絵を読み終えると付く。
    await page.locator('.outlook .far span').first().waitFor()
    // oxlint-disable-next-line no-await-in-loop -- 名札が付いた直後の描画を待つ。
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)))
    const path = `coverage/shots/view-${place}-${values.hour}.png`
    // oxlint-disable-next-line no-await-in-loop -- 次の眺めを開く前に撮る。
    await page.screenshot({ path, animations: 'disabled' })
    console.log(path)
  }
} finally {
  await browser.close()
}
