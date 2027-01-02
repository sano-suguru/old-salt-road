import { clamp, dist } from '../core/math.ts'
import { H, project, unproject, viewport, W, type View } from '../render/screen.ts'
import { foeOf } from '../sim/data/foes.ts'
import type { Game } from '../sim/game.ts'
import type { Command } from '../sim/input.ts'
import { offers, type Offer } from '../sim/offers.ts'
import { rate, type Built } from '../sim/state.ts'
import { apply, step } from '../sim/step.ts'
import { armOf } from '../sim/strike.ts'
import { canBuild, plans } from '../sim/works.ts'
import { screenAir, type ScreenName } from '../sound/ambience.ts'
import type { Sound } from '../sound/index.ts'
import type { Hud } from '../ui/hud.ts'
import { glintAt } from '../view/objects.ts'
import type { Look, Scene } from '../view/scene.ts'
import type { Aim, Controls } from './controls.ts'
import { denied, keyOf, Order } from './order.ts'
import type { Settings } from './settings.ts'

// 普段の操作は、描画が遅れても一度に3 tickまで進める。
const most = 3
export class Play {
  readonly game: Game
  readonly scene: Scene
  private hud: Hud
  private controls: Controls
  private sound: Sound
  private settings: Settings
  private late = 0
  private freeze = 0
  private list: Offer[] = []
  private denied: Offer | undefined
  private pick = 0
  private pinned = ''
  private near = { x: 0, y: 0, layer: 0 }
  private order = new Order()
  // 建てる物を選んで、置く所を決めている間。
  placing: { kind: Built['kind']; turn: number } | undefined
  seconds = 0
  paused = true
  // 直前の数秒に、敵に追われていたか。案内を控える。
  private alarm = 0
  // すぐそばまで追われているか。
  private pressed = false
  onnews: (n: Game['news'][number]) => void = () => {}
  // 流している結末。世界は止まっていても、結末の音は鳴らす。
  finale: ScreenName | undefined
  constructor(
    game: Game,
    scene: Scene,
    hud: Hud,
    controls: Controls,
    sound: Sound,
    settings: Settings,
  ) {
    this.game = game
    this.scene = scene
    this.hud = hud
    this.controls = controls
    this.sound = sound
    this.settings = settings
    scene.enter(game)
    hud.reset(game)
  }
  hearing() {
    return this.finale ? screenAir(this.finale) : this.scene.hearing(this.game, this.paused)
  }
  view(): View {
    const c = this.scene.stage.canvas
    return viewport(c.width, c.height, this.settings.integer)!
  }
  // 世界の点を、ページの上の位置へ直す。
  page(x: number, y: number, z: number) {
    const p = project(this.scene.camera, x, y, z),
      v = this.view(),
      { canvas } = this.scene.stage
    return {
      x: ((v.x + v.w * (0.5 + p.x / W)) * canvas.clientWidth) / canvas.width,
      y: ((v.y + v.h * (0.5 + p.y / H)) * canvas.clientHeight) / canvas.height,
    }
  }
  private cursor() {
    const { canvas } = this.scene.stage,
      v = this.view(),
      { mouse } = this.controls
    return {
      x: (((mouse.x * canvas.width) / canvas.clientWidth - v.x) / v.w - 0.5) * W,
      y: (((mouse.y * canvas.height) / canvas.clientHeight - v.y) / v.h - 0.5) * H,
    }
  }
  spot() {
    const c = this.cursor()
    return unproject(this.scene.camera, c.x, c.y, this.game.state.hero.z)
  }
  // カーソルの下に見えている敵がいれば、体の高さで狙う所を決める。
  target: 'head' | 'body' | 'leg' | undefined
  private aim(): Aim {
    const { hero } = this.game.state,
      c = this.cursor(),
      { camera } = this.scene
    this.target = undefined
    let best = Infinity,
      out: Aim | undefined
    for (const f of this.game.active) {
      if (f.dead !== undefined || f.form['hidden'] || !this.scene.seen(f.id)) continue
      const d = foeOf(f.kind),
        low = project(camera, f.x, f.y, f.z + (f.aloft ?? 0)),
        high = project(camera, f.x, f.y, f.z + (f.aloft ?? 0) + d.tall)
      const wide = Math.max(d.r * camera.k, 7) + 3
      const u = Math.abs(c.x - (low.x + high.x) / 2),
        v = (low.y - c.y) / Math.max(6, low.y - high.y)
      if (u > wide || v < -0.25 || v > 1.25) continue
      const s = Math.hypot(f.x - hero.x, f.y - hero.y)
      if (s > best) continue
      best = s
      const height = v > 0.76 ? 1 : v < 0.34 ? -1 : 0
      this.target = height > 0 ? 'head' : height < 0 ? 'leg' : 'body'
      out = { angle: Math.atan2(f.y - hero.y, f.x - hero.x), far: s, height }
    }
    if (out) return out
    const p = this.spot()
    return {
      angle: Math.atan2(p.y - hero.y, p.x - hero.x),
      far: Math.hypot(p.x - hero.x, p.y - hero.y),
      height: 0,
    }
  }
  send(c: Command) {
    // 画面を開いて止めている間も、選んだ操作はすぐに効かせる。
    if (this.paused) {
      apply(this.game, c)
      this.after()
    } else this.controls.send(c)
  }
  private after() {
    const { game } = this
    this.scene.tick(game)
    this.cues.push(...game.cues)
    for (const c of game.cues) if (c.name === 'nail' && c.door) this.order.boarded(c.door)
    for (const n of game.news) {
      if (n.kind === 'say') this.hud.say(n.text, this.seconds, n.stopped)
      else if (n.kind === 'resume') this.hud.resume(n.act)
      else if (n.kind === 'hint') this.hud.ask(game, n.id)
      else if (n.kind === 'freeze') this.freeze = Math.max(this.freeze, n.ticks)
      this.onnews(n)
    }
  }
  private cues: Game['cues'] = []
  use() {
    this.order.boarded()
    // 画面に出ている行動を、必ず始める。
    const o = this.list[this.pick]
    const { task } = this.game.state.hero
    // 続けて押した時に同じ行動ができるよう、選んだ物を保つ。覗いた後は、戸を開ける方へ戻す。
    if (o) this.pinned = o.act === 'peek' ? '' : keyOf(o)
    // 作業の間にもう一度押すと、手を止める。すぐ終わる行動は、続けて押しても止めない。
    if (task && (task.act !== 'peeking' || o?.act === 'peek')) {
      if (task.need > 30) this.controls.send({ do: 'stop' })
    } else if (o) {
      // 次の描画まで時間がかかっても、その間に行き先の地面を用意する。
      if (o.act === 'pass' && !o.why) this.scene.preparePass(this.game, o.target, o.data, true)
      this.controls.send({
        do: 'use',
        act: o.act,
        target: o.target,
        ...(o.data === undefined ? {} : { data: o.data }),
      })
    } else if (
      this.pressed &&
      !task &&
      !this.placing &&
      !this.denied &&
      !this.list.length &&
      offers(this.game).some((v) => v.act === 'store' && !v.why)
    )
      this.hud.say('今は漁れない', this.seconds)
  }
  private chose = -9
  private picked = false
  private gone = 0
  // ホイールで行動を選ぶ。行動が出ている間と選んだ直後は、画面の拡大に使わせない。
  choose(by: number) {
    const { task } = this.game.state.hero
    if (task && task.act !== 'peeking' && this.list.length) return true
    if (this.list.length) this.chose = this.seconds
    if (this.list.length < 2) return this.seconds - this.chose < 1.5
    this.order.boarded()
    this.hud.did(this.game, 'choose')
    this.pick = (Math.max(this.pick, by < 0 ? 0 : -1) + by + this.list.length) % this.list.length
    this.pinned = keyOf(this.list[this.pick]!)
    this.picked = true
    return true
  }
  advance(dt: number) {
    const { game, controls } = this
    if (this.paused) {
      controls.take(0, { angle: 0, far: 1, height: 0 }, false)
      return
    }
    const previous = this.list[this.pick]
    // 通路を使い始めた後は、移動が終わるまでの分だけ描画の遅れを取り戻す。
    const { task } = game.state.hero
    const pass = !this.freeze && task?.act === 'pass' ? task : undefined
    const limit = pass ? clamp(pass.need - pass.t, 1, rate / 3) : most
    this.late = Math.min(this.late + dt * rate, limit)
    while (this.late >= 1) {
      this.late--
      if (this.freeze > 0) {
        this.freeze--
        continue
      }
      const input = controls.take(this.scene.eye.angle, this.aim(), !!armOf(game.state.hero).shot)
      if (this.placing) {
        input.attack = input.heavy = input.guard = input.draw = false
      }
      if (input.mx || input.my) this.hud.did(game, 'move')
      if (input.attack || input.heavy) this.hud.did(game, 'attack')
      if (input.guard) this.hud.did(game, 'guard')
      const drawing = game.state.hero.act?.name === 'draw'
      step(game, input)
      if (drawing && game.state.hero.act?.name === 'loose') this.hud.did(game, 'shoot')
      this.after()
      if (game.active.some((f) => f.dead === undefined && f.mind === 'chase'))
        this.alarm = this.seconds + 5
      // 行動の一覧は、選んでいた物を保つ。
      const { hero } = game.state
      this.pressed = game.active.some(
        (f) =>
          f.dead === undefined && f.mind === 'chase' && f.layer === hero.layer && dist(f, hero) < 6,
      )
      const open = hero.dead === undefined && !this.placing ? offers(game) : undefined
      this.list = open ? this.order.arrange(open, hero, this.pressed) : []
      this.denied = open && denied(open, (id) => game.doorOf.has(id), this.pressed)
      // 覗いている間は、その戸でできることだけを出す。
      const eyed = hero.task?.act === 'peeking' ? hero.task.target : undefined
      if (eyed) {
        this.list = this.list.filter((o) => o.target === eyed && o.act !== 'peek')
        this.denied = undefined
      }
      const at = this.list.findIndex((o) => keyOf(o) === this.pinned)
      // ホイールで選んだ行動が消えた直後は、何も選ばない。残った先頭の行動を、代わりにしてしまう。
      if (at >= 0 || !this.picked) this.gone = this.seconds
      else if (this.seconds - this.gone > 1.5) this.picked = false
      this.pick = at < 0 && this.picked ? -1 : Math.max(0, at)
      // 掴まれるなどで一度消えた行動は、戻るまで覚えておく。離れたら忘れる。
      if (at >= 0) this.near = { x: hero.x, y: hero.y, layer: hero.layer }
      else if (this.near.layer !== hero.layer || dist(this.near, hero) > 1.6) {
        this.pinned = ''
        this.picked = false
      }
      // 掴まれた場合も、残り時間を次の操作に持ち越さない。
      if (pass && hero.task !== pass) {
        this.late = 0
        break
      }
      if (this.paused) break
    }
    // 通路の案内が出たら、周囲の建物の転送が並ぶ前に行き先の部品を頼む。
    const offer = this.list[this.pick]
    if (offer?.act === 'pass' && !offer.why && offer.target !== previous?.target && !pass)
      this.scene.preparePass(game, offer.target, offer.data)
  }
  draw(dt: number, now: number, hidden = false) {
    this.seconds = now
    const { game, scene, settings, hud } = this,
      { hero } = game.state
    const look: Look = {
      bright: settings.bright,
      shake: settings.shake,
      flash: settings.flash,
      gore: settings.gore ? 1 : 0.35,
      wide: (settings.wide * Math.PI) / 180,
      outline: settings.outline,
      light: settings.light,
    }
    const k = this.paused || this.freeze ? 1 : clamp(this.late)
    let why: string | undefined
    if (this.placing) {
      const { kind, turn } = this.placing,
        p = this.spot(),
        far = Math.hypot(p.x - hero.x, p.y - hero.y),
        n = Math.min(1, 2.6 / Math.max(0.1, far))
      const x = hero.x + (p.x - hero.x) * n,
        y = hero.y + (p.y - hero.y) * n
      scene.ghost = {
        id: 0,
        kind,
        layer: hero.layer,
        x,
        y,
        z: game.space.stand(hero.layer, x, y, hero.z),
        turn,
        hp: 1,
      }
      why = canBuild(game, kind, x, y)
    } else scene.ghost = undefined
    const selected = this.paused || hidden ? undefined : this.list[this.pick]
    const glint = selected && glintAt(game, selected)
    const shot = scene.frame(game, k, now, dt, look, glint)
    scene.stage.draw(hidden ? { ...shot, hidden } : shot)
    this.sound.frame(this.hearing(), [...this.cues, ...scene.extra.splice(0)], dt)
    this.cues = []
    if (hidden) return
    const o = this.list[this.pick] ?? this.denied
    const at = o
      ? this.page(
          o.p.x,
          o.p.y,
          // 覗いた先に立つ者の顔に重ねない。
          (o.p.layer === hero.layer ? o.p.z : hero.z) +
            (hero.task?.act === 'peeking' ? -0.6 : 1.15),
        )
      : undefined
    const body = (p: { x: number; y: number; z: number }, tall: number, folk = false) => ({
      folk,
      ...this.page(p.x, p.y, p.z + tall),
      foot: this.page(p.x, p.y, p.z).y,
    })
    // 振り上げた大槌の先まで、操作案内の下に空けておく。
    const own = body(hero, game.flag('maulUp') ? 3.2 : 2),
      foes = game.active.filter(
        (f) =>
          f.dead === undefined &&
          (f.mind === 'chase' || f.act) &&
          !f.form['hidden'] &&
          this.scene.seen(f.id) &&
          f.layer === hero.layer &&
          dist(f, hero) < 6,
      )
    const nearby = foes.map((f) => {
      // 天井から下がる者は、頭の上を塞ぐ。
      const hung = f.kind === 'lodger' && !!f.aloft
      return body({ ...f, z: f.z + (hung ? 1.7 : 0) }, hung ? f.aloft! - 1.7 : foeOf(f.kind).tall)
    })
    // 戸の取っ手や、選んだ火の芯に操作の文字を重ねない。
    if (glint) nearby.push(body({ ...glint, z: glint.z - 0.2 }, 0.4))
    // 棚などを選んでいる時も、そばで作業する人の顔と手を隠さない。
    for (const offer of this.denied ? [...this.list, this.denied] : this.list)
      if (offer.act === 'talk' && scene.seen(`folk/${offer.target}`))
        nearby.push(body(offer.p, 1.85, true))
    const where =
      hero.task && !o
        ? own
        : at && { x: clamp(at.x, 90, innerWidth - 90), y: clamp(at.y, 40, innerHeight - 80) }
    hud.note(this.placing ? (why ?? plans[this.placing.kind].name) : '', !!why)
    hud.frame(
      game,
      now,
      this.paused ? [] : this.list,
      this.paused ? undefined : this.denied,
      this.pick,
      where,
      own,
      nearby,
      this.sound.captions(),
      now > this.alarm,
      this.pressed,
      this.order.complete(this.list[this.pick]),
    )
    this.reticle()
  }
  // 決めた所に建てる。続けて置けるように、選んだ物は残す。
  raise() {
    const { ghost } = this.scene
    if (!ghost) return
    const why = canBuild(this.game, ghost.kind, ghost.x, ghost.y)
    if (why) this.hud.say(why, this.seconds)
    else this.send({ do: 'build', kind: ghost.kind, x: ghost.x, y: ghost.y, turn: ghost.turn })
  }
  private reticle() {
    const { reticle } = this.hud,
      { mouse } = this.controls,
      { act } = this.game.state.hero
    const show = !this.paused && mouse.used
    reticle.style.display = show ? '' : 'none'
    if (!show) return
    const { target } = this,
      k = devicePixelRatio || 1,
      dot = Math.max(1, Math.round(this.view().scale))
    // 景色の1画素の真ん中を、マウスの指す所に置く。端末の画素に揃えないと、細い線がぼやける。
    const at = (v: number) => (Math.round(v * k) - Math.floor(dot / 2)) / k
    // 中央から線までの隙間を、景色の画素で数える。
    const wide = act?.name === 'draw' ? 6 - 4 * clamp(act.power ?? 0) : 3,
      gap = Math.round((target ? wide - 1 : wide) * dot) / k
    reticle.style.transform = `translate(${at(mouse.x)}px, ${at(mouse.y)}px)`
    reticle.style.setProperty('--gap', `${gap}px`)
    if (reticle.dataset['on'] !== (target ?? '')) reticle.dataset['on'] = target ?? ''
    // 端では、照準の内側に名前を添える。
    reticle.classList.toggle('west', mouse.x > innerWidth * 0.55)
    reticle.classList.toggle('low', mouse.y > innerHeight * 0.72)
    reticle.classList.toggle('high', mouse.y < innerHeight * 0.28)
    const b = reticle.querySelector('b')!
    const text =
      !target || this.hud.covers(mouse.x, mouse.y)
        ? ''
        : { head: '頭', leg: '脚', body: '' }[target]
    if (b.textContent !== text) b.textContent = text
  }
}
