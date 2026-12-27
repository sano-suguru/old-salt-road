import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import type { Cut } from './story.ts'

export async function open(software: boolean) {
  const server = await createServer({ mode: 'e2e', server: { host: '127.0.0.1', port: 0 } })
  try {
    await server.listen()
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    const browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
    })
    try {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
      page.on('pageerror', (e) => console.error(e))
      // ゲームのメニューや自動保存、実時間の描画ループは起動しない。
      await page.route('**/__director', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
      )
      await page.goto(server.resolvedUrls!.local[0] + '__director')
      return {
        page,
        async close() {
          try {
            await browser.close()
          } finally {
            await server.close()
          }
        },
      }
    } catch (e) {
      await browser.close()
      throw e
    }
  } catch (e) {
    await server.close()
    throw e
  }
}

export async function capture(page: Page, cut: Cut, skip: number) {
  const file = '/tools/director/camera.ts'
  return page.evaluateHandle(
    async (args) => {
      const camera: typeof import('./camera.ts') = await import(args.file)
      if ('title' in args.cut) await camera.title()
      return camera.prepare(args.cut, args.skip)
    },
    { file, cut, skip },
  )
}
