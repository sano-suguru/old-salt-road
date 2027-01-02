import { entriesOf } from '../../core/keys.ts'
import { clamp } from '../../core/math.ts'
import { coast, places, roads, size, tracks, veins, type Place } from '../../world/chart.ts'
import { cell, cols, rows, seen } from '../../sim/map.ts'
import type { Game } from '../../sim/game.ts'
import { aims, aimsOf, cluesOf, markedStakes } from '../../sim/data/aims.ts'
import { lodgeOf } from '../../sim/foes/doorstep.ts'
import type { stakeOrder } from '../../sim/story.ts'
import { tower } from '../../world/regions/village/tower.ts'
import { core } from '../../world/regions/heart/mains.ts'
import { button, el } from '../dom.ts'
import { aimWord, hourWords, regionNames } from '../words.ts'

// 地図。歩いた所だけを紙に描き足す。部位の名と、4本目より前の心臓の場所は出さない。
const whole = 0.5
const W = size.w * whole,
  H = size.h * whole
// 今いる辺りだけを大きく描く時の縮尺。町の通りと建物を見分けられる大きさにする。
const zoomed = 2.6
// 地下は見つけた区画だけで縮尺を決める。未踏の部屋の広さや方向は教えない。
export function belowView({ hero, map, sacks }: Game['state']) {
  let left = hero.x,
    right = left,
    top = hero.y,
    bottom = top
  const include = (x: number, y: number) => {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      if (seen(map, i, j, hero.layer)) {
        include(i * cell, j * cell)
        include((i + 1) * cell, (j + 1) * cell)
      }
  for (const a of sacks) if (a.layer === hero.layer) include(a.x, a.y)
  // 長い地下でも、同じ階に残した袋と見つけた出口を一枚に収める。
  const scale = Math.min(16, (W - 168) / (right - left), (H - 116) / (bottom - top))
  return { x: (left + right) / 2, y: (top + bottom) / 2, scale }
}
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
const key = (kind: string, text: string) => el('span', '', el('i', kind), text)
export function mapPanel(g: Game, shut: () => void) {
  const c = el('canvas', 'map')
  c.width = W * 2
  c.height = H * 2
  const { state } = g,
    { hero } = state
  let near = hero.layer > 0 || !!state.flags['tapOpen']
  const scale = button('', turn, 'plain')
  const name = el('p', 'region')
  const face = el('div', 'atlas', c)
  const ink = () => {
    face.classList.toggle('local', near)
    scale.textContent = near ? '全体を見る' : 'この辺りを大きく見る'
    const area = near ? (hero.layer ? '地下' : '周辺') : '全島',
      region = regionNames[state.region]
    name.textContent = region && area !== region ? area + '　' + region : area
    c.setAttribute('aria-label', name.textContent)
    draw(g, c, near)
  }
  function turn() {
    near = !near
    ink()
  }
  c.onclick = turn
  c.onwheel = (e) => {
    if (e.deltaY && e.deltaY < 0 !== near) turn()
  }
  ink()
  // フォントの初回読み込みが終わっても、canvas に描いた地名は自動で変わらない。
  const font = '500 14px Logbook'
  if (!document.fonts.check(font, '地図'))
    void document.fonts.load(font, '地図').then(
      () => {
        if (c.isConnected) draw(g, c, near)
      },
      () => {},
    )
  const aim = aimWord(state),
    goals = [...aimsOf(g), ...cluesOf(g)]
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
      'survey',
      face,
      el(
        'aside',
        '',
        name,
        el(
          'div',
          'instructions scroll',
          aim && el('p', 'aim', aim),
          !state.ending &&
            goals.length > 0 &&
            el('dl', 'aims', ...goals.flatMap((a) => [el('dt', '', a.name), el('dd', '', a.text)])),
        ),
        el(
          'div',
          'legend',
          key('pointer', '現在地'),
          state.sacks.length > 0 && key('sack', '残した袋'),
          markedStakes(g).some((id) => !state.stakes.includes(id)) && key('stake', '楔'),
        ),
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
    view = near && at.layer ? belowView(state) : undefined,
    S = view?.scale ?? (near ? zoomed : whole)
  // 紙の左上に来る所。
  const X = clamp((view ?? at).x - W / S / 2, 0, size.w - W / S),
    Y = clamp((view ?? at).y - H / S / 2, 0, size.h - H / S)
  p.setTransform(2, 0, 0, 2, 0, 0)
  p.clearRect(0, 0, W, H)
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
      const col = Math.floor(x / cell),
        row = Math.floor(y / cell)
      if (!seen(state.map, col, row)) continue
      // 未踏の地形を描かず、歩いた側の縁だけを紙に溶かす。
      const u = x / cell - col,
        v = y / cell - row,
        dx = col + (u < 0.5 ? -1 : 1),
        dy = row + (v < 0.5 ? -1 : 1),
        left = Math.min(u, 1 - u),
        top = Math.min(v, 1 - v)
      const edge = Math.min(
        seen(state.map, dx, row) ? 1 : left,
        seen(state.map, col, dy) ? 1 : top,
        seen(state.map, dx, dy) ? 1 : Math.sqrt(left * left + top * top),
      )
      const tooth = grain(i, j),
        strength = Math.min(1, edge * (1.45 + 0.95 * tooth))

      const up = ground.height(x, y),
        e = ground.height(x + 5, y + 5) - up,
        w = ground.water(x, y)
      let r: number, gg: number, b: number
      if (w > up) [r, gg, b] = [67, 99, 105]
      else {
        const s = Math.max(-1, Math.min(1, e * 0.32)),
          rise = Math.min(1, Math.max(0, up) / 26)
        const k = 1 - s * 0.42 + rise * 0.18
        r = Math.min(230, 158 * k)
        gg = Math.min(214, 138 * k)
        b = Math.min(170, 98 * k)
        // 等高線。
        if (Math.floor(up / 3) !== Math.floor((up + e * 0.38) / 3))
          [r, gg, b] = [r * 0.56, gg * 0.48, b * 0.41]
      }
      for (let a = 0; a < 4; a++) {
        const t = ((j + (a >> 1)) * W + i + (a & 1)) * 4
        img.data[t] = r
        img.data[t + 1] = gg
        img.data[t + 2] = b
        img.data[t + 3] = (134 + tooth * 70) * strength
      }
    }
  q.putImageData(img, 0, 0)
  p.drawImage(land, 0, 0)
  if (near && at.layer) {
    cellar(g, p, X, Y, S)
    north(p, true)
    return
  }
  p.save()
  p.translate(-X * S, -Y * S)
  const known = (x: number, y: number) =>
    seen(state.map, Math.floor(x / cell), Math.floor(y / cell))
  // 全体の輪郭は、昔の測量で描かれている。
  const shore = new Path2D()
  for (const [i, a] of coast.entries()) {
    const b = coast[(i + 1) % coast.length]!,
      dx = b.x - a.x,
      dy = b.y - a.y,
      n = Math.ceil(Math.hypot(dx, dy) / 3)
    if (i === 0) shore.moveTo(a.x * S, a.y * S)
    for (let step = 1; step <= n; step++) {
      const t = step / n,
        u = t * (1 - t) * 4
      shore.lineTo(
        (a.x + dx * t) * S + u * (grain(i, step) - 0.5) * 2.8,
        (a.y + dy * t) * S + u * (grain(step, i) - 0.5) * 2.8,
      )
    }
  }
  shore.closePath()
  p.save()
  const sea = new Path2D(shore)
  sea.rect(X * S, Y * S, W, H)
  p.clip(sea, 'evenodd')
  p.fillStyle = 'rgba(48,69,76,.25)'
  p.fillRect(X * S, Y * S, W, H)
  p.lineJoin = 'round'
  p.strokeStyle = '#47271526'
  for (const width of [6, 13, 24]) {
    p.lineWidth = width
    p.stroke(shore)
  }
  p.setLineDash([0.6, 2.2])
  p.strokeStyle = '#3b221a74'
  p.lineWidth = 14
  p.stroke(shore)
  p.setLineDash([])
  p.strokeStyle = '#35231985'
  p.lineWidth = 0.68
  p.beginPath()
  for (let j = 8; j < H; j += 13)
    for (let i = 0; i < W; i += 29) {
      const a = grain(i, j),
        x = i + a * 15 + X * S,
        y = j + a * 8 + Y * S
      if (a < 0.36) continue
      p.moveTo(x, y)
      p.quadraticCurveTo(x + 3, y + 2, x + 7, y)
      p.quadraticCurveTo(x + 10, y + 2, x + 14, y)
    }
  p.stroke()
  p.restore()
  p.strokeStyle = '#55321c'
  p.lineJoin = 'round'
  p.lineWidth = 1.24
  p.stroke(shore)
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
  p.font = '500 14px Logbook, serif'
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
    p.strokeStyle = 'rgba(232,212,172,.88)'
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
  p.font = '500 12px Logbook, serif'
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
      // まだ行っていない土地は、名が出ていない。どの印がどの楔かを、手掛かりの文と結び付ける。
      if (!known(places[spots[id]].x, places[spots[id]].y)) {
        p.fillStyle = 'rgba(70,42,22,.85)'
        p.font = '500 14px Logbook, serif'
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
    p.font = '500 14px Logbook, serif'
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
      p.font = '500 13px Logbook, serif'
      label('墓地の裂け目', x, y - 11, true)
    }
  }
  // 倒れた所に残した袋。
  for (const s of state.sacks) {
    sack(p, s.x * S, s.y * S)
    p.fillStyle = '#3a2412'
    p.font = '500 14px Logbook, serif'
    label(s.layer ? '袋（地下）' : '袋', s.x * S, s.y * S - 14, true)
  }
  arrow(p, me.x, me.y, at.facing)
  p.restore()
  north(p)
}
// 文と道しるべは方角で書く。画面の上は北ではないので、地図に北を示す。
function north(p: CanvasRenderingContext2D, underground = false) {
  p.save()
  p.translate(W - 49, 57)
  const dark = underground ? '#e9cb96' : '#492617',
    red = underground ? '#f49a68' : '#892e1d'
  p.strokeStyle = dark
  for (const r of [19, 23, 25]) {
    p.lineWidth = r === 23 ? 1 : 0.6
    p.beginPath()
    p.arc(0, 0, r, 0, 2 * Math.PI)
    p.stroke()
  }
  for (let i = 0; i < 32; i++) {
    p.rotate(Math.PI / 16)
    p.beginPath()
    p.moveTo(0, -20)
    p.lineTo(0, -23)
    p.stroke()
  }
  for (let i = 0; i < 8; i++) {
    p.rotate(Math.PI / 4)
    const length = i % 2 ? 19 : 32
    p.fillStyle = i === 7 ? red : dark
    p.beginPath()
    p.moveTo(0, -length)
    p.lineTo(-4, 0)
    p.lineTo(0, 0)
    p.closePath()
    p.fill()
    p.beginPath()
    p.moveTo(0, -length)
    p.lineTo(4, 0)
    p.stroke()
  }
  p.fillStyle = red
  p.beginPath()
  p.arc(0, 0, 3, 0, 2 * Math.PI)
  p.fill()
  p.fillStyle = dark
  p.font = '500 14px Logbook, serif'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.fillText('北', 0, -39)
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
  p.fillStyle = '#701712'
  p.strokeStyle = '#efe2bd'
  p.lineWidth = 1.5
  p.beginPath()
  p.moveTo(10, 0)
  p.lineTo(-7, 6)
  p.lineTo(-3, 0)
  p.lineTo(-7, -6)
  p.closePath()
  p.stroke()
  p.fill()
  p.restore()
}
export type Label = { x: number; y: number; w: number; h: number }
// 出口ごとに、印から線を引ける左右の余白を探す。
export function apart(
  taken: Label[],
  x: number,
  y: number,
  w: number,
  clear: (a: Label) => boolean,
) {
  const first = x < W / 2 ? -1 : 1
  for (let shift = 16; shift < H; shift += 23)
    for (const side of [first, -first])
      for (const dy of [-shift, shift]) {
        const a = { x: x + side * (w + 32), y: y + dy, w, h: 11 }
        if (a.x - w < 18 || a.x + w > W - 18 || a.y < 24 || a.y > H - 24) continue
        if (taken.some((b) => Math.abs(b.x - a.x) < w + b.w && Math.abs(b.y - a.y) < a.h + b.h))
          continue
        if (!clear(a)) continue
        taken.push(a)
        return a
      }
  return undefined
}
// 地下の、歩いた所の形。地上の絵を薄く残し、どの建物の下にいるかも分かるようにする。
function cellar(g: Game, p: CanvasRenderingContext2D, X: number, Y: number, S: number) {
  const { state, site } = g,
    { hero } = state,
    cave = site.cave(hero.layer)!
  p.fillStyle = 'rgba(43,32,30,.72)'
  p.fillRect(0, 0, W, H)
  const step = 3,
    floor = new Uint8Array((W / step) * Math.ceil(H / step)),
    known = (x: number, y: number) =>
      seen(state.map, Math.floor(x / cell), Math.floor(y / cell), hero.layer)
  for (let j = 0; j < H; j += step)
    for (let i = 0; i < W; i += step) {
      const x = X + i / S,
        y = Y + j / S
      if (!known(x, y)) continue
      const d = cave.open(x, y)
      if (d > 0.5) continue
      floor[(j / step) * (W / step) + i / step] = 1
      p.fillStyle = d > -0.1 ? '#2a1a12' : grain(i, j) > 0.5 ? '#d0b384' : '#c9aa78'
      p.fillRect(i, j, step, step)
    }
  // 文字の下に通路を隠さない。地図に描いた床と壁だけを調べる。
  const clear = ({ x, y, w, h }: Label) => {
    for (let j = Math.floor((y - h) / step); j <= (y + h) / step; j++)
      for (let i = Math.floor((x - w) / step); i <= (x + w) / step; i++)
        if (floor[j * (W / step) + i]) return false
    return true
  }
  const me = { x: (hero.x - X) * S, y: (hero.y - Y) * S }
  const taken: Label[] = [
    { ...me, w: 14, h: 14 },
    { x: W - 49, y: 50, w: 38, h: 46 },
  ]
  const pins: { x: number; y: number; name: string; bag: boolean }[] = []
  const add = (x: number, y: number, name: string, bag: boolean) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return
    pins.push({ x, y, name, bag })
    taken.push({ x, y, w: 10, h: 10 })
  }
  for (const o of site.passages)
    for (const e of [o.a, o.b]) {
      if (e.layer !== hero.layer || !known(e.x, e.y) || (o.when && !g.space.on(o.when))) continue
      add((e.x - X) * S, (e.y - Y) * S, o.place ?? o.name, false)
    }
  for (const s of state.sacks)
    if (s.layer === hero.layer) add((s.x - X) * S, (s.y - Y) * S, '袋', true)
  // 鼓動の来る方。床と壁の脈で分かる事を、地図にも残す。
  if (cave.plan.region === 'heart' && !state.ending) {
    const x = clamp((core.x - X) * S, 24, W - 24),
      y = clamp((core.y - Y) * S, 24, H - 24)
    taken.push({ x, y, w: 21, h: 21 })
    p.strokeStyle = '#a01818'
    p.lineWidth = 2
    for (const r of [7, 12, 17]) {
      p.beginPath()
      p.arc(x, y, r, 0, 6.3)
      p.stroke()
    }
  }
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.lineJoin = 'round'
  p.font = '500 15px Logbook, serif'
  const labels = pins.map(({ x, y, name }) => {
    const at = apart(taken, x, y, p.measureText(name).width / 2 + 5, clear)
    if (at) {
      p.beginPath()
      p.moveTo(x, y)
      p.lineTo(at.x < x ? at.x + at.w : at.x - at.w, at.y)
      p.strokeStyle = '#382315'
      p.lineWidth = 2.5
      p.stroke()
      p.strokeStyle = '#d9bb84'
      p.lineWidth = 1
      p.stroke()
    }
    return { at, name }
  })
  for (const { at, name } of labels)
    if (at) {
      p.lineWidth = 3
      p.strokeStyle = '#362317'
      p.strokeText(name, at.x, at.y)
      p.fillStyle = '#f7dfac'
      p.fillText(name, at.x, at.y)
    }
  for (const { x, y, bag } of pins) {
    if (bag) sack(p, x, y)
    else {
      p.fillStyle = '#48291a'
      p.fillRect(x - 3, y - 3, 6, 6)
      p.fillStyle = '#e6c894'
      p.fillRect(x - 1, y - 1, 2, 2)
    }
  }
  arrow(p, me.x, me.y, hero.facing)
}
