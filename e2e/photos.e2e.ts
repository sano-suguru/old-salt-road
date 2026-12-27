import { test, expect } from '@playwright/test'
import { readPhotos } from '../tools/director/photos.ts'

test('撮影室で設定を保存し、再読み込み後も同じ構図で撮影できる', async ({ page }) => {
  test.setTimeout(300000)
  await page.goto('/tools/director/studio.html')
  const preset = page.locator('#preset')
  await preset.selectOption({ label: '騎士団長ヴォルフラム' })
  await page.getByLabel('天候').selectOption('rain')
  page.once('dialog', async (dialog) => {
    await dialog.accept('雨の決闘')
  })
  await page.getByRole('button', { name: 'お気に入り登録' }).click()
  await expect(preset.locator('option:checked')).toHaveText('★ 雨の決闘')
  await page.reload()
  await preset.selectOption({ label: '★ 雨の決闘' })
  const settings = readPhotos(await page.locator('textarea').inputValue())[0]!
  expect(settings).toMatchObject({ weather: 'rain', subject: 'wolfram', camera: [0, 0, 1, 57] })
  await page.getByRole('button', { name: '撮影する' }).click()
  await expect(page.locator('output')).toContainText('撮影しました', { timeout: 260000 })
  const result = await page.locator('img').evaluate(async (el: HTMLImageElement) => {
    await el.decode()
    return [el.naturalWidth, el.naturalHeight, el.src.startsWith('data:image/png;base64,')]
  })
  expect(result).toEqual([1280, 720, true])
  await expect(page.getByRole('link', { name: 'PNGを保存' })).toHaveAttribute(
    'download',
    settings.id + '-0.png',
  )
})
