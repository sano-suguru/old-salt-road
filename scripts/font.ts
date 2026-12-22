// フォントの登録だけでは欠字を見抜けない。実際のブラウザで字形を照合する。
import { chromium } from '@playwright/test'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : {})
try {
  const page = await browser.newPage()
  const result = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 36
    const pen = canvas.getContext('2d')!
    pen.font = '28px sans-serif'
    const glyphs = Array.from('旧塩街道あきカナ ', (letter) => {
      pen.clearRect(0, 0, 36, 36)
      pen.fillText(letter, 2, 29)
      return canvas.toDataURL()
    })
    return {
      distinct: new Set(glyphs).size === glyphs.length,
      webgl: !!document.createElement('canvas').getContext('webgl2'),
    }
  })
  if (!result.distinct) throw new Error('日本語を描き分けられません')
  if (!result.webgl) throw new Error('WebGL 2 を使えません')
  console.log('Chromium で漢字・仮名の描き分けと WebGL 2 を確認')
} finally {
  await browser.close()
}
