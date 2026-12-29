import { packNames } from '../../src/art/parts/index.ts'
import { Stage } from '../../src/render/stage.ts'
import { W, H } from '../../src/render/screen.ts'
import { rate } from '../../src/sim/state.ts'
import { Carver } from '../../src/view/carver.ts'
import { Scene } from '../../src/view/scene.ts'
import { build } from '../../src/world/build.ts'
import { start } from './play.ts'
import type { Photo } from './photos.ts'

function studio() {
  const canvas = document.createElement('canvas')
  canvas.width = W * 2
  canvas.height = H * 2
  const stage = new Stage(canvas, '/'),
    carver = new Carver()
  for (const p of packNames) stage.quarry.pack(p)
  stage.quarry.world(1, [])
  return { stage, carver, site: build(1), clock: 0 }
}

let room: ReturnType<typeof studio> | undefined

// 地形と読み込んだ部品だけを使い回す。撮影中の世界は一つずつ進める。
export function session(p: Photo) {
  const shared = (room ??= studio())
  const { stage, carver, site } = shared
  const { game, advance } = start(p, site)
  const scene = new Scene(stage, carver)
  const look = {
    bright: p.bright ?? 1,
    shake: 0,
    flash: 1,
    gore: 0.35,
    wide: Math.PI * 2,
    outline: false,
    light: false,
  }
  const h = game.state.hero
  let next = 0
  return async (frame: number) => {
    if (frame < next) throw Error('撮影する順序を確認してください')
    const first = next === 0
    while (next <= frame) {
      const moved = advance(next++)
      if (moved && !first) scene.tick(game)
    }
    if (first) scene.reset(game)
    scene.eye.dir = p.dir ?? 0
    scene.eye.zoom = p.zoom ?? 2
    const target = p.subject
      ? game.active.find((f) => f.kind === p.subject && !f.hidden && f.dead === undefined)
      : undefined
    if (p.subject && !target) throw Error(`${p.id} に ${p.subject} がいません`)
    const base = target ?? h
    const time = 12 + frame / rate
    const draw = (hidden: boolean) => {
      const shot = scene.frame(game, 1, hidden ? time - 0.2 : time, 0.1, look)
      if (p.camera) {
        const [dx, dy, dz, k] = p.camera
        shot.camera = {
          x: base.x + (h.x - base.x) * 0.4 + dx,
          y: base.y + (h.y - base.y) * 0.4 + dy,
          z: base.z + dz,
          k,
          angle: scene.eye.angle,
        }
      }
      shared.clock += 0.1
      stage.draw({ ...shot, seconds: shared.clock, hidden })
      return shot.camera
    }
    const deadline = performance.now() + 180000
    let ready = 0
    while (ready < 6) {
      if (stage.lost || performance.now() > deadline) throw Error(`${p.id} の描画を準備できません`)
      if (packNames.some((n) => stage.quarry.packed(n) === 'failed'))
        throw Error('部品を読み込めません。pnpm art を確認してください')
      const c = draw(true)
      ready =
        stage.ready(c.x, c.y) &&
        !carver.busy &&
        scene.carve(game) &&
        packNames.every((n) => stage.quarry.packed(n) === 'ready')
          ? ready + 1
          : 0
      // oxlint-disable-next-line no-await-in-loop -- 背景と人物の準備を待つ。
      await new Promise((resolve) => setTimeout(resolve, 40))
    }
    // 前の場面との切り替えが終わるまで、ゲームを止めたまま描画する。
    for (let i = 0; i < 4; i++) draw(false)
    if (target && (!scene.seen(target.id) || target.form['hidden'] === 1))
      throw Error(`${p.id} の被写体が見えません`)
    if (stage.lost) throw Error('WebGL の描画が止まりました')
    return stage.canvas.toDataURL('image/png')
  }
}
