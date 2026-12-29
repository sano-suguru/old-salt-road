import { entriesOf } from '../core/keys.ts'
import { still, type Command, type Input } from '../sim/input.ts'
import type { Action, Settings } from './settings.ts'

// キーとマウスを、1 tick 分の操作に直す。押した瞬間の操作は、次の tick まで取っておく。
export type Aim = { angle: number; far: number; height: number }
export class Controls {
  private down = new Set<string>()
  private taps = new Set<Action>()
  private buttons = new Set<number>()
  private clicks = new Set<number>()
  private commands: Command[] = []
  mouse = { x: 0, y: 0, used: false, at: 0 }
  private crouching = false
  private pressed = 0
  settings: Settings
  // 画面を開いている間は、操作を世界へ渡さない。
  live = false
  ontap: (a: Action) => void = () => {}
  // 建てる所を決めている間など、クリックを別の用途に使う時は true を返す。
  onclick: (button: number) => boolean = () => false
  onescape: () => void = () => {}
  onwheel: (by: number) => void = () => {}
  constructor(target: HTMLElement, settings: Settings) {
    this.settings = settings
    addEventListener('keydown', (e) => {
      if (!this.live) return
      const a = this.actionOf(e.code)
      if (e.code === 'Escape') {
        e.preventDefault()
        this.onescape()
        return
      }
      if (!a) return
      e.preventDefault()
      if (e.repeat) return
      this.down.add(e.code)
      this.taps.add(a)
      if (a === 'crouch' && this.settings.hold) this.crouching = !this.crouching
      this.ontap(a)
    })
    addEventListener('keyup', (e) => this.down.delete(e.code))
    addEventListener('mousemove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, used: true, at: performance.now() }
    })
    target.addEventListener('mousedown', (e) => {
      if (!this.live) return
      this.mouse = { x: e.clientX, y: e.clientY, used: true, at: performance.now() }
      e.preventDefault()
      if (this.onclick(e.button)) return
      this.buttons.add(e.button)
      if (e.button === 0) this.pressed = performance.now()
    })
    addEventListener('mouseup', (e) => {
      // 短く押して離すと普通の一撃、押し続けると強い一撃になる。
      if (this.live && e.button === 0 && this.pressed > 0) this.clicks.add(0)
      if (e.button === 0) this.pressed = 0
      this.buttons.delete(e.button)
    })
    target.addEventListener('contextmenu', (e) => e.preventDefault())
    target.addEventListener(
      'wheel',
      (e) => {
        if (this.live && e.deltaY) this.onwheel(Math.sign(e.deltaY))
      },
      { passive: true },
    )
  }
  private actionOf(code: string): Action | undefined {
    for (const [a, c] of entriesOf(this.settings.keys)) if (c === code) return a
    return undefined
  }
  held(a: Action) {
    return this.down.has(this.settings.keys[a])
  }
  // 復帰や画面の切り替えの後に、押しっぱなしの判定を残さない。
  clear() {
    this.down.clear()
    this.taps.clear()
    this.buttons.clear()
    this.clicks.clear()
    this.pressed = 0
    this.commands.length = 0
  }
  stand() {
    this.crouching = false
  }
  send(c: Command) {
    this.commands.push(c)
  }
  // 画面の向きに合わせて歩く向きを回し、1 tick 分を取り出す。
  take(angle: number, aim: Aim, ranged: boolean): Input {
    const i = still()
    if (this.live) {
      const u = Number(this.held('right')) - Number(this.held('left')),
        v = Number(this.held('down')) - Number(this.held('up'))
      const n = Math.hypot(u, v) || 1,
        c = Math.cos(angle),
        s = Math.sin(angle)
      i.mx = (u * c + v * s) / n
      i.my = (v * c - u * s) / n
      i.run = this.held('run')
      i.crouch = this.settings.hold ? this.crouching : this.held('crouch')
      if (i.run && n > 0 && (u || v) && i.crouch) {
        this.crouching = false
        i.crouch = false
      }
      const recent = performance.now() - this.mouse.at < 2500
      // しばらく動かしていなくても、攻撃、押す、投げる時は、画面に見えている照準へ向く。
      const acts =
        this.buttons.size > 0 ||
        this.clicks.size > 0 ||
        this.commands.some((o) => o.do === 'quick' || o.do === 'cast') ||
        this.taps.has('heavy') ||
        this.taps.has('shove')
      i.aimed = this.mouse.used && (recent || acts)
      i.aim = aim.angle
      i.far = aim.far
      i.height = aim.height
      i.guard = !ranged && this.buttons.has(2)
      // 弓と石弓は、押している間だけ構え、離すと放つ。
      i.draw = ranged && this.buttons.has(0)
      i.attack = !ranged && this.clicks.has(0)
      const long = !ranged && this.pressed > 0 && performance.now() - this.pressed > 240
      i.heavy = this.taps.has('heavy') || long
      if (long) this.pressed = 0
      i.dodge = this.taps.has('dodge')
      i.shove = this.taps.has('shove')
    }
    i.commands = this.commands.splice(0)
    this.taps.clear()
    this.clicks.clear()
    return i
  }
}
