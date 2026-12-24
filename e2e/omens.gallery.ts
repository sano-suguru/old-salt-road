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
    for (const k of all ? [20, 24, 32] : [20]) {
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
      if (all && k !== 32) await turn()
    }
    await writeFile(info.outputPath('index.json'), JSON.stringify(rows, null, 2))
    console.table(rows)
    for (const row of rows) {
      const { k, angle } = row
      const shot = [name, k, angle].join('/')
      expect.soft(row.windup, shot).toBe(ticks)
      expect.soft(row.caption, shot).toBe(headings.split(' ')[angles.indexOf(angle)] + '・' + call)
      // 体の構えは、待っている姿とも構え始めの姿とも違って見える。
      const enough = (k * k) / 24
      expect.soft(row.pose, shot + ' 構え').toBeGreaterThan(enough)
      expect.soft(row.change, shot + ' 予告中の姿勢変化').toBeGreaterThan(enough / 2)
      // 210度は砦の門を裏から見る向き。屋根を外さないため、主人公と影は門の陰になる。
      const behind = id === 13 && angle === 210
      if ((id === 12 || id === 13) && !behind)
        expect.soft(row.shadow, shot + ' 進路の影').toBeGreaterThan(0)
    }
  })
}
