import { App, supported } from './app/app.ts'
import { el } from './ui/dom.ts'
import './ui/style.css'

const root = document.querySelector<HTMLElement>('#app')!
if (supported()) {
  await document.fonts.load('16px "Text"', 'あ').catch(() => undefined)
  const app = new App(root)
  if (import.meta.env.DEV) Object.assign(window, { app })
} else
  root.append(
    el(
      'p',
      'refuse',
      'この端末では遊べません。WebGL 2 に対応したブラウザで、ハードウェアの描画を有効にして開いてください。',
    ),
  )
