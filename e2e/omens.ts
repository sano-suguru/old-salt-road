import { type Actor, type Game } from '../src/game/model'
import { generate } from '../src/world/land'
import { altitude } from '../src/world/elevation'
import { projection } from '../src/view/projection'
import { Ranks } from '../src/view/ranks'
import { createScene } from '../src/view/scene'
import { mat } from '../src/view/palette'
import { listen } from '../src/view/audio'
import { feet } from '../src/view/figures'
import type { Batch } from '../src/view/batch'
import { marks, warning } from './hazards'
import { album, monitor, luma } from './frames'

// 予備動作だけを比較するため、敵の位置、建物の表示範囲、足元のマーカーは固定する。
type Mode = 'actual' | 'relaxed' | 'late' | 'part' | 'shadow'

// 4頂点×7値の一面。除く面は一点に畳んで、ほかの面の描画順を保つ。
function hide(layer: Batch, i: number) {
  for (let j = 7; j < 28; j += 7) layer.data.copyWithin(i + j, i, i + 3)
}
function mark(m: number, color: number) {
  return (
    m === mat.ring ||
    m === mat.warning ||
    m === mat.beastShadow ||
    m === mat.leaf ||
    (m === mat.flat && [0x713724, 0x305338, 0x76331e].includes(color))
  )
}

// 足元基準で前、右、高さ。体の反対側や隣の建物、主人公を計数に含めない。
function part(id: number, u: number, v: number, h: number, m: number) {
  switch (id) {
    case 1:
      return h > 0.64 // 伏せた背と爪
    case 2:
      return u > 0.18 && v > 0.07 && h < 0.52 // 地をかく右前脚と蹄
    case 3:
      return h > 1.41 && Math.abs(v) > 0.46 && u > -0.29 // 籠を避け、腕と手
    case 4:
      return h > 0.2 && v > 0.05 // 縄を持つ腕
    case 7:
      return u > 0.35 && h > 0.23 // 身を低くした猟犬の首と顎
    case 9:
      return h > 1.22 && v > 0.32 && u < 0.49 // 斧を持つ右腕
    case 10:
      return h > 1 // 立ち上がる人狼の胸から上
    case 11:
      return h > 1.75 // 棒と腕
    case 12:
    case 13:
      return m === mat.arm || m === mat.fan || m === mat.carving
    case 15:
      return u > 0.46 && h > 0.42 // 鎌首
    case 16:
      return u > 0.75 && h > 0.65 // 水馬の伏せた耳と顎
    default:
      throw Error('部位未指定 ' + id)
  }
}

function rest(a: Actor) {
  const idle = structuredClone(a)
  idle.windup = 0
  const c = idle.combat!
  delete c.dash
  delete c.special
  if (c.flight) c.flight.phase = a.name === 'ワイバーン' ? 'cruise' : 'perch'
  return idle
}

function compare(id: number, g: Game, a: Actor) {
  // 各呼出しの this を call で渡し、比較後は元のメソッドをそのまま戻す。
  // oxlint-disable-next-line typescript/unbound-method
  const original = Ranks.prototype.draw
  let mode: Mode = 'actual'
  const idle = rest(a)
  const ground = altitude(g, a)
  Ranks.prototype.draw = function (p, game, actor, blood, at) {
    if (actor !== a || mode === 'actual') {
      original.call(this, p, game, actor, blood, at)
      return
    }
    const start = p.count,
      people = p.people.count
    original.call(this, p, game, actor, blood, at)
    const data = p.data
    const anchor = feet(p, a.x, a.y)
    const dx = Math.cos(a.angle),
      dy = Math.sin(a.angle)
    const over = p.cover!.over
    if (mode === 'shadow') {
      for (const layer of [p, over])
        for (let i = 0; i < layer.count * 28; i += 28)
          if (layer.data[i + 3] === mat.beastShadow) hide(layer, i)
      return
    }
    const swap = mode === 'relaxed' || mode === 'late'
    for (let i = start * 28; i < p.count * 28; i += 28) {
      const m = data[i + 3]!
      if (mark(m, data[i + 4]!)) continue
      const x = (data[i]! + data[i + 21]!) / 2 - anchor.x
      const y = (data[i + 1]! + data[i + 22]!) / 2 - anchor.y
      const z = (data[i + 2]! + data[i + 23]!) / 2 - ground
      if (swap || part(id, dx * x + dy * y, dx * y - dy * x, z, m)) hide(p, i)
    }
    if (swap || id === 1) p.people.count = people
    if (swap) {
      const first = p.count,
        roof = over.count
      original.call(this, p, game, mode === 'late' ? { ...a, windup: 1 } : idle, blood, at)
      for (let i = first * 28; i < p.count * 28; i += 28)
        if (mark(p.data[i + 3]!, p.data[i + 4]!)) hide(p, i)
      over.count = roof
    }
  }
  return {
    set: (next: Mode) => {
      mode = next
    },
    release: () => {
      Ranks.prototype.draw = original
    },
  }
}

function ahead(g: Game, a: Actor, angle: number, k: number, frame: Uint32Array) {
  const p = g.player,
    view = projection(angle, k)
  const origin = view.project(p.x, p.y, altitude(g, p))
  const foot = view.project(a.x, a.y, altitude(g, a) + 0.13)
  const color = a.combat?.special === 'gaze' ? 0xa4e3fc : a.z ? 0x75dbff : 0x69d4ff
  const short = ['溺死者', '死んだ猟犬', '人狼'].includes(a.name)
  let count = 0
  for (let i = 0; i < frame.length; i++) {
    if ((frame[i]! & 0xffffff) !== color) continue
    const d = view.unproject(
      (i % 640) - 319.5 + Math.round(origin.x) - foot.x,
      179.5 - Math.floor(i / 640) + Math.round(origin.y) - foot.y,
      0,
    )
    const dot = d.x * Math.cos(a.angle) + d.y * Math.sin(a.angle)
    if (dot <= (short ? 0.65 : 1.06)) continue
    if (
      a.z &&
      Math.hypot(
        d.x - a.combat!.dash! * Math.cos(a.angle),
        d.y - a.combat!.dash! * Math.sin(a.angle),
      ) <= (a.name === 'ワイバーン' ? 1.06 : 0.56)
    )
      continue
    count++
  }
  return count
}

export function encounter(id: number) {
  const { g, a, windup } = warning(
    generate(518),
    marks.find(([n]) => n === id)!,
  )
  if (id !== 12) g.weather = id % 2 ? '霧' : '雨'
  const before = JSON.stringify(g)
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const pixels = monitor(gl),
    draw = createScene(gl)
  const { x, y } = g.player
  return (k: number, angle: number) => {
    const camera = { x, y, k, angle, alpha: 0, low: true, flash: false }
    const strip = album()
    const choice = compare(id, g, a)
    const show = (mode: Mode) => {
      choice.set(mode)
      draw(g, camera)
      return pixels()
    }
    try {
      const normal = show('actual')
      strip.record(a.id + '-' + k + '-' + angle, gl, normal)
      const idle = show('relaxed'),
        missing = show('part')
      const sky = a.z ? show('shadow') : undefined
      const late = [2, 3, 7, 9].includes(id) ? show('late') : undefined
      let pose = 0,
        visible = 0,
        contrast = 0,
        change = 0,
        shadow = 0
      for (let i = 0; i < normal.length; i++) {
        const px = normal[i]!
        if (sky && Math.abs(luma(sky[i]!) - luma(px)) >= 8) shadow++
        if (late && px !== late[i] && px !== missing[i]) change++
        if (px === idle[i]) continue
        pose++
        if (px === missing[i]) continue
        visible++
        if (Math.abs(luma(idle[i]!) - luma(px)) >= 8 && Math.abs(luma(missing[i]!) - luma(px)) >= 8)
          contrast++
      }
      const front = ahead(g, a, angle, k, normal)
      const caption = listen(g, angle, 0, 0, true)
      if (JSON.stringify(g) !== before) throw Error('比較で世界が変わった')
      return {
        pair: strip.pairs[0]!,
        row: { id, angle, k, windup, caption, front, pose, visible, contrast, shadow, change },
      }
    } finally {
      choice.release()
    }
  }
}
