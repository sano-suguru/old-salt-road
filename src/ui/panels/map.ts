import { entriesOf } from '../../core/keys.ts'
import { coast, places, roads, size, tracks, veins, type Place } from '../../world/chart.ts'
import { cell, seen } from '../../sim/map.ts'
import type { Game } from '../../sim/game.ts'
import { aims, aimsOf, cluesOf, markedStakes } from '../../sim/data/aims.ts'
import { lodgeOf } from '../../sim/foes/doorstep.ts'
import type { stakeOrder } from '../../sim/story.ts'
import { tower } from '../../world/regions/village/tower.ts'
import { core } from '../../world/regions/heart/mains.ts'
import { button, el } from '../dom.ts'
import { aimWord, hourWords } from '../words.ts'

// 地図。歩いた所だけを紙に描き足す。部位の名と、4本目より前の心臓の場所は出さない。
const whole = 0.5
const W = size.w * whole,
  H = size.h * whole
// 今いる辺りだけを大きく描く時の縮尺。町の通りと建物を見分けられる大きさにする。
const zoomed = 2.6
// 地下では、通路の曲がりが分かる大きさにする。
export const below = 5
// 大きく描く時に線で示す、城壁と柵。長さと厚さ（m）。
const ramparts: Partial<Record<string, { long: number; thick: number }>> = {
  cityWall: { long: 8, thick: 1.6 },
  cityWallStair: { long: 8, thick: 1.6 },
  curtainWall: { long: 8, thick: 1.6 },
  curtainStair: { long: 8, thick: 1.6 },
  palisade: { long: 3, thick: 0.6 },
}
const names = {
  ferry: '渡し場',
  village: '五つ岩の村',
  field: '赤旗の古戦場',
  hill: '赤旗の丘',
  marsh: '沈み村の沼',
  mine: '血の鉱山',
  city: 'ローデンの都',
  forest: '呼び声の森',
  fortress: '見張りの城塞',
  flower: '花の丘',
} satisfies Partial<Record<Place, string>>
const spots: Record<(typeof stakeOrder)[number], Place> = {
  field: 'hill',
  marsh: 'marsh',
  mine: 'mine',
  fortress: 'fortress',
}
export function mapPanel(g: Game, shut: () => void) {
  const c = el('canvas', 'map')
  c.width = W
  c.height = H
  // 最初の夜は、村の中のどこへ行くかを決める。
  let near = g.state.hero.layer > 0 || !!g.state.flags['tapOpen']
  const turn = () => {
    near = !near
    draw(g, c, near)
    scale.textContent = near ? '全体を見る' : 'この辺りを大きく見る'
  }
  const scale = button(near ? '全体を見る' : 'この辺りを大きく見る', turn, 'plain')
  c.onclick = turn
  c.onwheel = (e) => {
    if (e.deltaY < 0 !== near) turn()
  }
  draw(g, c, near)
  const { state } = g
  const aim = aimWord(state),
    rows = [...aimsOf(g), ...cluesOf(g)]
  return el(
    'div',
    'panel wide chart',
    el(
      'header',
      '',
      el('h2', '', '地図'),
      el('span', 'hour', hourWords(state.time)),
      el('span', 'grow'),
      scale,
      button('閉じる', shut, 'plain'),
    ),
    el(
      'div',
      'sheet',
      c,
      !state.ending &&
        el(
          'div',
          'words scroll',
          aim && el('p', 'aim', aim),
          rows.length > 0 &&
            el('dl', 'aims', ...rows.flatMap((a) => [el('dt', '', a.name), el('dd', '', a.text)])),
        ),
    ),
  )
}
const grain = (i: number, j: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return v - Math.floor(v)
}
function draw(g: Game, c: HTMLCanvasElement, near: boolean) {
  const p = c.getContext('2d')!,
    { state, site } = g
  // 地下の座標は、地上の真下に合わせてある。
  const at = state.hero,
    S = !near ? whole : at.layer ? below : zoomed
  // 紙の左上に来る所。
  const X = near ? Math.max(0, Math.min(size.w - W / S, at.x - W / S / 2)) : 0,
    Y = near ? Math.max(0, Math.min(size.h - H / S, at.y - H / S / 2)) : 0
  p.fillStyle = '#c9b48a'
  p.fillRect(0, 0, W, H)
  for (let i = 0; i < W; i += 3)
    for (let j = 0; j < H; j += 3) {
      const v = grain(i, j)
      p.fillStyle = v > 0.5 ? 'rgba(90,62,30,.05)' : 'rgba(255,240,200,.05)'
      p.fillRect(i, j, 3, 3)
    }
  const line = (pts: readonly { x: number; y: number }[], close = false) => {
    p.beginPath()
    pts.forEach((v, i) => (i ? p.lineTo(v.x * S, v.y * S) : p.moveTo(v.x * S, v.y * S)))
    if (close) p.closePath()
  }
  // 歩いた所だけを切り抜いて、陸の絵を重ねる。
  const land = document.createElement('canvas')
  land.width = W
  land.height = H
  const q = land.getContext('2d')!
  const img = q.createImageData(W, H)
  const { land: ground } = site.survey
  for (let j = 0; j < H; j += 2)
    for (let i = 0; i < W; i += 2) {
      const x = X + i / S,
        y = Y + j / S
      if (!seen(state.map, Math.floor(x / cell), Math.floor(y / cell))) continue
      const up = ground.height(x, y),
        e = ground.height(x + 5, y + 5) - up,
        w = ground.water(x, y)
      let r = 150,
        gg = 128,
        b = 84
      if (w > up) [r, gg, b] = [104, 118, 122]
      else {
        const s = Math.max(-1, Math.min(1, e * 0.32)),
          rise = Math.min(1, Math.max(0, up) / 26)
        const k = 1 - s * 0.42 + rise * 0.18
        r = Math.min(230, 158 * k)
        gg = Math.min(214, 138 * k)
        b = Math.min(170, 98 * k)
        // 等高線。
        if (Math.floor(up / 3) !== Math.floor((up + e) / 3))
          [r, gg, b] = [r * 0.7, gg * 0.68, b * 0.66]
      }
      for (let a = 0; a < 4; a++) {
        const t = ((j + (a >> 1)) * W + i + (a & 1)) * 4
        img.data.set([r, gg, b, 235], t)
      }
    }
  q.putImageData(img, 0, 0)
  p.save()
  p.filter = 'blur(1.1px)'
  p.drawImage(land, 0, 0)
  p.restore()
  if (near && at.layer) {
    cellar(g, p, X, Y, S)
    north(p)
    return
  }
  p.save()
  p.translate(-X * S, -Y * S)
  const known = (x: number, y: number) =>
    seen(state.map, Math.floor(x / cell), Math.floor(y / cell))
  // 全体の輪郭は、昔の測量で描かれている。
  line(coast, true)
  p.strokeStyle = 'rgba(70,46,24,.75)'
  p.lineWidth = 1.5
  p.stroke()
  const partly = (
    pts: readonly { x: number; y: number }[],
    style: string,
    wide: number,
    dash: number[],
  ) => {
    p.strokeStyle = style
    p.lineWidth = wide
    p.setLineDash(dash)
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!,
        b = pts[i + 1]!,
        n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 9)
      for (let k = 0; k < n; k++) {
        const u = k / n,
          v = (k + 1) / n,
          x = a.x + (b.x - a.x) * u,
          y = a.y + (b.y - a.y) * u
        if (!known(x, y)) continue
        p.beginPath()
        p.moveTo(x * S, y * S)
        p.lineTo((a.x + (b.x - a.x) * v) * S, (a.y + (b.y - a.y) * v) * S)
        p.stroke()
      }
    }
    p.setLineDash([])
  }
  for (const v of veins) partly(v, 'rgba(190,82,30,.55)', 1.4, [])
  for (const r of roads) partly(r.path, 'rgba(74,48,26,.85)', 1.6, [])
  for (const r of tracks) partly(r.path, 'rgba(74,48,26,.7)', 1, [])
  // 歩いた所の建物。大きく描く時だけ、壁の形が分かる。
  if (near) {
    p.strokeStyle = 'rgba(62,38,20,.9)'
    for (const o of site.items) {
      const run = ramparts[o.part]
      if (!run || o.layer || !known(o.x, o.y) || !site.shown(o)) continue
      const dx = (Math.cos(o.turn) * run.long) / 2,
        dy = (Math.sin(o.turn) * run.long) / 2
      p.lineWidth = run.thick * S
      p.beginPath()
      p.moveTo((o.x - dx) * S, (o.y - dy) * S)
      p.lineTo((o.x + dx) * S, (o.y + dy) * S)
      p.stroke()
    }
    for (const v of site.houses) {
      const low = v.rooms[0]
      if (!low || v.item.layer || !known(low.cx, low.cy) || !site.shown(v.item)) continue
      p.beginPath()
      for (const r of v.rooms) {
        if (Math.abs(r.z - low.z) > 1) continue
        p.save()
        p.translate(r.cx * S, r.cy * S)
        p.rotate(v.item.turn)
        p.rect((-r.w / 2) * S, (-r.d / 2) * S, r.w * S, r.d * S)
        p.restore()
      }
      p.fillStyle = 'rgba(96,62,36,.45)'
      p.fill()
      p.strokeStyle = 'rgba(62,38,20,.9)'
      p.lineWidth = 1.6
      p.stroke()
    }
  }
  p.font = '13px "Text"'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  const stakeAt = (id: (typeof stakeOrder)[number]) => {
    const o =
      site.posts.find((v) => v.use === 'stake' && v.data?.['id'] === id) ?? places[spots[id]]
    return { x: o.x * S, y: o.y * S }
  }
  const stakes = markedStakes(g)
  // 地下への入口がある大聖堂。
  const crypt = site.posts.find((o) => o.id === 'sign/city/crypt') ?? places.city,
    sought = state.flags['heartOpen'] && !state.ending,
    heart = sought ? { x: crypt.x * S, y: crypt.y * S } : undefined,
    rift = site.passages.find((o) => o.id.endsWith('/graves') && site.shown(o))?.a
  const me = { x: at.x * S, y: at.y * S }
  // 名が重なる時は、先に書いた広い所の名を残す。今いる所の矢印にも重ねない。
  const taken = [me, ...stakes.map(stakeAt)].map((o, i) => ({
    x: o.x,
    y: i ? o.y - 6 : o.y,
    w: 11,
  }))
  const label = (text: string, x: number, y: number, always = false) => {
    const w = p.measureText(text).width / 2 + 3
    if (
      !always &&
      taken.some((o) => Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < (near ? 14 : 24))
    )
      return
    taken.push({ x, y, w })
    p.lineWidth = 3
    p.strokeStyle = 'rgba(214,194,150,.85)'
    p.strokeText(text, x, y)
    p.fillText(text, x, y)
  }
  const mark = (x: number, y: number, text: string, strong = true) => {
    p.fillStyle = 'rgba(60,34,18,.95)'
    if (strong) p.fillRect(x * S - 2, y * S - 2, 5, 5)
    // 楔の印のすぐ下に書く時は、印に触れない所まで下げる。
    const under = stakes.map(stakeAt).filter((o) => Math.abs(o.x - x * S) < 40 && o.y <= y * S + 12)
    const low = Math.max(
      y * S + 12,
      ...under.map((o) => Math.min(o.y + 24, y * S + 24)),
      heart && Math.hypot(heart.x - x * S, heart.y - y * S) < 50 ? heart.y + 28 : 0,
    )
    const hit =
      Math.abs(me.x - x * S) < 11 + p.measureText(text).width / 2 && Math.abs(me.y - low) < 15
    label(text, x * S, hit ? me.y + 16 : low, true)
  }
  for (const [id, name] of entriesOf(names))
    if (known(places[id].x, places[id].y)) mark(places[id].x, places[id].y, name)
  // リーゼに聞いた所は、まだ行っていなくても分かる。
  if (near && state.folk.liese.met) {
    const inn = lodgeOf(g)?.house.item
    mark(tower.x, tower.y, '塔')
    if (inn) mark(inn.x, inn.y, '二階家')
  }
  p.font = '11px "Text"'
  for (const z of site.zones) {
    if (
      !z.name ||
      z.layer ||
      !state.places.includes(z.id) ||
      Object.values<string>(names).includes(z.name)
    )
      continue
    p.fillStyle = 'rgba(80,50,28,.8)'
    p.beginPath()
    p.arc(z.x * S, z.y * S, 1.6, 0, 6.3)
    p.fill()
    p.fillStyle = 'rgba(70,42,22,.85)'
    label(z.name, z.x * S, z.y * S - 8)
  }
  // 楔。方角は、村で聞いた時から分かっている。残っている楔は国の印で示し、抜いた楔は輪を外す。
  for (const id of stakes) {
    const { x, y } = stakeAt(id),
      down = state.stakes.includes(id)
    p.strokeStyle = down ? 'rgba(40,30,26,.9)' : '#b3401c'
    p.fillStyle = down ? 'rgba(40,30,26,.9)' : '#d8622a'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(x - 4, y - 23)
    p.lineTo(x + 4, y - 23)
    p.lineTo(x, y + 2)
    p.closePath()
    if (down) p.fill()
    else {
      p.fill()
      p.beginPath()
      p.arc(x, y - 14, 7, 0, 6.3)
      p.stroke()
      // まだ行っていない土地は、名が出ていない。どの印がどの楔かを、下の説明と結び付ける。
      if (!known(places[spots[id]].x, places[spots[id]].y)) {
        p.fillStyle = 'rgba(70,42,22,.85)'
        p.font = '13px "Text"'
        label(aims[id].name, x, y + 17, true)
      }
    }
  }
  if (heart) {
    const { x, y } = heart
    p.strokeStyle = '#a01818'
    p.lineWidth = 2
    for (const r of [7, 12, 17]) {
      p.beginPath()
      p.arc(x, y, r, 0, 6.3)
      p.stroke()
    }
    p.fillStyle = '#801010'
    p.font = '13px "Text"'
    p.fillText('大聖堂', x, y - 26)
  }
  if (sought && rift) {
    const x = rift.x * S,
      y = rift.y * S
    p.strokeStyle = '#a01818'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(x - 5, y - 4)
    p.lineTo(x - 1, y + 1)
    p.lineTo(x + 1, y - 2)
    p.lineTo(x + 5, y + 4)
    p.stroke()
    if (near) {
      p.fillStyle = '#801010'
      p.font = '12px "Text"'
      label('墓地の裂け目', x, y - 11, true)
    }
  }
  // 倒れた所に残した袋。
  for (const s of state.sacks) {
    sack(p, s.x * S, s.y * S)
    p.fillStyle = '#3a2412'
    p.font = '13px "Text"'
    label(s.layer ? '袋（地下）' : '袋', s.x * S, s.y * S - 14, true)
  }
  arrow(p, me.x, me.y, at.facing)
  p.restore()
  north(p)
}
// 文と道しるべは方角で書く。画面の上は北ではないので、地図に北を示す。
function north(p: CanvasRenderingContext2D) {
  p.save()
  p.translate(W - 26, 38)
  p.fillStyle = p.strokeStyle = 'rgba(60,34,18,.9)'
  p.lineWidth = 1.2
  p.beginPath()
  p.moveTo(0, -11)
  p.lineTo(5, 9)
  p.lineTo(0, 5)
  p.lineTo(-5, 9)
  p.closePath()
  p.stroke()
  p.beginPath()
  p.moveTo(0, -11)
  p.lineTo(0, 5)
  p.lineTo(-5, 9)
  p.closePath()
  p.fill()
  p.font = '13px "Text"'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.fillText('北', 0, -21)
  p.restore()
}
function sack(p: CanvasRenderingContext2D, x: number, y: number) {
  p.fillStyle = '#7a4a1e'
  p.strokeStyle = '#efe2bd'
  p.lineWidth = 1.5
  p.beginPath()
  p.moveTo(x - 2, y - 3)
  p.lineTo(x - 4, y - 7)
  p.lineTo(x + 4, y - 7)
  p.lineTo(x + 2, y - 3)
  p.bezierCurveTo(x + 9, y + 2, x + 6, y + 7, x, y + 7)
  p.bezierCurveTo(x - 6, y + 7, x - 9, y + 2, x - 2, y - 3)
  p.stroke()
  p.fill()
}
// 今いる所と向き。
function arrow(p: CanvasRenderingContext2D, x: number, y: number, facing: number) {
  p.save()
  p.translate(x, y)
  p.rotate(facing)
  p.fillStyle = '#1c1412'
  p.strokeStyle = '#efe2bd'
  p.lineWidth = 1.5
  p.beginPath()
  p.moveTo(8, 0)
  p.lineTo(-5, 5)
  p.lineTo(-2, 0)
  p.lineTo(-5, -5)
  p.closePath()
  p.stroke()
  p.fill()
  p.restore()
}
export type Label = { x: number; y: number; w: number }
// 近い口の名が重なる時は、上へずらして全部読めるようにする。
export function apart(taken: Label[], x: number, low: number, w: number) {
  let y = low
  while (taken.some((o) => Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < 16)) y -= 4
  taken.push({ x, y, w })
  return y
}
// 地下の、歩いた所の形。地上の絵を薄く残し、どの建物の下にいるかも分かるようにする。
function cellar(g: Game, p: CanvasRenderingContext2D, X: number, Y: number, S: number) {
  const { state, site } = g,
    { hero } = state,
    cave = site.cave(hero.layer)!
  p.fillStyle = 'rgba(58,42,30,.72)'
  p.fillRect(0, 0, W, H)
  const step = 3,
    known = (x: number, y: number) =>
      seen(state.map, Math.floor(x / cell), Math.floor(y / cell), hero.layer)
  for (let j = 0; j < H; j += step)
    for (let i = 0; i < W; i += step) {
      const x = X + i / S,
        y = Y + j / S
      if (!known(x, y)) continue
      const d = cave.open(x, y)
      if (d > 0.5) continue
      p.fillStyle = d > -0.1 ? '#2a1a12' : grain(i, j) > 0.5 ? '#bfa678' : '#b89e70'
      p.fillRect(i, j, step, step)
    }
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.font = '13px "Text"'
  const taken: Label[] = []
  const write = (text: string, x: number, low: number, ink: string) => {
    const y = apart(taken, x, low, p.measureText(text).width / 2 + 4)
    p.lineWidth = 3
    p.strokeStyle = 'rgba(214,194,150,.9)'
    p.strokeText(text, x, y)
    p.fillStyle = ink
    p.fillText(text, x, y)
  }
  // 出口。どこへ通じるかは、近づいた時に分かる。
  for (const o of site.passages)
    for (const e of [o.a, o.b]) {
      if (e.layer !== hero.layer || !known(e.x, e.y) || (o.when && !g.space.on(o.when))) continue
      p.fillStyle = '#4a2c16'
      p.fillRect((e.x - X) * S - 2, (e.y - Y) * S - 2, 5, 5)
      write(o.place ?? o.name, (e.x - X) * S, (e.y - Y) * S - 14, '#4a2c16')
    }
  for (const s of state.sacks) {
    if (s.layer !== hero.layer) continue
    const x = (s.x - X) * S,
      y = (s.y - Y) * S
    sack(p, x, y)
    write('袋', x, y - 14, '#4a2c16')
  }
  // 鼓動の来る方。床と壁の脈で分かる事を、地図にも残す。
  if (cave.plan.region === 'heart' && !state.ending) {
    const x = Math.max(24, Math.min(W - 24, (core.x - X) * S)),
      y = Math.max(24, Math.min(H - 24, (core.y - Y) * S))
    p.strokeStyle = '#a01818'
    p.lineWidth = 2
    for (const r of [7, 12, 17]) {
      p.beginPath()
      p.arc(x, y, r, 0, 6.3)
      p.stroke()
    }
  }
  arrow(p, (hero.x - X) * S, (hero.y - Y) * S, hero.facing)
}
