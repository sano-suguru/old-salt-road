import { crossings, water } from '../world/terrain'
import { propRevision, inside } from '../world/space'
import { landmark, toggleMark } from '../world/travel'
import { noise } from '../view/palette'
import { mapSymbols, region, type Game, type Pos, type Mark } from '../game/model'
import { button, element, panel, row, area, clock } from './dom'
import './map.css'

// 同じ版木を紙面と凡例の両方に使う。原点が中心、幅20。
const seals = {
  目印: 'M-7 -7 L7 7 M-7 7 L7 -7',
  家: 'M-9 0 L0 -8 L9 0 M-6 -2 V7 H-2 V2 H2 V7 H6 V-2',
  倉: 'M-8 -6 H8 V7 H-8 Z M-8 -2 H8 M-5 -2 V7 M5 -2 V7',
  炉: 'M-6 7 Q-10 1 -4 -4 L-3 0 Q1 -3 0 -9 Q11 1 5 7 Z M-8 9 H8',
  危険: 'M0 -9 L9 7 H-9 Z M0 -3 V1 M0 4 v0.2',
  寝具: 'M-8 -6 V7 M-8 4 H8 V7 M8 4 V-2 H-2 V4 M-8 -2 H-2',
  帰還: 'M-5 9 V-8 L6 -4 L-5 0',
  破損: 'M-6 9 V-9 L6 -5 L-6 -1 M1 3 L7 9 M1 9 L7 3',
  設備: 'M0 -6 L6 0 L0 6 L-6 0 Z',
}
type Seal = keyof typeof seals
type Pin = Pos & { name: string; icon: Seal }
const rust = '#9f311c'
const teal = '#18484c'
const paper = '#f4dfb0'
const sepia = '#5c402c'

const glyphs = new Map<Seal, Path2D>()
function stampIcon(
  ctx: CanvasRenderingContext2D,
  symbol: Seal,
  x: number,
  y: number,
  color: string,
  size: number,
) {
  let path = glyphs.get(symbol)
  if (!path) {
    path = new Path2D(seals[symbol])
    glyphs.set(symbol, path)
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.fillStyle = paper
  ctx.strokeStyle = paper
  ctx.lineWidth = 5
  ctx.fill(path)
  ctx.stroke(path)
  ctx.strokeStyle = color
  ctx.lineWidth = 2.15
  ctx.stroke(path)
  if (symbol === '設備' || symbol === '帰還') {
    ctx.fillStyle = color
    ctx.fill(path)
  }
  ctx.restore()
}

function icon(symbol: Seal) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '-11 -11 22 22')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', seals[symbol])
  svg.append(path)
  return svg
}

export function map(g: Game, close: () => void) {
  const p = g.player,
    d = panel('旅の地図', close, 'map')
  const sheet = element('canvas')
  sheet.width = 1560
  sheet.height = 880
  const ctx = sheet.getContext('2d')!
  ctx.scale(2, 2)
  const center = { x: p.x, y: p.y, floor: p.floor }
  const nearScale = (v: Pos) => (inside(g, v) ? 14 : 8)
  let k = nearScale(p)
  const x = (v: Pos) => 390 + (v.x - center.x) * k,
    y = (v: Pos) => 220 + (v.y - center.y) * k
  function ink(v: Pos, col: string, r: number) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(x(v), y(v), r, 0, Math.PI * 2)
    ctx.fill()
  }
  const layer = element('canvas')
  layer.width = sheet.width
  layer.height = sheet.height
  const pen = layer.getContext('2d')!
  pen.scale(2, 2)
  let last = ''
  let playerPosition = ''
  let fixtures = g.props.filter(landmark)
  // 切通しは不動の地形。探索済みの紙面に限り、岩肌と柵を実寸で記す。
  const ridges = g.props.filter(
    (b) =>
      b.kind === 'stone' &&
      (b.name.endsWith('岩稜') || (b.h > 4 && (b.name === '尾根の柵' || b.name === '崩れた石垣'))),
  )
  let revision = propRevision(g)
  const bed = g.props.find((b) => b.id === p.bed && b.kind === 'bed')
  const title = d.querySelector('h2')!
  const side = element('div', '', 'map-index')
  const footer = element('div', '', 'map-tools')
  const legend = element('div', '', 'map-key')
  const live = element('div', '', 'map-live')
  const note = element('div', '', 'map-note')
  const where = element('span', '', 'map-home')
  let cursor = 0
  let stamp: NonNullable<Mark['kind']> = '目印'
  let feedback = ''
  const floors = [0, -1].map((level) =>
    button(level ? '地下' : '地上', () => {
      center.floor = level
      draw()
    }),
  )
  const centerOn = (v: Pos) => {
    center.x = v.x
    center.y = v.y
    center.floor = v.floor
    k = nearScale(v)
    draw()
  }
  const next = button('次の印', () => {
    const entry = g.marks[cursor % g.marks.length]
    if (entry) {
      feedback =
        (entry.kind ?? '目印') +
        '　' +
        String((cursor % g.marks.length) + 1) +
        ' / ' +
        String(g.marks.length)
      cursor++
      centerOn(entry)
    }
  })
  const home = button(
    '帰還先',
    () => {
      feedback = ''
      if (bed) centerOn(bed)
    },
    'map-return',
  )
  home.prepend(icon('帰還'))
  home.append(where)
  home.disabled = !bed
  // 紙目はスクロールや拡縮ごとに描き直さない。
  const grain = element('canvas')
  grain.width = layer.width
  grain.height = layer.height
  const fiber = grain.getContext('2d')!
  fiber.scale(2, 2)
  fiber.fillStyle = '#58391216'
  for (let i = 0; i < 9000; i++)
    fiber.fillRect(noise(i, 21) * 780, noise(i, 12) * 440, (i % 4) + 1, 1)

  function trace() {
    const color = pen.createRadialGradient(390, 220, 75, 390, 220, 500)
    color.addColorStop(0, '#d5bd90')
    color.addColorStop(1, '#b19569')
    pen.fillStyle = color
    pen.fillRect(0, 0, 780, 440)
    pen.save()
    pen.beginPath()
    for (const v of g.visited) {
      if (
        v.floor !== center.floor ||
        Math.abs(x(v) - 390) > 390 + 24 * k ||
        Math.abs(y(v) - 220) > 220 + 24 * k
      )
        continue
      pen.moveTo(x(v) + 24 * k, y(v))
      pen.arc(x(v), y(v), 24 * k, 0, 2 * Math.PI)
    }
    pen.clip()
    pen.fillStyle = paper
    pen.fillRect(0, 0, 780, 440)
    if (!center.floor) {
      for (const road of g.roads) {
        pen.beginPath()
        for (const v of road.points) pen.lineTo(x(v), y(v))
        pen.lineWidth = Math.max(1, k * (road.cart ? 2.1 : 1))
        pen.strokeStyle = road.cart ? '#a47848' : '#c39860'
        pen.stroke()
        if (road.cart) {
          pen.lineWidth = Math.max(0.4, k * 1.4)
          pen.strokeStyle = '#e0bb80'
          pen.stroke()
        }
      }
      for (const b of ridges) {
        const w = Math.max(1, b.w * k),
          h = b.h * k
        const u = x(b) - w / 2,
          v = y(b) - h / 2
        if (u + w < 0 || u > 780 || v + h < 0 || v > 440) continue
        pen.fillStyle = b.w < 1 ? sepia : '#877258'
        pen.fillRect(u, v, w, h + 0.2)
        if (k < 2 || b.w < 1) continue
        pen.strokeStyle = '#e5cb9c'
        pen.lineWidth = 1
        pen.beginPath()
        for (let j = 4; j < h - 2; j += 5) {
          pen.moveTo(u + w * 0.82, v + j - 2)
          pen.lineTo(u + w * 0.29, v + j + 1)
          pen.lineTo(u + w * 0.05, v + j + 1)
        }
        pen.stroke()
      }
      // 川筋・浅瀬・運河を通行判定と同じ位置に写す。
      for (const [west, east, north, south] of [
        [434, 444, 385, 552],
        [549, 573, 1280, 1792],
        [1550, 2570, 1609, 1622],
        [2373, 2387, 850, 1100],
      ] as const)
        for (
          let j = Math.max(north, Math.floor(center.y - 220 / k));
          j < Math.min(south, center.y + 220 / k);
          j++
        ) {
          let start = Math.max(west, Math.floor(center.x - 390 / k))
          const end = Math.min(east, Math.ceil(center.x + 390 / k))
          while (start < end) {
            const kind = water(start + 0.5, j + 0.5, g.template, g.generatorVersion)
            let i = start + 1
            while (i < end && water(i + 0.5, j + 0.5, g.template, g.generatorVersion) === kind) i++
            if (kind) {
              pen.fillStyle = kind === 'bridge' ? sepia : kind === 'ford' ? '#93b5ab' : '#5c9390'
              pen.fillRect(
                390 + (start - center.x) * k,
                220 + (j - center.y) * k,
                (i - start) * k,
                k + 0.3,
              )
            }
            start = i
          }
        }
      for (const h of g.houses) {
        if (h.floor || Math.abs(x(h) - 390) > 390 + h.w * k || Math.abs(y(h) - 220) > 220 + h.h * k)
          continue
        const w = h.w * k,
          l = h.h * k,
          u = x(h) - w / 2,
          v = y(h) - l / 2
        pen.fillStyle = '#a16b45'
        pen.fillRect(u, v, w, l)
        pen.fillStyle = '#bd875c'
        pen.fillRect(u, v, w, l * 0.5)
        pen.strokeStyle = sepia
        pen.lineWidth = 1
        pen.strokeRect(u, v, w, l)
        if (k >= 6) {
          pen.lineWidth = 0.7
          pen.strokeStyle = '#64391c59'
          for (let i = 4; i < w - 2; i += 5) {
            pen.beginPath()
            pen.moveTo(u + i, v + 1)
            pen.lineTo(u + i - 1, v + l - 1)
            pen.stroke()
          }
          pen.strokeStyle = sepia
        }
        pen.beginPath()
        pen.moveTo(u, v + l * 0.5)
        pen.lineTo(u + w, v + l * 0.5)
        pen.stroke()
      }
    } else {
      for (const wall of g.props) {
        if (
          wall.floor !== center.floor ||
          !wall.hp ||
          !['stone', 'wall', 'door'].includes(wall.kind)
        )
          continue
        pen.fillStyle = wall.kind === 'door' ? '#a26139' : sepia
        pen.fillRect(
          x(wall) - (wall.w * k) / 2,
          y(wall) - (wall.h * k) / 2,
          Math.max(1, wall.w * k),
          Math.max(1, wall.h * k),
        )
      }
    }
    pen.restore()
    pen.drawImage(grain, 0, 0, 780, 440)
    pen.strokeStyle = '#72503599'
    pen.lineWidth = 1
    pen.strokeRect(6, 6, 768, 428)
    pen.strokeRect(9, 9, 762, 422)
    const known = new Set(g.discoveries)
    const visible = (v: Pos) =>
      v.floor === center.floor && x(v) > 16 && x(v) < 764 && y(v) > 16 && y(v) < 424
    const pins: Pin[] = []
    if (revision !== propRevision(g)) {
      revision = propRevision(g)
      fixtures = g.props.filter(landmark)
    }
    if (bed && visible(bed)) {
      // 家の印を寝具に重ねても、旗と壊れた印が見えるように引き出す。
      const flag = { ...bed, y: bed.y + (y(bed) > 45 ? -25 : 25) / k }
      pen.beginPath()
      pen.moveTo(x(bed), y(bed))
      pen.lineTo(x(flag), y(flag))
      pen.strokeStyle = bed.hp ? teal : rust
      pen.lineWidth = 1.5
      pen.stroke()
      pins.push({
        ...flag,
        name: bed.hp ? '帰還先' : '帰還先・破損',
        icon: bed.hp ? '帰還' : '破損',
      })
    }
    for (const b of crossings)
      if (visible(b) && known.has(b.name)) pins.push({ ...b, icon: '設備' })
    for (const h of g.houses) if (visible(h) && known.has(h.id)) pins.push({ ...h, icon: '設備' })
    for (const b of fixtures) {
      if (b === bed || !known.has(b.id) || !visible(b)) continue
      const symbol =
        b.kind === 'hearth'
          ? '炉'
          : b.kind === 'bed'
            ? '寝具'
            : b.kind === 'crate' || b.kind === 'shelf'
              ? '倉'
              : '設備'
      if (k < 5 && symbol !== '設備') continue
      pins.push({ ...b, icon: symbol })
    }
    pen.font = 'bold 15px serif'
    pen.lineJoin = 'round'
    const labels = [
      ...(p.floor === center.floor ? [{ u: x(p) - 8, v: y(p) - 8, w: 16, h: 16 }] : []),
      ...g.marks.filter(visible).map((m) => ({ u: x(m) - 12, v: y(m) - 12, w: 24, h: 24 })),
      { u: 699, v: 5, w: 76, h: 99 },
      { u: 8, v: 371, w: 175, h: 60 },
    ]
    for (const v of pins) {
      const a = x(v),
        b = y(v)
      if (k < 3 && v.icon !== '帰還' && v.icon !== '破損') continue
      const w = pen.measureText(v.name).width + 8
      for (const [u, t] of [
        [a + 12, b - 22],
        [a - w - 12, b - 22],
        [a + 12, b + 2],
        [a - w - 12, b + 2],
        [a - w / 2, b - 45],
        [a - w / 2, b + 27],
      ] as const) {
        if (u < 12 || u + w > 768 || t < 14 || t > 405) continue
        if (labels.some((l) => u < l.u + l.w && u + w > l.u && t < l.v + l.h && t + 20 > l.v))
          continue
        if (pins.some((z) => x(z) > u - 10 && x(z) < u + w + 10 && y(z) > t - 10 && y(z) < t + 30))
          continue
        labels.push({ u, v: t, w, h: 20 })
        pen.strokeStyle = sepia
        pen.lineWidth = 1
        pen.beginPath()
        pen.moveTo(a, b)
        pen.lineTo(Math.max(u, Math.min(u + w, a)), t + 10)
        pen.stroke()
        pen.strokeStyle = paper
        pen.lineWidth = 4
        pen.strokeText(v.name, u + 4, t + 16)
        pen.fillStyle = v.icon === '破損' ? rust : teal
        pen.fillText(v.name, u + 4, t + 16)
        break
      }
    }
    for (const v of pins.toReversed())
      stampIcon(pen, v.icon, x(v), y(v), v.icon === '破損' ? rust : teal, k < 3 ? 0.55 : 0.88)
    pen.fillStyle = sepia
    pen.font = 'bold 17px serif'
    pen.fillText('北', 729, 36)
    for (let i = 0; i < 4; i++) {
      pen.save()
      pen.translate(738, 66)
      pen.rotate((i * Math.PI) / 2)
      pen.beginPath()
      pen.moveTo(0, -24)
      pen.lineTo(-5, 0)
      pen.lineTo(5, 0)
      pen.closePath()
      pen.fillStyle = i === 0 ? '#9e311b' : sepia
      pen.fill()
      pen.restore()
    }
    const m = k >= 8 ? 10 : k >= 4 ? 20 : k >= 1 ? 50 : 200
    pen.fillRect(26, 407, k * m, 2)
    for (const n of [0, 0.5, 1]) pen.fillRect(26 + k * m * n, 402, 2, 10)
    pen.fillText(m + ' m', 26, 397)
  }
  function draw() {
    const key = [
      center.x,
      center.y,
      center.floor,
      k,
      g.visited.length,
      g.discoveries?.length,
      g.marks.length,
      bed?.hp,
      bed?.x,
      bed?.y,
      bed?.floor,
      propRevision(g),
    ].join('/')
    if (last !== key) {
      trace()
      last = key
      playerPosition = ''
      const seenFloor = g.visited.some(
        (v) => v.floor === center.floor && region(v) === region(center),
      )
      const place = seenFloor ? area(center) : center.floor ? '未踏の地下' : '未踏の地'
      title.textContent = '旅の地図　' + place
      floors.forEach((b, i) => (b.ariaPressed = String(-i === center.floor)))
      const bedName = bed && (g.houses.find((h) => h.id === bed.house)?.name ?? area(bed))
      where.textContent = bed
        ? (bed.hp ? '' : '破損・') + bedName + '　' + (bed.floor ? '地下' : '地上')
        : '未指定'
      home.classList.toggle('broken', !!bed && !bed.hp)
      next.disabled = !g.marks.length
    }
    const now = clock(g.time) + (p.rest ? '　休息中' : '')
    if (live.textContent !== now) live.textContent = now
    const message =
      feedback ||
      (stamp === '家' ? '炉・寝具・収納がそろった家の寝具の近くに記入' : '右クリックで印を付け外し')
    if (note.textContent !== message) note.textContent = message
    // 休息中は時計だけが進むことが多い。紙面と人物の位置が同じなら転写も省く。
    const position = [p.x, p.y, p.floor].join('/')
    if (playerPosition === position) return
    playerPosition = position
    ctx.drawImage(layer, 0, 0, 780, 440)
    for (const v of g.marks)
      if (v.floor === center.floor) {
        // 自分の印には輪を付け、同じ炉と倉の記号も見たものと区別する。
        if (x(v) < -12 || x(v) > 792 || y(v) < -12 || y(v) > 452) continue
        ink(v, paper, 13.2)
        ink(v, rust, 12)
        ink(v, paper, 10.5)
        stampIcon(ctx, v.kind ?? '目印', x(v), y(v), rust, 0.88)
      }
    if (p.floor === center.floor) {
      if (
        g.marks.some((v) => v.floor === center.floor && Math.hypot(x(v) - x(p), y(v) - y(p)) < 15)
      ) {
        ctx.beginPath()
        ctx.arc(x(p), y(p), 15, 0, Math.PI * 2)
        ctx.strokeStyle = sepia
        ctx.lineWidth = 2
        ctx.stroke()
      } else {
        ink(p, sepia, 7)
        ink(p, paper, 6)
        ink(p, rust, 4)
      }
    }
  }
  function clamp() {
    center.x = Math.min(3071.99, Math.max(0, center.x))
    center.y = Math.min(2047.99, Math.max(0, center.y))
  }
  sheet.addEventListener('wheel', (e) => {
    e.preventDefault()
    const old = k
    k = Math.min(16, Math.max(0.25, k * (e.deltaY > 0 ? 0.5 : 2)))
    const b = sheet.getBoundingClientRect()
    center.x += ((e.clientX - b.left) / b.width - 0.5) * 780 * (1 / old - 1 / k)
    center.y += ((e.clientY - b.top) / b.height - 0.5) * 440 * (1 / old - 1 / k)
    clamp()
    draw()
  })
  sheet.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    const b = sheet.getBoundingClientRect()
    const v = {
      x: center.x + (((e.clientX - b.left) / b.width) * 780 - 390) / k,
      y: center.y + (((e.clientY - b.top) / b.height) * 440 - 220) / k,
      floor: center.floor,
    }
    feedback = toggleMark(g, { ...v, kind: stamp }, 12 / k)
    draw()
  })
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button === 0) sheet.setPointerCapture(e.pointerId)
  })
  sheet.addEventListener('pointermove', (e) => {
    if (e.buttons === 1 && sheet.hasPointerCapture(e.pointerId)) {
      center.x -= ((e.movementX / sheet.clientWidth) * 780) / k
      center.y -= ((e.movementY / sheet.clientHeight) * 440) / k
      clamp()
      draw()
    }
  })
  const stamps = element('div', '', 'map-stamps')
  for (const mark of mapSymbols) {
    const b = button(mark, () => {
      stamp = mark
      feedback = ''
      for (const choice of stamps.children) choice.ariaPressed = String(choice === b)
      draw()
    })
    b.ariaPressed = String(mark === stamp)
    b.prepend(icon(mark))
    stamps.append(b)
  }
  const nav = row(...floors)
  nav.classList.add('map-floor')
  title.after(nav)
  sheet.ariaLabel = '旅の地図'
  for (const kind of ['設備', '寝具', '炉', '倉'] as const) {
    const entry = element('span', kind)
    entry.prepend(icon(kind))
    legend.append(entry)
  }
  note.role = 'status'
  side.append(
    home,
    element('h3', '自分の印'),
    stamps,
    note,
    element('h3', '見たもの'),
    legend,
    next,
  )
  footer.append(
    live,
    element('small', 'ドラッグで移動　ホイールで拡縮'),
    button('近く', () => {
      k = 16
      draw()
    }),
    button('遠く', () => {
      k = 0.5
      draw()
    }),
    button('現在地', () => centerOn(p)),
  )
  const atlas = element('div', '', 'map-body')
  atlas.append(sheet, side)
  d.append(atlas, footer)
  draw()
  return draw
}
