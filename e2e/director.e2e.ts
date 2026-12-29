import { execFileSync, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'

test('1コマの試写と長いカットをどちらの順でもつなぎ直せる', () => {
  const info = test.info()
  if (!process.env.CI) {
    const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' })
    test.skip(
      !encoders.stdout?.includes('libx264') || spawnSync('ffprobe', ['-version']).status !== 0,
      '撮影用の FFmpeg と ffprobe が必要です。',
    )
  }
  const dir = info.outputPath('動画 出力')
  const path = join(info.outputDir, 'cuts.json')
  const cuts = [
    { id: 'a', title: 'open', seconds: 0.2 },
    { id: 'b', title: 'close', seconds: 1.2 },
  ]
  const run = () => {
    writeFileSync(path, JSON.stringify(cuts))
    return execFileSync(
      process.execPath,
      ['tools/director/main.ts', path, '--software', '--preview', '--verify', '--out-dir', dir],
      { encoding: 'utf8', stdio: 'pipe' },
    )
  }
  expect(run()).toContain('HERZGRAB.preview.mp4')
  cuts.reverse()
  expect(run().match(/再利用します/g)).toHaveLength(2)
})

test('撮影用の画面でも題字を本編と同じ位置と倍率で描く', async ({ page }) => {
  await page.route('**/__director', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__director')
  const title = async (scale: number, top = 0) => {
    await page.setViewportSize({ width: 640 * scale, height: 360 * scale + top * 2 })
    await page.evaluate(async (file) => {
      const camera: typeof import('../tools/director/camera.ts') = await import(file)
      await camera.title()
    }, '/tools/director/camera.ts')
    const mark = page.locator('.wordmark')
    await expect(mark.locator('.stone')).toBeVisible()
    await expect(mark.locator('.strike')).toBeVisible()
    expect(await mark.boundingBox()).toEqual({
      x: 110 * scale,
      y: 6 * scale + top,
      width: 420 * scale,
      height: 154 * scale,
    })
  }
  await title(3)
  await title(1)
  await title(2, 40)
})
