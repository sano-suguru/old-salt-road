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
