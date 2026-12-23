import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { encounter } from './omens'

declare global {
  interface Window {
    omen: ReturnType<typeof encounter>
  }
}

// シード518で前後の位置が近い場合、方向字幕は左右だけを示す。
const angles = [30, 120, 210, 300]
const calls = [
  [1, '食屍鬼', '背を縮める', 21, '右手前 左手前 左奥 右奥'],
  [2, '首のない軍馬', '蹄が地面を掻く', 30, '左奥 右奥 右手前 左手前'],
  [3, '納骨堂の巨人', '籠が軋む', 36, '右手前 左手前 左奥 右奥'],
  [4, '溺死者', '縄が張る', 24, '左手前 左 右奥 右'],
  [7, '死んだ猟犬', '鉄輪が鳴る', 14, '左 右奥 右 左手前'],
  [9, '黒騎士', '甲冑が軋む', 30, '左奥 右奥 右手前 左手前'],
  [10, '人狼', '唸り声', 17, '左 右奥 右 左手前'],
  [11, 'トロール', '棒を振り上げる', 33, '右手前 左手前 左奥 右奥'],
  [12, 'ワイバーン', '翼をたたむ', 48, '右奥 右手前 左手前 左奥'],
  [13, 'ガーゴイル', '翼を広げる', 27, '右奥 右手前 左手前 左奥'],
  [15, 'バジリスク', '頭が持ち上がる', 24, '左手前 左奥 右奥 右手前'],
  [16, '水馬', '水草が揺れる', 33, '左手前 左 右奥 右'],
] as const

for (const [id, name, call, ticks, headings] of calls) {
  test('軽量設定と消音時の攻撃予告を検証する　' + name, async ({ page, turn }, info) => {
    await page.goto('/e2e/hazards.ts')
    await page.evaluate(async (n) => {
      const { encounter } = await import('./omens.ts')
      window.omen = encounter(n)
    }, id)
    const rows = []
    const all = process.env.OSR_OMENS === '1'
    for (const k of all ? [12, 16, 24] : [12]) {
      for (const angle of all ? angles : [30]) {
        // oxlint-disable-next-line no-await-in-loop
        const { pair, row } = await page.evaluate((view) => window.omen(view.k, view.angle), {
          k,
          angle,
        })
        rows.push(row)
        // oxlint-disable-next-line no-await-in-loop
        await Promise.all(
          [pair.inner, pair.outer].map((data, i) =>
            writeFile(
              info.outputPath(pair.name + '-' + (i + 1) + '.png'),
              Buffer.from(data, 'base64'),
            ),
          ),
        )
      }
      // oxlint-disable-next-line no-await-in-loop
      if (all && k !== 24) await turn()
    }
    await writeFile(info.outputPath('index.json'), JSON.stringify(rows, null, 2))
    console.table(rows)
    for (const row of rows) {
      const { k, angle } = row
      const shot = [name, k, angle].join('/')
      expect.soft(row.windup, shot).toBe(ticks)
      expect.soft(row.caption, shot).toBe(headings.split(' ')[angles.indexOf(angle)] + '・' + call)
      expect
        .soft(row.front, shot + ' 前方')
        .toBeGreaterThanOrEqual(k === 12 ? 5 : k === 16 ? 6 : 12)
      // 北塔では羽が画面外に出る。町の門は120度で翼を、210度で影を隠す。
      const outside = id === 12 && ((angle === 30 && k > 12) || (angle === 300 && k === 24))
      if (!outside && !(id === 13 && angle === 120)) {
        expect
          .soft(row.contrast, shot + ' 構えた部位')
          .toBeGreaterThanOrEqual([2, 3, 7, 9].includes(id) ? 4 : 1)
      }
      if (id === 12 || (id === 13 && angle !== 210)) {
        expect.soft(row.shadow, shot + ' 進路の影').toBeGreaterThan(0)
      }
      if ([2, 3, 7, 9].includes(id)) {
        expect.soft(row.change, shot + ' 予告中の姿勢変化').toBeGreaterThanOrEqual(4)
      }
    }
  })
}
