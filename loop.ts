import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { start } from './tools/director/play.ts'
import { readPhotos, select } from './tools/director/photos.ts'
import { act, open, pass } from './tools/playtest/session.ts'
import { parse } from './tools/playtest/command.ts'
const end = Date.now() + Number(process.argv[2]) * 1000, tag = process.argv[3]
const out: string[] = []
let n = 0, hung = 0
while (Date.now() < end) {
  const s = start(select(readPhotos(readFileSync('e2e/playtest.json', 'utf8')), ['grab'])[0]!).game.state
  const { page, close } = await open(s)
  try {
    await pass(page, 1)
    const shots: number[] = []
    const shot = async () => {
      const a = Date.now()
      // 固まっている最中の、プロセスごとのCPU使用率と、画面側が返事をするか。
      const look = setTimeout(() => {
        console.log(tag, 'STUCK 5s', execSync('top -b -d 1 -n 2 -w 200 -c | tail -n +12 | grep -E "chrom|node" | cut -c1-170 | tail -14').toString())
        const b = Date.now()
        void page.evaluate(() => 1).then(() => console.log(tag, 'ページの返事', Date.now() - b, 'ms'))
      }, 5000)
      try { await page.screenshot({ animations: 'disabled', timeout: 12000 }); shots.push(Date.now() - a); clearTimeout(look) }
      catch {
        hung++; shots.push(-1)
        const info = await page.evaluate(() => ({ mode: window.app.mode, started: Reflect.get(window.app, 'started'), anim: document.getAnimations().map((a) => [a.playState, a.pending, (a as any).animationName ?? (a as any).transitionProperty ?? 'waapi', (a.effect as KeyframeEffect).target?.className, a.currentTime]), q: [...document.querySelectorAll('.cover,.veil,.loading,.screens')].map((e) => e.className + (e as HTMLElement).hidden), vis: document.visibilityState }))
        const b = Date.now(); let again = 'ok'
        try { await page.screenshot({ timeout: 12000 }) } catch { again = 'ng' }
        console.log(tag, 'HANG', shots.length, again, Date.now() - b, JSON.stringify(info))
      }
    }
    let secs = 0
    for (const step of parse('key Enter, wait 3')) await act(page, step, async (d, film) => { secs += d; if (film) await shot(); return false }, shot)
    await shot()
    n++
    out.push(shots.join(','))
  } finally { await close() }
}
console.log(tag, 'runs', n, 'hung', hung, '|', out.join(' | '))
process.exit()
