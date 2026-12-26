import { entriesOf, has } from '../../core/keys.ts'
import { coast, places, roads, size, tracks, veins, type Place } from '../../world/chart.ts'
import { cell, seen } from '../../sim/map.ts'
import type { Game } from '../../sim/game.ts'
import { aimsOf } from '../../sim/data/aims.ts'
import { stakeOrder } from '../../sim/story.ts'
import { button, el } from '../dom.ts'
import { hourWords } from '../words.ts'

// 地図。歩いた所だけを紙に描き足す。部位の名と、4本目より前の心臓の場所は出さない。
const S = 0.5
const W = size.w * S,
  H = size.h * S
const names = {
  ferry: '渡し場',
  village: '五つ岩の村',
  field: '赤旗の古戦場',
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
export function mapPanel(g: Game, close: () => void) {
  const c = el('canvas', 'map')
  c.width = W
  c.height = H
  draw(g, c)
  const { state } = g
  const n = state.stakes.length,
    left = 4 - n
  const aim = state.ending
    ? ''
    : state.flags['heartOpen']
      ? '4本の楔を打っても、鼓動は止まらない。都の大聖堂の地下が開いた。その奥へ下りる'
      : state.flags['stakesKnown']
        ? `楔を打ち直す。残り${['なし', '1本', '2本', '3本', '4本'][left]}。どれから行ってもいい。大槌は楔の根元にある`
        : state.flags['lost/liese']
          ? '地鳴りの手掛かりを、五つ岩の村の空き家で探す'
          : state.folk.liese.met
            ? '最初の夜を、五つ岩の村で越す。朝になったら、薬師のリーゼに地鳴りの話を聞く'
            : state.flags['been/village']
              ? '日が落ちる前に、薬師のリーゼを訪ねる。広場の北の、石壁に赤い屋根の家にいる'
              : '道の先の、五つ岩の村で最初の夜を越す'
  return el(
    'div',
    'panel wide chart',
    el(
      'header',
      '',
      el('h2', '', '地図'),
      el('span', 'hour', hourWords(state.time)),
      el('span', 'grow'),
      button('閉じる', close, 'plain'),
    ),
    c,
    aim && el('p', 'aim', aim),
    !state.ending &&
      !!state.flags['stakesKnown'] &&
      left > 0 &&
      el('dl', 'aims', ...aimsOf(g).flatMap((a) => [el('dt', '', a.name), el('dd', '', a.text)])),
  )
}
const grain = (i: number, j: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return v - Math.floor(v)
}
function draw(g: Game, c: HTMLCanvasElement) {
  const p = c.getContext('2d')!,
    { state, site } = g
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
      if (!seen(state.map, Math.floor(i / S / cell), Math.floor(j / S / cell))) continue
      const x = i / S,
        y = j / S
      const h = ground.height(x, y),
        e = ground.height(x + 5, y + 5) - h,
        w = ground.water(x, y)
      let r = 150,
        gg = 128,
        b = 84
      if (w > h) [r, gg, b] = [104, 118, 122]
      else {
        const s = Math.max(-1, Math.min(1, e * 0.32)),
          up = Math.min(1, Math.max(0, h) / 26)
        const k = 1 - s * 0.42 + up * 0.18
        r = Math.min(230, 158 * k)
        gg = Math.min(214, 138 * k)
        b = Math.min(170, 98 * k)
        // 等高線。
        if (Math.floor(h / 3) !== Math.floor((h + e) / 3))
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
  p.font = '13px "Text"'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  const stakeAt = (id: (typeof stakeOrder)[number]) => {
    const at =
      site.posts.find((v) => v.use === 'stake' && v.data?.['id'] === id) ?? places[spots[id]]
    return { x: at.x * S, y: at.y * S }
  }
  const stakes = state.flags['stakesKnown'] || state.stakes.length ? stakeOrder : []
  // 地下への入口がある大聖堂。
  const crypt = site.posts.find((o) => o.id === 'sign/city/crypt') ?? places.city,
    heart = state.flags['heartOpen'] ? { x: crypt.x * S, y: crypt.y * S } : undefined
  const h = state.hero,
    at = h.layer && has(places, state.region) ? places[state.region] : h,
    me = { x: at.x * S, y: at.y * S }
  // 名が重なる時は、先に書いた広い所の名を残す。今いる所の矢印にも重ねない。
  const taken = [me, ...stakes.map(stakeAt)].map((o, i) => ({
    x: o.x,
    y: i ? o.y - 6 : o.y,
    w: 11,
  }))
  const label = (text: string, x: number, y: number, always = false) => {
    const w = p.measureText(text).width / 2 + 3
    if (!always && taken.some((o) => Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < 14)) return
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
  // 楔。方角は、村で聞いた時から分かっている。
  for (const id of stakes) {
    const { x, y } = stakeAt(id),
      down = state.stakes.includes(id)
    p.strokeStyle = down ? 'rgba(40,30,26,.9)' : '#b3401c'
    p.fillStyle = down ? 'rgba(40,30,26,.9)' : '#d8622a'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(x - 4, y - 13)
    p.lineTo(x + 4, y - 13)
    p.lineTo(x, y + 2)
    p.closePath()
    if (down) p.fill()
    else {
      p.fill()
      p.beginPath()
      p.arc(x, y - 7, 11, 0, 6.3)
      p.stroke()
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
  // 今いる所と向き。
  p.save()
  p.translate(me.x, me.y)
  p.rotate(h.facing)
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
