import { App, supported } from './app/app.ts'
import { el } from './ui/dom.ts'

const root = document.querySelector<HTMLElement>('#app')!
if (supported()) {
  await document.fonts.load('16px "Text"', 'あ').catch(() => undefined)
  const app = new App(root)
  if (import.meta.env.DEV) Object.assign(window, { app })
} else {
  const message = el(
    'section',
    'refuse',
    el('h2', '', 'ゲーム画面を表示できません'),
    el(
      'p',
      '',
      'WebGL 2 に対応したブラウザで、\nグラフィック アクセラレーションを有効にし、\nブラウザを再起動してください。',
    ),
  )
  message.setAttribute('role', 'alert')
  root.replaceChildren(message)
}
