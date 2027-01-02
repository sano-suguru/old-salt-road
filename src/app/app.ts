import { fits, Stage } from '../render/stage.ts'
import { viewport } from '../render/screen.ts'
import { packNames } from '../art/parts/index.ts'
import { least } from '../core/math.ts'
import { Broken, Old, pack, Shelf, unpack, type Kind, type Slot } from '../save/shelf.ts'
import { regionAt } from '../sim/map.ts'
import { maroon } from '../sim/ashore.ts'
import { Game, type News } from '../sim/game.ts'
import { classes, isSpeaker, newState, type ClassId, type State } from '../sim/state.ts'
import { begin } from '../sim/step.ts'
import { rise } from '../sim/rise.ts'
import { endingText, words, type Ending } from '../sim/story.ts'
import { screenAir } from '../sound/ambience.ts'
import { Sound } from '../sound/index.ts'
import { button, el, scrollPaper } from '../ui/dom.ts'
import { Hud } from '../ui/hud.ts'
import { bagPanel, paper, type BagView } from '../ui/panels/bag.ts'
import { buildPanel, makePanel } from '../ui/panels/make.ts'
import { mapPanel } from '../ui/panels/map.ts'
import {
  fullscreenLabel,
  guidePanel,
  menuKey,
  optionsPanel,
  type OptionsView,
} from '../ui/panels/options.ts'
import {
  endingPanel,
  fatePanel,
  finales,
  pausePanel,
  plainPanel,
  type Choice,
} from '../ui/panels/plain.ts'
import { outlookPanel } from '../ui/panels/outlook.ts'
import { restPanel } from '../ui/panels/rest.ts'
import { storePanel } from '../ui/panels/store.ts'
import { talkPanel, type TalkView } from '../ui/panels/talk.ts'
import { classPanel, savesPanel, titlePanel } from '../ui/panels/title.ts'
import { Screens, type Screen } from '../ui/screens.ts'
import { Carver } from '../view/carver.ts'
import { Passage, rite } from '../view/passage.ts'
import { Scene } from '../view/scene.ts'
import { sights } from '../view/picture.ts'
import { build, building, found } from '../world/build.ts'
import { landing, type Site } from '../world/site.ts'
import { Space } from '../world/space.ts'
import { Controls } from './controls.ts'
import { Play } from './play.ts'
import { keyGuide, keyName, loadSettings, saveSettings } from './settings.ts'
import { credits } from './credits.ts'

// タイトルから結末までの流れをつなぐ。
type Mode = 'title' | 'classes' | 'loading' | 'play' | 'ending'
const autosave = 40
const brief = 0.4
const changedSlot = '別のタブでデータが変わった。もう一度選ぶ'
export class App {
  readonly settings = loadSettings()
  readonly canvas = el('canvas', 'world')
  readonly cover = el('div', 'cover')
  readonly veil = el('div', 'veil')
  readonly stage: Stage
  readonly carver = new Carver()
  readonly scene: Scene
  readonly hud = new Hud(this.settings)
  readonly screens: Screens
  readonly controls: Controls
  readonly sound = new Sound()
  readonly shelf = new Shelf()
  // 続きの世界で心臓が止まっている間は、島の灯りも脈も消える。
  private still = false
  private struck = false
  private passage: Passage
  private site!: Site
  private space!: Space
  mode: Mode = 'title'
  play: Play | undefined
  private last = 0
  private slot = 0
  private slots: Slot[] = []
  private chosen: ClassId = 'knight'
  private wait = 0
  private due = autosave
  private writing: Promise<unknown> = Promise.resolve()
  private full = false
  private bag: BagView = { tab: 'bag', at: 'slot:right' }
  private options: OptionsView = { tab: 'screen' }
  private started = 0
  // 暗幕が上がりきるまでの残り（秒）。見えない間は、敵も時も進めない。
  private dark = 0
  // 場面を切り替えた後の、明け方の速さ。
  private lift = 'veil'
  private shut = 0
  private loading: HTMLElement
  private meter: HTMLElement
  private nextMeasure = 0
  constructor(root: HTMLElement) {
    this.stage = new Stage(this.canvas, import.meta.env.BASE_URL)
    this.scene = new Scene(this.stage, this.carver)
    this.passage = new Passage(this.carver)
    const layer = el('div', 'screens')
    this.loading = root.querySelector<HTMLElement>('.loading')!
    this.meter = this.loading.querySelector<HTMLElement>('.meter')!
    root.append(this.canvas, this.cover, this.hud.root, this.veil, this.loading, layer)
    this.screens = new Screens(layer)
    this.controls = new Controls(this.canvas, this.settings)
    // 遠景を受け取れなくても、題名と項目は使える。
    void sights(import.meta.env.BASE_URL)
      .then((v) => this.stage.view(v))
      .catch(() => undefined)
    this.fetch(this.need())
    this.bind()
    this.fit()
    void this.begin()
  }
  // 島を組み立てる間も、読み込み中の画面を動かし続ける。
  private async begin() {
    const steps = building(1)
    let step = steps.next()
    while (!step.done) {
      // oxlint-disable-next-line no-await-in-loop -- 区切りごとに画面を更新させる。
      await new Promise((ok) => setTimeout(ok))
      step = steps.next()
    }
    this.site = step.value
    this.space = new Space(this.site)
    await this.refresh()
    this.title()
    requestAnimationFrame((t) => this.frame(t))
  }
  private bind() {
    addEventListener('resize', () => this.fit())
    document.addEventListener('fullscreenchange', () => {
      const b = this.screens.layer.querySelector('button.fullscreen')
      if (b) b.textContent = fullscreenLabel()
    })
    addEventListener(
      'keydown',
      (e) => {
        if (!e.altKey || e.key !== 'Enter' || !document.fullscreenEnabled || this.options.wait)
          return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (!e.repeat) void this.fullscreen()
      },
      true,
    )
    const { controls, screens } = this
    screens.onchange = () => {
      const live = this.mode === 'play' && !screens.open
      controls.clear()
      controls.live = live
      if (this.play) this.play.paused = !live
      document.body.classList.toggle('playing', live)
      this.fitMenu()
    }
    screens.onsound = (name) =>
      // 遊んでいる間は、今いる所の音を鳴らしたまま重ねる。
      this.sound.frame(
        this.play ? this.play.hearing() : screenAir('title'),
        [{ name, x: 0, y: 0, z: 0, loud: 1 }],
        0,
      )
    for (const e of ['pointerdown', 'keydown'] as const)
      addEventListener(e, () => {
        this.sound.start()
        this.sound.settings(this.settings)
      })
    addEventListener('visibilitychange', () => {
      if (document.hidden) this.interrupt()
    })
    addEventListener('blur', () => this.interrupt())
    addEventListener('pagehide', () => void this.save())
    this.canvas.addEventListener('webglcontextlost', () =>
      this.interrupt('画面の描画が止まった。戻るまで待つ'),
    )
    this.stage.onrestore = () => {
      if (screens.top?.name === 'pause') this.pause()
    }
    controls.onescape = () => {
      if (this.play?.placing) this.play.placing = undefined
      // ひとりでに閉じた画面を閉じようとしたキーで、一時停止を開かない。
      else if (performance.now() - this.shut > 800) this.pause()
    }
    controls.onclick = (b) => {
      const { play } = this
      if (!play?.placing) return false
      if (b === 0) play.raise()
      else if (b === 2) play.placing.turn += Math.PI / 8
      return true
    }
    controls.onwheel = (by) => {
      if (this.play?.choose(by)) return
      this.zoom(-by)
    }
    controls.ontap = (a) => {
      const { play } = this
      if (!play || this.started < 0 || play.game.state.hero.dead !== undefined) return
      const { game } = play
      this.hud.did(game, a)
      if (a === 'use') play.use()
      else if (a === 'swap') play.send({ do: 'swap' })
      else if (a === 'light') play.send({ do: 'light' })
      else if (a === 'ground') play.send({ do: 'ground' })
      else if (a === 'hook') play.send({ do: 'cast' })
      else if (a === 'quell') play.send({ do: 'quell' })
      else if (a.startsWith('quick')) {
        play.send({ do: 'quick', slot: Number(a.slice(5)) - 1 })
        this.hud.showQuick(play.seconds)
      } else if (a === 'bag') this.openBag()
      else if (a === 'make') this.openMake()
      else if (a === 'build') this.openBuild()
      else if (a === 'map') this.openMap()
      else if (a === 'turnLeft') this.turn(-1)
      else if (a === 'turnRight') this.turn(1)
      else if (a === 'zoomIn') this.zoom(1)
      else if (a === 'zoomOut') this.zoom(-1)
    }
  }
  private turn(by: number) {
    const { eye } = this.scene
    eye.dir = (eye.dir + by + 4) % 4
  }
  private zoom(by: number) {
    const { eye } = this.scene
    eye.zoom = Math.max(0, Math.min(2, eye.zoom + by))
  }
  private fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      this.tell('表示を切り替えられない', 'ブラウザの全画面表示の設定を確認してください')
    }
  }
  private fit() {
    if (!innerWidth || !innerHeight) return
    const k = devicePixelRatio || 1
    this.canvas.width = Math.max(1, Math.round(innerWidth * k))
    this.canvas.height = Math.max(1, Math.round(innerHeight * k))
    this.style()
  }
  private style() {
    const { width, height } = this.canvas
    this.stage.integer = this.settings.integer
    const v = viewport(width, height, this.settings.integer)!,
      css = innerWidth / width,
      { style } = document.documentElement
    style.setProperty('--dot', `${v.scale * css}px`)
    style.setProperty('--top', `${(v.y * innerHeight) / height}px`)
    // 照準の細い線は画面に合わせて拡大しても端末の画素にそろえる。
    this.hud.reticle.style.setProperty(
      '--dot',
      `${Math.max(1, Math.round(v.scale)) / devicePixelRatio}px`,
    )
    this.loading.classList.toggle('quiet', !this.settings.flash)
    // 文字は、書体の画素が崩れない16の倍数に揃える。
    const k = devicePixelRatio || 1,
      size = Math.max(
        1,
        Math.round(Math.min(innerWidth / 1280, innerHeight / 720) ** 0.6 * this.settings.ui * k),
      )
    document.documentElement.style.setProperty('--px', `${size / k}px`)
    this.dots = size
    this.fitMenu()
  }
  private dots = 1
  // 文字を大きくしても、タイトルの項目を題字に重ねない。重なる時は、項目だけを小さくする。
  private fitMenu() {
    const nav = this.screens.layer.querySelector<HTMLElement>('.title nav')
    // 上に別の画面がある間は、高さを測れない。
    if (!nav?.offsetHeight) return
    const { style } = document.documentElement,
      // 題字の文字の下端。
      foot =
        parseFloat(style.getPropertyValue('--top')) +
        100 * parseFloat(style.getPropertyValue('--dot'))
    for (let size = this.dots; size > 0; size--) {
      nav.style.setProperty('--px', `${size / (devicePixelRatio || 1)}px`)
      if (nav.getBoundingClientRect().top >= foot) return
    }
  }
  private changed = () => {
    saveSettings(this.settings)
    if (this.options.tab === 'keys') this.hud.keysChanged()
    this.sound.settings(this.settings)
    this.style()
  }

  // タイトル。
  private async refresh() {
    try {
      this.slots = await this.shelf.list()
    } catch {
      this.slots = [1, 2, 3].map((id) => ({ id }))
      this.full = true
    }
    // 一覧で記録を消したり読み込んだりすると、タイトルから続ける旅も変わる。
    if (this.screens.has('saves')) this.screens.swap('title', this.front(), true)
  }
  private front() {
    const newest = least(
      this.slots.filter((s) => s.now && !s.why),
      (s) => -s.now!.saved,
    )
    this.still = newest?.now?.ending === 'stop'
    return titlePanel({
      ...(newest?.now
        ? { resume: { brief: newest.now, run: () => void this.open(newest.id, 'now') } }
        : {}),
      fresh: () => void this.anew(),
      saves: () => this.saves(),
      settings: () => this.openOptions(),
      about: () => this.about(),
    })
  }
  title(then?: () => void) {
    this.mode = 'title'
    this.play = undefined
    this.showLoad('読み込み中')
    this.board(this.site, this.space)
    this.shelf.release()
    this.screens.clear()
    this.cover.className = 'cover on'
    this.veil.className = 'veil'
    this.hud.root.style.display = 'none'
    const s: Screen = { name: 'title', root: this.front() }
    this.entry = () => {
      this.screens.push(s)
      then?.()
    }
  }
  // 背景の絵と同時に出す画面。絵が描けるまで待たせる。
  private entry: (() => void) | undefined
  // 護送の舟を描く世界を渡し、舟の部品を頼む。
  private board(site: Site, space: Space) {
    const p = landing(site, 'parade')
    this.started = 0
    if (!this.stage.holds(site)) this.stage.world(site, space)
    this.stage.prepare(p.x, p.y, p.layer)
  }
  private about() {
    this.panel('about', () =>
      el(
        'div',
        'panel',
        el('header', '', el('h2', '', 'クレジット')),
        el(
          'div',
          'instructions scroll',
          ...credits.map(([t, b]) =>
            el('section', '', el('h3', '', t), ...b.map((v) => el('p', '', v))),
          ),
        ),
        button('閉じる', () => this.screens.pop(), 'plain'),
      ),
    )
  }
  // 空いているデータで始める。空きがなければ、消す物を選んでもらう。
  private async anew() {
    // 別のタブで進めた続きに、重ねて始めない。
    await this.refresh()
    const free = this.slots.find((s) => !s.now && !s.mark)
    if (free) await this.choose(free.id, () => this.title())
    else this.saves('空きがない。どれかを削除すると、はじめから遊べる')
  }
  private saves(note = '', fresh = false) {
    const draw = () =>
      savesPanel(
        this.slots,
        {
          start: (slot) =>
            // 一覧から来たので、そこへ戻す。
            void this.choose(slot, () => {
              this.title(() => this.saves())
            }),
          open: (slot, kind) => {
            const go = () => void this.open(slot, kind)
            if (kind === 'mark' && this.slots.find((s) => s.id === slot)?.now)
              this.ask(
                'セーブした所から再開',
                ['セーブした後に進めた分は消える。\n元には戻せない'],
                '再開する',
                go,
              )
            else go()
          },
          out: (slot, kind) => void this.write(slot, kind),
          load: (slot) => this.load(slot),
          drop: (slot) =>
            this.ask(
              'セーブデータを削除',
              [`データ${slot}のオートセーブとセーブを両方消す。\n元には戻せない`],
              '削除する',
              () => this.edit(slot, '削除できない', () => this.shelf.remove(slot)),
            ),
          back: () => this.screens.pop(),
        },
        note,
      )
    if (this.screens.has('saves')) this.screens.swap('saves', draw(), fresh)
    else this.screens.push({ name: 'saves', root: draw(), back: () => this.screens.pop() })
  }
  // 取り消したら、確かめる前に選んでいた行へ戻す。
  private dismiss(name: 'ask' | 'tell') {
    const before = document.activeElement
    return () => {
      this.screens.pop(name)
      if (before instanceof HTMLElement && this.screens.top?.root.contains(before)) before.focus()
    }
  }
  private ask(title: string, lines: string[], yes: string, run: () => void | Promise<void>) {
    const back = this.dismiss('ask')
    this.screens.push({
      name: 'ask',
      back,
      root: plainPanel(title, lines, [
        { text: 'やめる', run: back },
        {
          text: yes,
          run: () => {
            this.screens.pop()
            void run()
          },
        },
      ]),
    })
  }
  private async write(slot: number, kind: Kind = 'now') {
    try {
      const now =
        this.play && this.slot === slot
          ? this.play.game.state
          : (await this.shelf.read(slot, kind)).state
      const a = el('a')
      a.href = URL.createObjectURL(new Blob([pack(now)], { type: 'application/json' }))
      a.download = `herzgrab-${slot}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    } catch (e) {
      this.tell('書き出せない', this.why(e))
    }
  }
  private load(slot: number) {
    const f = el('input'),
      list = this.screens.top?.root
    f.type = 'file'
    f.accept = '.json,application/json'
    f.addEventListener('change', async () => {
      const file = f.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        if (this.screens.top?.root !== list) return
        const data = unpack(text)
        await this.edit(
          slot,
          '読み込めない',
          () => this.shelf.write(slot, 'now', data),
          '読み込んだ',
        )
      } catch (e) {
        this.tell(
          '読み込めない',
          e instanceof Broken ? 'セーブデータのファイルではないか、壊れている' : this.why(e),
        )
      }
    })
    f.click()
  }
  private async edit(id: number, title: string, change: () => Promise<void>, note = '') {
    const page = this.screens.top,
      slot = this.slots.find((s) => s.id === id)
    if (page?.name !== 'saves' || !slot) return
    try {
      const result = await this.shelf.edit(slot, change)
      if (result === 'busy') {
        if (this.screens.top === page) this.tell(title, 'このデータは、別のタブで開いている')
        return
      }
      await this.refresh()
      if (this.screens.top === page) this.saves(result === 'changed' ? changedSlot : note, true)
    } catch (e) {
      this.tell(title, this.why(e))
    }
  }
  private why(e: unknown) {
    if (e instanceof Old)
      return `${e.message}のセーブデータなので、この版では開けない。データはそのまま残してある`
    // 壊れた所の名は、遊ぶ人には役に立たない。調べる時のために残す。
    console.warn(e)
    if (e instanceof Broken) return 'セーブデータが壊れている'
    if (e instanceof DOMException && e.name === 'QuotaExceededError')
      return 'セーブデータを置く場所が足りない'
    return 'ブラウザの保存領域を使えない'
  }
  private tell(title: string, text: string) {
    const back = this.dismiss('tell')
    this.screens.push({
      name: 'tell',
      back,
      root: plainPanel(title, [text], [{ text: '閉じる', run: back, main: true }]),
    })
  }

  private async claim(id: number) {
    const page = this.screens.top,
      slot = page?.name === 'saves' && this.slots.find((s) => s.id === id)
    if (!(await this.shelf.claim(id))) {
      this.tell('開けない', 'このデータは、別のタブで開いている')
      return false
    }
    try {
      // 一覧の空きに新しく始める時も、手動セーブからやり直す時も、前の続きを上書きする。
      if (slot && (await this.shelf.changed(slot))) {
        this.shelf.release()
        await this.refresh()
        if (this.screens.top === page) this.saves(changedSlot, true)
        return false
      }
    } catch (e) {
      this.shelf.release()
      this.tell('開けない', this.why(e))
      return false
    }
    this.slot = id
    return true
  }

  // クラスを選ぶ。
  private async choose(slot: number, back: () => void) {
    if (!(await this.claim(slot))) return
    this.board(this.site, this.space)
    const go = (cls: ClassId) => {
      const seed = Math.floor(Math.random() * 2 ** 31)
      void this.enter(newState(seed, cls, landing(this.site)), true)
    }
    this.screens.clear()
    this.showLoad('読み込み中')
    this.mode = 'classes'
    this.cover.className = 'cover'
    this.veil.className = 'veil on brisk'
    this.started = 0
    this.wait = 0
    this.hud.root.style.display = 'none'
    // 前に始めた時の、椀を渡した印を消す。残すと、舟が描けるまで、押しても選べない。
    this.passage.choose(this.chosen, performance.now() / 1000)
    const pick = (c: ClassId) => {
      if (c === this.chosen || this.passage.given) return
      this.chosen = c
      this.passage.choose(c, performance.now() / 1000)
      this.screens.swap('classes', draw())
    }
    // 飲む場面は、決めた時と同じ押し方でもう一度押すと、終わりまで飛ばせる。
    let skip: (() => void) | undefined
    const draw = () => {
      const root = classPanel(
        this.chosen,
        pick,
        () => {
          if (this.passage.given) return
          // 4人が椀を飲み干し、渡し守が武器を足で押し出すまで見せてから、岸へ移る。
          this.passage.give(performance.now() / 1000)
          for (const e of this.screens.top?.root.children ?? []) e.classList.add('gone')
          const land = () => {
            clearTimeout(later)
            if (this.mode === 'classes') go(this.chosen)
          }
          const later = setTimeout(land, rite.over * 1000)
          skip = () => this.passage.passed(performance.now() / 1000) > 0.6 && land()
        },
        back,
      )
      root.addEventListener('pointerdown', () => skip?.())
      return root
    }
    const s: Screen = {
      name: 'classes',
      root: draw(),
      first: `[data-cls="${this.chosen}"]`,
      // 左右では、どこを選んでいても人を替える。「この人で始める」にいる時に印だけが動くと、選び違える。
      key: (e) => {
        if (skip) {
          if (!e.repeat && ['Enter', 'Space', 'KeyE', 'Escape'].includes(e.code)) skip()
          return true
        }
        const way = ({ ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 } as Record<string, number>)[
          e.code
        ]
        if (!way) return false
        // 姿へ選択を移すと、その人に替わる。
        const next = classes[classes.indexOf(this.chosen) + way] ?? this.chosen
        s.root.querySelector<HTMLElement>(`[data-cls="${next}"]`)?.focus()
        return true
      },
      back,
    }
    this.entry = () => this.screens.push(s)
  }

  // 最後の記録が壊れていて、一つ前から始めたか。
  private older = false
  // 世界へ入る。
  private async open(slot: number, kind: Kind) {
    if (!(await this.claim(slot))) return
    try {
      const { state, older } = await this.shelf.read(slot, kind)
      if (kind === 'mark') await this.shelf.write(slot, 'now', state)
      this.older = older
      await this.enter(state, false)
    } catch (e) {
      this.shelf.release()
      this.tell('開けない', this.why(e))
    }
  }
  private async enter(state: State, fresh: boolean) {
    this.screens.clear()
    this.mode = 'loading'
    this.veil.className = 'veil on brisk'
    this.cover.className = 'cover'
    this.wait = 0
    this.showLoad(fresh ? '島を生成中' : '記録を復元中', true)
    // 暗くなってから、世界を組み立てる。
    await new Promise((ok) => setTimeout(ok, 260))
    let site: Site
    try {
      if (fresh) {
        site = found(state.seed)
        state.seed = site.seed
      } else site = state.seed === this.site.seed ? this.site : build(state.seed)
    } catch (e) {
      // セーブデータには触れず、タイトルへ戻る。
      console.warn(e)
      this.title(() =>
        this.tell('ゲームを始められない', 'もう一度始めても直らない時は、ページを読み込み直す'),
      )
      return
    }
    const start = landing(site)
    if (fresh)
      Object.assign(state.hero, {
        layer: start.layer,
        x: start.x,
        y: start.y,
        z: start.z,
        facing: start.turn,
      })
    const game = new Game(state, site)
    if (fresh) state.hero.z = game.space.stand(start.layer, start.x, start.y, start.z)
    begin(game, fresh)
    if (fresh) maroon(game)
    this.arrive(game)
    this.showLoad('周辺を読み込み中', true)
  }
  private arrive(game: Game) {
    this.mode = 'loading'
    this.wait = 0
    this.controls.stand()
    this.scene.eye.zoom = 1
    this.sound.forget()
    this.play = new Play(game, this.scene, this.hud, this.controls, this.sound, this.settings)
    this.play.onnews = (n) => this.news(n)
    this.hud.root.style.display = ''
    this.fetch(this.need())
  }
  // 今いる地域を描くのに要る束。タイトルでは、舟と岸の束。
  private need() {
    const region = this.play?.game.state.region
    return packNames.filter((p, i) => i < 6 || p === region)
  }
  private packed() {
    return this.need().every((p) => this.stage.quarry.packed(p) === 'ready')
  }
  private fetch(names: readonly string[]) {
    for (const p of names) this.stage.quarry.pack(p)
  }
  // 残りの束は、要る束が届いてから頼む。一度に頼むと回線を分け合い、最初の画面が遅れる。
  private stock() {
    if (this.stocked || !this.packed()) return
    this.stocked = true
    this.fetch(packNames)
  }
  private stocked = false
  // 受け取れなかった束があれば知らせ、もう一度頼めるようにする。
  private retry(names: readonly string[]) {
    const failed = names.filter((p) => this.stage.quarry.packed(p) === 'failed')
    if (!failed.length || this.screens.has('tell')) return
    this.screens.push({
      name: 'tell',
      root: plainPanel(
        '読み込めない',
        ['通信が途切れて、データの一部を受け取れなかった'],
        [
          {
            text: 'もう一度読み込む',
            main: true,
            run: () => {
              this.fetch(failed)
              this.screens.pop()
            },
          },
        ],
      ),
    })
  }
  private showLoad(text: string, island = false) {
    this.loading.querySelector('span')!.textContent = text
    this.loading.classList.toggle('island', island)
    this.loading.classList.remove('done')
    this.meter.hidden = true
    this.nextMeasure = 0
    this.fetching = !this.packed()
    this.loading.hidden = false
  }
  // 進み具合のために、毎コマ周囲の部品を数え直さない。
  private measure(p: { x: number; y: number }) {
    if (this.last < this.nextMeasure) return
    this.nextMeasure = this.last + 150
    const { left, all } = this.stage.progress(p.x, p.y),
      near = 1 - left / Math.max(1, all)
    // 通信を待つ時は、その方がずっと長い。
    const share = this.fetching ? this.stage.quarry.received(this.need()) * 0.8 + near * 0.2 : near
    this.meter.hidden = false
    this.meter.querySelector('i')!.style.width = `${Math.round(share * 100)}%`
  }
  private fetching = true
  private ready() {
    const { state } = this.play!.game
    this.mode = 'play'
    this.due = autosave
    this.veil.className = 'veil'
    this.veil.replaceChildren()
    this.hold = brief
    this.dark = 0.8
    this.loading.hidden = true
    this.screens.onchange()
    void this.save()
    if (state.hero.dead !== undefined) this.wake()
    else if (state.ending && !state.after) this.ending()
    if (this.older) this.hud.say('オートセーブが壊れていたので、一つ前から始めた', this.last / 1000)
    this.older = false
  }

  // 保存。書き終えてから知らせる。続けて頼まれた時は、前の書き込みを待つ。
  save(kind: Kind = 'now') {
    const { play, slot } = this
    if (!play || !slot || this.shelf.held !== slot) return Promise.resolve(false)
    this.due = autosave
    const { state } = play.game
    // 心臓を止めた後に倒れると、もう目を覚まさない。倒れる前の続きを残しておく。
    if (state.after && state.hero.dead !== undefined) return Promise.resolve(false)
    const job = this.writing.then(async () => {
      try {
        await this.shelf.write(slot, kind, state)
        this.full = false
        return true
      } catch (e) {
        if (!this.full) this.hud.say(`セーブできない。${this.why(e)}`, this.last / 1000)
        this.full = true
        return false
      }
    })
    this.writing = job
    return job
  }

  // 世界からの知らせ。
  private news(n: News) {
    const { play } = this
    if (!play) return
    if (n.kind === 'place') this.hud.place(n.name, play.seconds)
    else if (n.kind === 'note') {
      this.bag.note = n.id
      this.panel('note', () =>
        el(
          'div',
          'panel letter',
          paper(n.id),
          button('閉じる', () => this.screens.pop(), 'plain'),
        ),
      )
    } else if (n.kind === 'cut') {
      this.veil.className = 'veil on instant'
      this.showLoad('移動中')
      this.started = -Math.max(0.25, n.long / 30)
      // 出入りの直後は敵も動き出すので、暗い間を短くする。
      this.lift = n.long < 30 ? 'veil brisk' : 'veil'
      this.wait = 0
    } else if (n.kind === 'panel') this.show(n.panel, n.target)
    else if (n.kind === 'ending') this.ending()
  }
  private show(panel: string, target: string) {
    const { play } = this
    if (!play) return
    const { game } = play
    if (panel === 'store')
      this.panel('store', (redraw) =>
        storePanel(game, target, (c) => play.send(c), redraw, this.closed),
      )
    else if (panel === 'talk') {
      if (!isSpeaker(target)) return
      const v: TalkView = { who: target, lines: [], at: 0 }
      const say = this.panel('talk', (redraw) =>
        talkPanel(
          game,
          v,
          keyName(this.settings.keys.use),
          (c) => play.send(c),
          redraw,
          () => this.screens.pop(),
        ),
      )
      // 世界を止めてから声をかけ、言葉を出す。
      const topic = game.state.folk[target].met ? 'greet' : 'first'
      v.lines = [...words(game, target, topic)]
      play.send({ do: 'talk', who: target, topic })
      say?.()
    } else if (panel === 'craft') this.openMake()
    else if (panel === 'sleep') {
      const v = { hours: 0 }
      this.panel('rest', (redraw) =>
        restPanel(
          game,
          v,
          (c) => play.send(c),
          redraw,
          () => this.screens.pop(),
          target,
        ),
      )
    } else if (panel === 'record')
      void this.save('mark').then((ok) => ok && this.hud.say('セーブした', play.seconds))
    else if (panel === 'sign') {
      const p = game.site.posts.find((v) => v.id === target)
      this.panel('sign', () =>
        el(
          'div',
          'panel letter',
          el('article', 'paper', el('h3', '', p?.name ?? ''), el('p', '', p?.text ?? '')),
          button('閉じる', () => this.screens.pop(), 'main'),
        ),
      )
    } else if (panel === 'outlook')
      this.panel('outlook', () =>
        outlookPanel(game, target, this.settings.flash, () => this.screens.pop()),
      )
    else if (panel === 'choose') this.decide()
  }
  // 閉じるキーと書き直しを備えた画面を開く。
  private panel(
    name: string,
    draw: (redraw: (focus?: 'first') => void) => HTMLElement,
    key?: string,
    first = '',
  ) {
    if (this.screens.has(name)) return undefined
    const redraw = (focus?: 'first') => this.screens.swap(name, draw(redraw), focus === 'first')
    this.screens.push({
      name,
      root: draw(redraw),
      first,
      back: () => this.screens.pop(),
      key: (e, root) => {
        const { keys } = this.settings
        const choose = e.code === keys.use || e.key === 'Enter' || e.code === 'Space'
        if (e.code !== key && scrollPaper(e, root)) return true
        // 会話の次の選択肢を、押したままのキーで決定させない。
        if (e.repeat) return name === 'talk' && choose
        if (e.target instanceof HTMLInputElement) return false
        // 開いた時と同じキーと、調べるキーで閉じられる。
        if (key && e.code === key) {
          this.screens.pop()
          return true
        }
        if (e.code === keys.use && ['note', 'sign', 'outlook', 'store'].includes(name)) {
          this.screens.pop()
          return true
        }
        const now = document.activeElement
        if (name === 'talk' && choose && now instanceof HTMLButtonElement) {
          // 長い会話の先や画面を縮めた後で、見えない包みを選んでしまわないようにする。
          const top = now.getBoundingClientRect().top
          now.scrollIntoView({ block: 'nearest' })
          if (now.getBoundingClientRect().top !== top) return true
          if (e.code === keys.use) {
            now.click()
            return true
          }
        }
        return false
      },
    })
    return redraw
  }
  // 作り始めた時など、行動に合わせてひとりでに閉じる。
  private closed = () => {
    this.screens.pop()
    this.shut = performance.now()
  }
  private openBag() {
    const { play } = this
    if (!play) return
    this.bag.tab = 'bag'
    this.panel(
      'bag',
      (redraw) => bagPanel(play.game, this.bag, (c) => play.send(c), redraw, this.closed),
      this.settings.keys.bag,
      '.cell.on',
    )
    this.screens.top?.root.querySelector('.cell.on')?.scrollIntoView({ block: 'nearest' })
  }
  private openMake() {
    const { play } = this
    if (!play) return
    this.panel(
      'make',
      () => makePanel(play.game, (c) => play.send(c), this.closed),
      this.settings.keys.make,
    )
  }
  private openBuild() {
    const { play } = this
    if (!play) return
    this.panel(
      'build',
      () =>
        buildPanel(
          play.game,
          (kind) => {
            this.screens.pop()
            play.placing = {
              kind,
              turn: Math.round((play.game.state.hero.facing / Math.PI) * 4) * (Math.PI / 4),
            }
          },
          () => this.screens.pop(),
        ),
      this.settings.keys.build,
    )
  }
  private openMap() {
    const { play } = this
    if (play)
      this.panel('map', () => mapPanel(play.game, () => this.screens.pop()), this.settings.keys.map)
  }
  private openOptions() {
    const draw = () =>
      optionsPanel(this.settings, this.options, this.changed, redraw, this.fullscreen, () =>
        this.screens.pop(),
      )
    const redraw = () => this.screens.swap('options', draw())
    this.screens.push({
      name: 'options',
      root: draw(),
      first: '.tab.on',
      back: () => this.screens.pop(),
      key: (e, root) => {
        const { wait } = this.options
        if (!wait) return menuKey(e, root)
        if (e.code !== 'Escape') this.settings.keys[wait] = e.code
        delete this.options.wait
        this.changed()
        redraw()
        return true
      },
    })
  }

  // 止める。
  private interrupt(why = '') {
    if (this.mode === 'play' && !this.screens.open) this.pause(why)
    else if (this.play) void this.save()
    this.controls.clear()
    this.sound.pause()
  }
  pause(why = '') {
    if (!this.play || this.mode !== 'play') return
    const lost = this.stage.lost,
      region = regionAt(this.play.game),
      warning = el('p')
    warning.setAttribute('role', 'alert')
    const warn = () => {
      warning.textContent = lost
        ? why || '画面の描画が止まった'
        : this.full
          ? 'セーブできていない。\n「ファイルへ書き出す」で保存できる'
          : ''
    }
    warn()
    // 初めての失敗が一時停止の時でも、開いたまま知らせる。
    void this.save().then(warn)
    const root = pausePanel(region, warning, [
      {
        text: '続ける',
        run: () => this.screens.pop(),
        main: true,
        off: lost && '画面の復帰を待っている',
      },
      { text: '設定', run: () => this.openOptions() },
      { text: '操作の一覧', run: () => this.keys() },
      { text: 'ファイルへ書き出す', run: () => void this.write(this.slot) },
      {
        text: 'セーブしてタイトルへ戻る',
        run: () => void this.leave(),
      },
    ])
    if (this.screens.has('pause')) this.screens.swap('pause', root)
    else
      this.screens.push({
        name: 'pause',
        root,
        back: () => {
          if (!this.stage.lost) this.screens.pop()
        },
      })
  }
  private async leave() {
    const ok = await this.save()
    const go = async () => {
      await this.refresh()
      this.title()
    }
    if (ok) await go()
    else
      this.ask('セーブできていない', ['このまま戻ると、セーブできなかった分は消える'], '戻る', go)
  }
  private keys() {
    const pages = keyGuide(this.settings.keys, this.play?.game.state.hero.cls === 'robber')
    const back = () => this.screens.pop()
    this.screens.push({
      name: 'keys',
      root: guidePanel(pages, back),
      first: '.tab.on',
      key: menuKey,
      back,
    })
  }

  // 世界へ入る時に、暗いまま待つ最短の秒数。
  private hold = brief
  // 土地の口へ移る前に、倒れた場所での出来事を振り返る。
  private wake() {
    const { play } = this
    if (!play) return
    const { game } = play,
      { hero, after } = game.state
    this.screens.clear()
    this.hud.root.style.display = 'none'
    this.veil.className = 'veil on instant'
    this.veil.replaceChildren(
      ...[hero.cause, after ? 'もう、目は覚めない' : hero.progress?.text].flatMap((t) =>
        t ? [el('p', '', t)] : [],
      ),
    )
    if (after) {
      this.mode = 'ending'
      setTimeout(() => {
        this.veil.replaceChildren()
        void this.refresh().then(() => this.title())
      }, 5200)
      return
    }
    rise(game)
    this.bag = { tab: 'bag', at: 'slot:right' }
    this.hold = 3
    this.arrive(game)
  }
  // 結末を選ぶ。選ぶ前の世界を、先に書き留めておく。
  private decide() {
    const { play } = this
    if (!play) return
    let saving = false
    const pick = (e: Ending) => async () => {
      if (saving) return
      saving = true
      const panel = this.screens.top
      const ok = await this.save('mark')
      saving = false
      // 書き込み中に「まだ決めない」で戻った時は、先に押した選択を実行しない。
      if (panel !== this.screens.top) return
      if (!ok) {
        return this.tell(
          '選べない',
          '選ぶ前の状態をセーブできない。セーブデータを置く場所を空けてから、もう一度選ぶ',
        )
      }
      this.screens.clear()
      play.send({ do: 'choose', id: e })
      return undefined
    }
    const { flags } = play.game.state
    this.screens.push({
      name: 'choose',
      back: () => this.screens.pop(),
      root: fatePanel([
        {
          text: '4本の楔を、心臓まで打ち込む',
          after: flags['lieseTold']
            ? '死者は眠る。血で命をつないでいる人も、一緒に眠る。'
            : '死者は眠る。神の血の灯りも、薬も消える。',
          run: pick('stop'),
        },
        {
          text: '4本の楔を、すべて抜く',
          after: '眠っていたものが起きる。',
          run: pick('wake'),
        },
        {
          text: '両手を当てて、ここに残る',
          after: '当て続けている間だけ、鼓動は弱まる。',
          run: pick('guard'),
        },
        {
          text: 'まだ決めない',
          after: '心臓は、打ち続けている。',
          run: () => this.screens.pop(),
        },
      ]),
    })
  }
  private ending() {
    const { play } = this
    if (!play) return
    const { game } = play,
      e = game.state.ending
    if (!e) return
    this.mode = 'ending'
    play.finale = finales[e]
    this.veil.className = `veil on slow ${e}`
    setTimeout(() => {
      void this.save()
      const home: Choice = { text: 'タイトルへ戻る', run: () => void this.leave() }
      const choices: Choice[] =
        e === 'stop'
          ? [
              {
                text: '静かになった島を歩く',
                main: true,
                run: () => {
                  play.finale = undefined
                  this.veil.className = 'veil'
                  this.mode = 'play'
                  this.screens.clear()
                },
              },
              home,
            ]
          : [home]
      this.screens.push({ name: 'ending', ...endingPanel(e, endingText(game), choices) })
    }, 3600)
  }

  // タイトルとクラス選択。同じ護送の舟を、離れて見るか、寄って見る。
  private sail(now: number, dt: number) {
    const title = this.mode === 'title',
      { stage, passage, site, space } = this,
      at = landing(site, 'parade')
    at.z = space.stand(at.layer, at.x, at.y, at.z)
    const { bright, flash } = this.settings,
      shot = passage.frame(title ? 'title' : 'classes', site, space, at, now, dt, {
        bright,
        flash,
        plain: false,
        still: title && this.still,
      })
    // 覆いが不透明な間も背景と部品を準備し、最初の絵を描いてから覆いを取る。
    const hidden = !this.started && (title || getComputedStyle(this.veil).opacity === '1')
    stage.draw(hidden ? { ...shot, hidden } : shot)
    if (!this.started && this.packed() && stage.ready(at.x, at.y) && passage.ready) {
      if (hidden) stage.draw(shot)
      this.started = now
      this.cover.className = 'cover'
      this.veil.className = 'veil'
      passage.choose(this.chosen, now)
      this.entry?.()
      this.entry = undefined
      // 覆いや暗幕が取れるのと同じ速さで、絵と一緒に現す。
      this.screens.layer.animate(
        { opacity: [0, 1] },
        { duration: title ? 2400 : 1000, easing: 'ease-in-out' },
      )
      // 選ぶ間に、着く岸を頼んでおく。
      const shore = landing(site)
      if (!title) stage.prepare(shore.x, shore.y, shore.layer)
    }
    this.wait += dt
    if (this.started) {
      // 題字が現れるまで、同じ位置の楔を残す。
      this.loading.classList.add('done')
      if (!title || now - this.started > 2.4) this.loading.hidden = true
    } else {
      this.measure(at)
      this.retry(this.need())
    }
    if (title) {
      document.documentElement.style.setProperty('--beat', shot.beat.toFixed(2))
      const struck = this.started > 0 && !this.still && shot.beat > 0.5 && !this.struck
      this.struck = shot.beat > 0.5
      this.sound.frame(
        screenAir('title'),
        struck ? [{ name: 'heartbeat', x: 0, y: 0, z: 0, loud: 30 }] : [],
        dt,
      )
      return
    }
    const sip = passage.passed(now),
      struck = sip >= rite.throb && sip - dt < rite.throb
    this.sound.frame(
      screenAir('title'),
      struck ? [{ name: 'heartbeat', x: 0, y: 0, z: 0, loud: 30, stuff: 'first', vary: 1 }] : [],
      dt,
    )
  }
  // 1コマ。
  private frame(ms: number) {
    requestAnimationFrame((t) => this.frame(t))
    const elapsed = Math.max(0, (ms - this.last) / 1000),
      dt = Math.min(0.1, elapsed),
      now = ms / 1000
    this.last = ms
    this.stock()
    if (document.hidden) return
    const { play, stage } = this
    if (this.mode === 'title' || this.mode === 'classes') {
      if (!stage.lost) this.sail(now, dt)
      return
    }
    if (stage.lost) return
    if (!play) return
    if (this.mode === 'loading') {
      this.wait += dt
      const { hero } = play.game.state
      // 覆いの下では地面と部品だけを準備し、最初の絵を描いてから明ける。
      const ready =
        this.scene.carve(play.game) &&
        this.wait > this.hold &&
        this.packed() &&
        stage.ready(hero.x, hero.y)
      play.draw(dt, now, !ready)
      if (!ready && (this.hold === brief || this.wait > this.hold + 0.3)) {
        if (this.loading.hidden) this.showLoad('')
        this.measure(hero)
      }
      if (ready) this.ready()
      else this.retry(packNames)
      return
    }
    if (this.mode === 'play') {
      if (this.started < 0) {
        // 行き先が揃うまで暗いまま待つ。長引く時は、進み具合を出す。
        // 暗転は実時間で測る。ゲームの進みに設けた上限で引き延ばさない。
        this.started += elapsed
        this.wait += elapsed
        const { hero } = play.game.state
        if (this.started >= 0) {
          if (stage.ready(hero.x, hero.y)) {
            this.loading.hidden = true
            this.veil.className = this.lift
            this.dark = this.lift === 'veil' ? 0.8 : 0.2
          } else this.started = -0.05
        }
        if (this.started < 0 && this.wait > 1.5) this.measure(hero)
      } else {
        // 明ける演出も実時間で終え、入力の再開をさらに1コマ待たせない。
        if (this.dark > 0) this.dark -= elapsed
        if (this.dark <= 0) play.advance(elapsed)
      }
      this.due -= dt
      if (this.due < 0 && this.mode === 'play' && !play.paused) void this.save()
      const { hero } = play.game.state
      if (hero.dead !== undefined) {
        const since = (play.game.tick - hero.dead) / 30
        if (since > 3.6) this.veil.className = 'veil on slow'
        if (since > 5.6) {
          this.wake()
          return
        }
      }
    }
    play.draw(dt, now, this.started < 0)
  }
}
export const supported = () => {
  const gl = document.createElement('canvas').getContext('webgl2')
  return !!gl && fits(gl)
}
