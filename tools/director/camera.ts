import { packNames } from '../../src/art/parts/index.ts'
import { Stage } from '../../src/render/stage.ts'
import { W, H, viewport } from '../../src/render/screen.ts'
import { heartbeat } from '../../src/render/sky.ts'
import { rate } from '../../src/sim/state.ts'
import type { Cue, Hearing } from '../../src/sound/cue.ts'
import { tones } from '../../src/sound/ambience.ts'
import { Sound } from '../../src/sound/index.ts'
import { loadMusic } from '../../src/sound/music.ts'
import { loadBank } from '../../src/sound/samples.ts'
import { Carver } from '../../src/view/carver.ts'
import { Scene } from '../../src/view/scene.ts'
import { Passage } from '../../src/view/passage.ts'
import { sights } from '../../src/view/picture.ts'
import { build } from '../../src/world/build.ts'
import { landing } from '../../src/world/site.ts'
import { Space } from '../../src/world/space.ts'
import { titlePanel } from '../../src/ui/panels/title.ts'
import '../../src/ui/style.css'
import { start } from './play.ts'
import { sampleRate, ticks, type Cut } from './story.ts'

type Track = { ear: Hearing; cues: Cue[] }
const dt = 1 / rate
const wait = () => new Promise((resolve) => setTimeout(resolve, 20))
const png = (c: HTMLCanvasElement) => c.toDataURL().split(',')[1]!
const bank = loadBank()
let clock = 0
let stage: Stage, carver: Carver

const noop = () => {}
export async function title() {
  const panel = titlePanel({ fresh: noop, saves: noop, settings: noop, about: noop })
  // 撮影では本編の画面調整を通らないので、題字にも内部の1画素の幅と上端を渡す。
  const view = viewport(innerWidth, innerHeight)!
  panel.style.setProperty('--dot', `${view.scale}px`)
  panel.style.setProperty('--top', `${view.y}px`)
  panel.querySelector('nav')?.remove()
  document.body.replaceChildren(panel)
  document.documentElement.style.background = 'transparent'
  await document.fonts.load('96px Title', 'HERZGRAB')
}

function open() {
  if (stage) return
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  stage = new Stage(canvas, '/')
  carver = new Carver()
  for (const p of packNames) stage.quarry.pack(p)
}

function packed() {
  if (packNames.some((p) => stage.quarry.packed(p) === 'failed'))
    throw Error('部品を読み込めません。pnpm art を確認してください')
  return packNames.every((p) => stage.quarry.packed(p) === 'ready')
}

// 護送の舟も、鼓動の光と音を同じ時計で決める。
async function night({ title: scene, hero = 'knight' }: Extract<Cut, { title: string }>) {
  const closing = scene === 'close',
    view = scene === 'cup' ? 'classes' : 'title'
  open()
  stage.view(await sights('/'))
  const site = build(1),
    space = new Space(site),
    at = landing(site, 'parade'),
    passage = new Passage(carver)
  at.z = space.stand(at.layer, at.x, at.y, at.z)
  stage.world(site, space)
  stage.prepare(at.x, at.y, at.layer)
  const frame = (seconds: number) =>
    passage.frame(view, site, space, at, seconds, dt, { bright: 1, flash: 1, plain: false })
  const show = (seconds: number) => {
    const shot = frame(seconds)
    stage.draw(shot)
    return shot.beat
  }
  const from = closing ? 200 : 100,
    deadline = performance.now() + 180000
  // 背景は時計が進まないと描き直されない。準備中は、始まりの手前から時計だけを進める。
  let before = from - 3000
  while (!packed() || !passage.ready || !stage.ready(at.x, at.y)) {
    if (performance.now() > deadline || stage.lost) throw Error('描画の準備に失敗しました')
    before += 0.2
    stage.draw({ ...frame(from), seconds: before, hidden: true })
    // oxlint-disable-next-line no-await-in-loop -- 次の描画までにワーカーに処理を渡す。
    await wait()
  }
  if (scene === 'cup') {
    passage.choose(hero, from)
    passage.give(from)
  }
  let last = 1
  const ear: Hearing = {
    x: 0,
    y: 0,
    z: 0,
    right: 0,
    region: 'road',
    indoors: false,
    under: false,
    day: 0,
    weather: 'cloud',
    gust: 0.3,
    wind: 0.35,
    chased: 0,
    vein: 0,
    health: 1,
    near: 0.4,
    stakes: 0,
    around: { water: 0.3, fire: 0, trees: 0.2, blood: 0, crowd: 0 },
    paused: false,
  }
  return (i: number, draw: boolean) => {
    const beat = heartbeat(from + i * dt)
    const cues: Cue[] =
      beat > 0.5 && last <= 0.5 ? [{ name: 'heartbeat', x: 0, y: 0, z: 0, loud: 30 }] : []
    last = beat
    // 髪と灯りは前のコマから動くので、写さないコマも進める。
    if (draw) show(from + i * dt)
    else frame(from + i * dt)
    return { ear, cues, image: draw ? png(stage.canvas) : '' }
  }
}

async function field(o: Extract<Cut, { x: number }>, skip: number) {
  open()
  const { game, advance } = start(o)
  const scene = new Scene(stage, carver)
  scene.enter(game)
  scene.eye.dir = o.dir ?? 0
  scene.eye.zoom = o.zoom ?? 2
  const look = {
    bright: o.bright ?? 1,
    shake: 0.8,
    flash: 1,
    gore: 0.35,
    wide: Math.PI * 2,
    outline: false,
    light: false,
  }
  const h = game.state.hero
  const deadline = performance.now() + 180000
  // 背景は経過時間で再描画する。準備中は背景の時計だけ進める。
  let ready = 0
  while (ready < 3) {
    if (performance.now() > deadline || stage.lost) throw Error('描画の準備に失敗しました')
    clock += 0.2
    stage.draw({ ...scene.frame(game, 1, 11, dt, look), seconds: clock, hidden: true })
    ready = stage.ready(h.x, h.y) && scene.carve(game) && !carver.busy && packed() ? ready + 1 : 0
    // oxlint-disable-next-line no-await-in-loop -- 次の描画までにワーカーに処理を渡す。
    await wait()
  }
  const draw = (i: number, elapsed: number) => {
    clock += elapsed
    stage.draw({ ...scene.frame(game, 1, 12 + i * dt, elapsed, look), seconds: clock })
  }
  for (let i = 8; i > 0; i--) draw(-i, dt)
  scene.extra.length = 0
  return (i: number, visible: boolean) => {
    const advanced = advance(i)
    if (advanced) scene.tick(game)
    if (visible) draw(i, i ? skip * dt : dt)
    if (stage.lost) throw Error('WebGL の描画が止まりました')
    const cues = [...(advanced ? game.cues : []), ...scene.extra.splice(0)]
    return { ear: scene.hearing(game, false), cues, image: visible ? png(stage.canvas) : '' }
  }
}

async function audio(track: Track[]) {
  const pad = 45,
    per = sampleRate / rate
  const ctx = new OfflineAudioContext(2, (track.length + pad) * per, sampleRate)
  const names = track.flatMap(({ ear }) => tones(ear, 0, 0).map((t) => t.name))
  const player = new Sound(ctx, await bank, await loadMusic(names))
  player.settings({ master: 0.92, ambience: 0.87, effects: 1 })
  player.start()
  const first = track.some((t) => t.cues.some((c) => c.stuff === 'first'))
  const tick = (i: number) => {
    if (i < pad) player.frame({ ...track[0]!.ear, ...(i === 0 && first ? { day: 1 } : {}) }, [], dt)
    else {
      const { ear, cues } = track[i - pad]!
      player.frame(ear, cues, dt)
    }
  }
  tick(0)
  const steps = Array.from({ length: track.length + pad - 1 }, (_, index) => {
    const i = index + 1
    return ctx.suspend(i / rate).then(() => {
      tick(i)
      return ctx.resume()
    })
  })
  const [mix] = await Promise.all([ctx.startRendering(), Promise.all(steps)])
  const pcm = new Float32Array(track.length * per * 2)
  for (let side = 0; side < 2; side++) {
    const data = mix.getChannelData(side).subarray(pad * per)
    for (let i = 0; i < data.length; i++) pcm[2 * i + side] = data[i]!
  }
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

export async function prepare(o: Cut, skip: number) {
  const frame = 'title' in o ? await night(o) : await field(o, skip)
  const track: Track[] = []
  return {
    next() {
      let image = ''
      for (let j = 0; j < skip; j++) {
        const t = frame(track.length, j === 0)
        if (j === 0) image = t.image
        track.push({ ear: t.ear, cues: t.cues })
      }
      return image
    },
    async finish() {
      if (track.length !== ticks(o)) throw Error('収録時間が合いません')
      return audio(track)
    },
  }
}
