import design from '../../data/design.json' with { type: 'json' }
import { monument } from '../world/monuments'
import { mapVersion } from '../world/district'
import { overview, reachMetres, settlements, widestScale } from '../world/footpath'
import { crossings, water } from '../world/terrain'
import { sceneryRevision, inside } from '../world/space'
import { landmark, toggleMark } from '../world/travel'
import { keyName } from './settings'
import { mapHeading } from '../view/direction'
import { noise } from '../view/palette'
import { mapSymbols, region, type Game, type Pos, type Mark } from '../game/model'
import { button, element, panel, row, area } from './dom'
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
  方角: 'M10 0 L-8 -6 L-4 0 L-8 6 Z',
  設備: 'M0 -6 L6 0 L0 6 L-6 0 Z',
}
type Seal = keyof typeof seals
type Pin = Pos & { name: string; icon: Seal }
const rust = '#7d2416'
const teal = '#26322f'
const paper = '#b3a077'
const sepia = '#3b2a1e'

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
  if (symbol === '設備' || symbol === '帰還' || symbol === '方角') {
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

// 紙の繊維と縁の濃淡は紙面に固定。初回に一枚だけ刷り、開き直しても使う。
let grain: HTMLCanvasElement | undefined
function paperGrain() {
  if (grain) return grain
  grain = element('canvas')
  grain.width = 1560
  grain.height = 880
  const fiber = grain.getContext('2d', { willReadFrequently: true })!
  fiber.scale(2, 2)
  const stain = fiber.createRadialGradient(390, 220, 75, 390, 220, 500)
  stain.addColorStop(0, '#58391200')
  stain.addColorStop(1, '#58391239')
  fiber.fillStyle = stain
  fiber.fillRect(0, 0, 780, 440)
  fiber.fillStyle = '#58391216'
  for (let i = 0; i < 9000; i++)
    fiber.fillRect(noise(i, 21) * 780, noise(i, 12) * 440, (i % 4) + 1, 1)
  return grain
}

const corners = (b: { x: number; y: number; w: number; h: number }) => [
  { x: b.x - b.w / 2, y: b.y - b.h / 2 },
  { x: b.x + b.w / 2, y: b.y - b.h / 2 },
  { x: b.x + b.w / 2, y: b.y + b.h / 2 },
  { x: b.x - b.w / 2, y: b.y + b.h / 2 },
]

export function map(g: Game, close: () => void, angle: () => number) {
  const p = g.player,
    d = panel('旅の地図', close, 'map')
  const sheet = element('canvas')
  sheet.width = 1560
  sheet.height = 880
  const ctx = sheet.getContext('2d', { alpha: false, willReadFrequently: true })!
  ctx.scale(2, 2)
  const center = { x: p.x, y: p.y, floor: p.floor }
  let fixtures = g.props.filter(landmark)
  const nearScale = (v: Pos, ownMark = false) => {
    const room = inside(g, v)
    if (!room) return 8
    if (!ownMark) return 14
    // 未踏の印で縮尺から家を当てられないよう、入って設備を見た棟だけを拡大する。
    const known = new Set(g.discoveries)
    return fixtures.some((b) => known.has(b.id) && (b.house ?? inside(g, b)?.id) === room.id)
      ? 14
      : 8
  }
  let k = nearScale(p)
  const x = (v: Pos) => 390 + (v.x - center.x) * k,
    y = (v: Pos) => 220 + (v.y - center.y) * k
  function ink(v: Pos, col: string, r: number) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(x(v), y(v), r, 0, Math.PI * 2)
    ctx.fill()
  }
  // 紙を引いている間、先に塗った端の余白まで使う。外に出たときだけ描き足す。
  const padX = 80,
    padY = 48
  const width = 780 + 2 * padX,
    height = 440 + 2 * padY
  const layer = element('canvas')
  layer.width = width * 2
  layer.height = height * 2
  const pen = layer.getContext('2d', { alpha: false, willReadFrequently: true })!
  pen.scale(2, 2)
  let origin = center
  const mapX = (v: { x: number; y: number }) => 390 + padX + (v.x - origin.x) * k
  const mapY = (b: { x: number; y: number }) => 220 + padY + (b.y - origin.y) * k
  let last = ''
  let towns: ReturnType<typeof settlements> | undefined
  let visited = 0,
    tipX: number | undefined,
    tipY: number | undefined
  // 切通しは不動の地形。探索済みの紙面に限り、岩肌と柵を実寸で記す。
  const ridges = g.props.filter(
    (b) =>
      b.kind === 'stone' &&
      (b.name.endsWith('岩稜') || (b.h > 4 && (b.name === '尾根の柵' || b.name === '崩れた石垣'))),
  )
  const walls = g.props.filter((b) => !b.floor && monument(b))
  let revision = sceneryRevision(g)
  const bed = g.props.find((b) => b.id === p.bed && b.kind === 'bed')
  const title = d.querySelector('h2')!
  const guide = element('div', '', 'map-heading')
  const needle = icon('方角')
  const direction = element('strong')
  guide.append(element('kbd', keyName('KeyW')), element('span', 'で画面の奥へ'), needle, direction)
  function orient(azimuth: number) {
    const { turn, name } = mapHeading(azimuth)
    needle.style.transform = 'rotate(' + turn + 'rad)'
    direction.textContent = name
    return { azimuth, turn }
  }
  let compass = orient(angle())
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
  const centerOn = (v: Pos, ownMark = false) => {
    center.x = v.x
    center.y = v.y
    center.floor = v.floor
    last = ''
    k = nearScale(v, ownMark)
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
      centerOn(entry, true)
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
  // 手で引いた線の揺れ。谷の座標で決め、紙を動かしても形を変えない。
  function sway(v: { x: number; y: number }) {
    const u = v.x * Math.max(k, 1.5) * 0.11,
      w = v.y * Math.max(k, 1.5) * 0.11
    return [
      mapX(v) + 1.3 * Math.sin(w * 1.7 + 2 * Math.sin(u)) + 0.6 * Math.sin(w * 5.1 + u),
      mapY(v) + 1.3 * Math.sin(u * 1.9 + 2 * Math.sin(w)) + 0.6 * Math.sin(u * 4.7 - w),
    ] as const
  }
  function trail(points: readonly { x: number; y: number }[], loop = false) {
    const step = 9 / k
    const all = loop ? [...points, points[0]!] : points
    pen.moveTo(...sway(all[0]!))
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]!,
        b = all[i]!
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
      for (let j = 1; j <= n; j++)
        pen.lineTo(...sway({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n }))
    }
  }
  function trace() {
    pen.save()
    pen.lineJoin = 'round'
    pen.fillStyle = paper
    pen.fillRect(0, 0, width, height)
    if (!center.floor) {
      for (const road of g.roads) {
        pen.beginPath()
        trail(road.points)
        pen.lineWidth = Math.max(1, k * (road.cart ? 2.1 : 1))
        pen.strokeStyle = road.cart ? '#75573a' : '#8a6d48'
        pen.stroke()
        if (road.cart) {
          pen.lineWidth = Math.max(0.4, k * 1.4)
          pen.strokeStyle = '#a18b62'
          pen.stroke()
          // 筆の掠れ。轍の所だけに濃い墨が残る。
          pen.lineWidth = 0.8
          pen.strokeStyle = '#4f382470'
          pen.setLineDash([17, 6, 5, 9])
          pen.stroke()
          pen.setLineDash([])
        }
      }
      for (const b of ridges) {
        const w = Math.max(1, b.w * k),
          h = b.h * k
        const u = mapX(b) - w / 2,
          v = mapY(b) - h / 2
        if (u + w < 0 || u > width || v + h < 0 || v > height) continue
        pen.fillStyle = b.w < 1 ? sepia : '#5e4d3b'
        pen.fillRect(u, v, w, h + 0.2)
        if (k < 2 || b.w < 1) continue
        pen.strokeStyle = '#a8946b'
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
          let j = Math.max(north, Math.floor(origin.y - height / 2 / k));
          j < Math.min(south, origin.y + height / 2 / k);
          j++
        ) {
          let start = Math.max(west, Math.floor(origin.x - width / 2 / k))
          const end = Math.min(east, Math.ceil(origin.x + width / 2 / k))
          while (start < end) {
            const kind = water(start + 0.5, j + 0.5, g.template)
            let i = start + 1
            while (i < end && water(i + 0.5, j + 0.5, g.template) === kind) i++
            if (kind) {
              pen.fillStyle = kind === 'bridge' ? sepia : kind === 'ford' ? '#66716a' : '#3f504e'
              const ragged = (noise(j, west) - 0.5) * 0.7
              pen.fillRect(
                width / 2 + (start + ragged - origin.x) * k,
                height / 2 + (j - origin.y) * k,
                (i - start) * k,
                k + 0.3,
              )
            }
            start = i
          }
        }
      // 廃墟は輪郭だけ、市壁と大聖堂は石の厚みのまま写す。
      for (const h of g.plots ?? []) {
        if (!['burnt', 'collapsed', 'sunk', 'nave', 'keep'].includes(h.use)) continue
        const u = mapX(h) - (h.w * k) / 2,
          v = mapY(h) - (h.h * k) / 2
        if (u + h.w * k < 0 || u > width || v + h.h * k < 0 || v > height) continue
        pen.strokeStyle = '#64391c80'
        pen.lineWidth = 0.8
        pen.setLineDash([3, 2])
        pen.beginPath()
        trail(corners(h), true)
        pen.stroke()
        pen.setLineDash([])
      }
      pen.fillStyle = sepia
      for (const b of walls) {
        if (Math.abs(mapX(b) - width / 2) > width || Math.abs(mapY(b) - height / 2) > height)
          continue
        pen.beginPath()
        trail(corners({ ...b, w: Math.max(1 / k, b.w), h: Math.max(1 / k, b.h) }), true)
        pen.fill()
      }
      for (const h of g.houses) {
        if (
          h.floor ||
          Math.abs(mapX(h) - width / 2) > width / 2 + h.w * k ||
          Math.abs(mapY(h) - height / 2) > height / 2 + h.h * k
        )
          continue
        const w = h.w * k
        // 家は墨で囲み、日陰の側だけ斜めの線で潰す。囲みの線は二度引かれて少しずれる。
        const ring = corners(h)
        pen.beginPath()
        trail(ring, true)
        pen.fillStyle = '#7d5a3ca8'
        pen.fill()
        pen.strokeStyle = sepia
        pen.lineWidth = k < 2 ? 0.9 : 1.5
        pen.stroke()
        if (k < 3) continue
        pen.beginPath()
        for (let i = 0; i < w; i += 4.5) {
          const t = i / k
          if (noise(h.x + i, h.y) < 0.12) continue
          trail([
            { x: h.x - h.w / 2 + t, y: h.y },
            { x: h.x - h.w / 2 + Math.max(0, t - 0.5), y: h.y + h.h / 2 - 0.1 },
          ])
        }
        pen.lineWidth = 0.9
        pen.strokeStyle = '#3b2a1e90'
        pen.stroke()
        pen.beginPath()
        trail([
          { x: h.x - h.w / 2 - 0.3, y: h.y - 0.05 },
          { x: h.x + h.w / 2 + 0.3, y: h.y + 0.05 },
        ])
        trail([
          { x: h.x - h.w / 2 - 0.35, y: h.y - h.h / 2 + 0.12 },
          { x: h.x + h.w / 2 + 0.3, y: h.y - h.h / 2 - 0.12 },
        ])
        pen.lineWidth = 0.8
        pen.strokeStyle = '#3b2a1ec0'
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
        pen.fillStyle = wall.kind === 'door' ? '#6e4028' : sepia
        pen.beginPath()
        trail(corners({ ...wall, w: Math.max(1 / k, wall.w), h: Math.max(1 / k, wall.h) }), true)
        pen.fill()
      }
    }
    // 紙に滲んだ墨。
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.globalCompositeOperation = 'multiply'
    pen.globalAlpha = 0.4
    pen.filter = 'blur(3px)'
    pen.drawImage(layer, 0, 0)
    pen.restore()
  }
  // 紙面と未踏部分を分け、歩くたびに古い足跡や谷の川筋を描き直さない。
  const fog = element('canvas')
  fog.width = layer.width
  fog.height = layer.height
  const brush = fog.getContext('2d', { willReadFrequently: true })!
  brush.scale(2, 2)
  function unveil(reset: boolean) {
    const tip = g.visited.at(-1)?.end
    const changed = visited !== g.visited.length || tipX !== tip?.x || tipY !== tip?.y
    if (!reset && !changed) return
    if (changed) towns = undefined
    brush.save()
    if (reset) {
      brush.fillStyle = '#96845f'
      brush.fillRect(0, 0, width, height)
    }
    brush.globalCompositeOperation = 'destination-out'
    brush.beginPath()
    const r = reachMetres * k
    brush.lineWidth = 2 * r
    brush.lineCap = 'round'
    // 見た所の縁は、指で擦ったようにぼかす。
    brush.shadowColor = '#000'
    brush.shadowBlur = Math.min(26, r * 0.7)
    // 長さ0の線はChromiumで消える。出発点と踊り場は独立した円で抜く。
    let dots: Path2D | undefined
    function dot(v: Pos) {
      dots ??= new Path2D()
      const cx = mapX(v),
        cy = mapY(v)
      dots.moveTo(cx + r, cy)
      dots.arc(cx, cy, r, 0, Math.PI * 2)
    }
    if (reset && p.floor === center.floor) dot(p)
    // 末尾の直進区間だけが伸びる。
    for (let i = reset ? 0 : Math.max(0, visited - 1); i < g.visited.length; i++) {
      const v = g.visited[i]!
      if (v.floor !== center.floor) continue
      const end = v.end ?? v
      const margin = v.end ? 2 * r : r
      if (
        Math.abs(mapX(v) - width / 2) > width / 2 + margin ||
        Math.abs(mapY(v) - height / 2) > height / 2 + margin
      )
        continue
      if (v.x === end.x && v.y === end.y) dot(v)
      else {
        brush.moveTo(mapX(v), mapY(v))
        brush.lineTo(mapX(end), mapY(end))
      }
    }
    brush.stroke()
    if (dots) brush.fill(dots)
    brush.restore()
    visited = g.visited.length
    tipX = tip?.x
    tipY = tip?.y
  }
  function annotate() {
    ctx.strokeStyle = '#72503599'
    ctx.lineWidth = 1
    ctx.strokeRect(6, 6, 768, 428)
    ctx.strokeRect(9, 9, 762, 422)
    const visible = (v: Pos) =>
      v.floor === center.floor && x(v) > 16 && x(v) < 764 && y(v) > 16 && y(v) < 424
    const pins: Pin[] = []
    if (revision !== sceneryRevision(g)) {
      revision = sceneryRevision(g)
      fixtures = g.props.filter(landmark)
    }
    if (bed && visible(bed)) {
      // 家の印を寝具に重ねても、旗と壊れた印が見えるように引き出す。
      const flag = { ...bed, y: bed.y + (y(bed) > 45 ? -25 : 25) / k }
      ctx.beginPath()
      ctx.moveTo(x(bed), y(bed))
      ctx.lineTo(x(flag), y(flag))
      ctx.strokeStyle = bed.hp ? teal : rust
      ctx.lineWidth = 1.5
      ctx.stroke()
      pins.push({
        ...flag,
        name: bed.hp ? '帰還先' : '帰還先・破損',
        icon: bed.hp ? '帰還' : '破損',
      })
    }
    const wide = k <= 1 && center.floor === 0
    if (wide) {
      towns ??= settlements(g.visited)
      for (const town of towns) if (visible(town)) pins.push({ ...town, icon: '設備' })
    } else {
      const known = new Set(g.discoveries)
      for (const b of crossings)
        if (visible(b) && known.has(b.name)) pins.push({ ...b, icon: '設備' })
      for (const h of g.houses) if (visible(h) && known.has(h.id)) pins.push({ ...h, icon: '設備' })
      for (const b of fixtures) {
        if (b === bed || (b.kind === 'bed' && !b.hp) || !known.has(b.id) || !visible(b)) continue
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
    }
    ctx.font = "16px 'Road Text'"
    ctx.lineJoin = 'round'
    const labels = [
      ...(p.floor === center.floor ? [{ u: x(p) - 8, v: y(p) - 8, w: 16, h: 16 }] : []),
      ...g.marks.filter(visible).map((m) => ({ u: x(m) - 12, v: y(m) - 12, w: 24, h: 24 })),
      { u: 699, v: 5, w: 76, h: 108 },
    ]
    for (const v of pins) {
      const a = x(v),
        b = y(v)
      if (!wide && k < 3 && v.icon !== '帰還' && v.icon !== '破損') continue
      const w = ctx.measureText(v.name).width + 8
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
        ctx.strokeStyle = sepia
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(a, b)
        ctx.lineTo(Math.max(u, Math.min(u + w, a)), t + 10)
        ctx.stroke()
        ctx.strokeStyle = paper
        ctx.lineWidth = 4
        ctx.strokeText(v.name, u + 4, t + 16)
        ctx.fillStyle = v.icon === '破損' ? rust : teal
        ctx.fillText(v.name, u + 4, t + 16)
        break
      }
    }
    for (const v of pins.toReversed()) {
      if (wide && v.icon === '設備') {
        // 地域名は設備の菱形と区別し、現在地に重なる点は省く。
        if (p.floor === center.floor && (x(v) - x(p)) ** 2 + (y(v) - y(p)) ** 2 < 12 ** 2) continue
        ink(v, teal, 4.5)
        ink(v, paper, 3.25)
        ink(v, teal, 1.75)
      } else
        stampIcon(ctx, v.icon, x(v), y(v), v.icon === '破損' ? rust : teal, k < 3 ? 0.55 : 0.88)
    }
    ctx.fillStyle = sepia
    ctx.font = "16px 'Road Text'"
    ctx.save()
    ctx.translate(733, 76)
    ctx.strokeStyle = paper
    ctx.lineWidth = 3
    ctx.strokeText('北', -8.5, -40)
    ctx.fillText('北', -8.5, -40)
    ctx.beginPath()
    ctx.arc(0, 0, 16, 0, Math.PI * 2)
    ctx.fillStyle = '#b3a077bc'
    ctx.fill()
    ctx.strokeStyle = '#72503599'
    ctx.lineWidth = 1
    ctx.stroke()
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.rotate((i * Math.PI) / 2)
      ctx.beginPath()
      ctx.moveTo(0, -24)
      ctx.lineTo(-5, 0)
      ctx.lineTo(5, 0)
      ctx.closePath()
      ctx.fillStyle = i === 0 ? '#7d2416' : sepia
      ctx.fill()
      ctx.restore()
    }
    ctx.rotate(compass.turn)
    stampIcon(ctx, '方角', 26, 0, teal, 0.97)
    ctx.restore()
  }
  let inked = ''
  function draw() {
    const view = angle()
    if (compass.azimuth !== view) compass = orient(view)
    const mapKey = [
      center.floor,
      k,
      center.floor ? sceneryRevision(g) : 0,
      center.floor ? mapVersion(g) : 0,
    ].join('/')
    const viewChanged =
      last !== mapKey ||
      Math.abs(center.x - origin.x) * k > padX ||
      Math.abs(center.y - origin.y) * k > padY
    if (viewChanged) {
      origin = { ...center }
      trace()
      last = mapKey
    }
    const key = [
      mapKey,
      view,
      center.x,
      center.y,
      g.visited.length,
      g.visited.at(-1)?.end?.x,
      g.visited.at(-1)?.end?.y,
      p.x,
      p.y,
      p.floor,
      g.discoveries?.length,
      g.marks.length,
      mapVersion(g),
      bed?.hp,
      bed?.x,
      bed?.y,
      bed?.floor,
      sceneryRevision(g),
    ].join('/')
    const dirty = viewChanged || inked !== key
    if (dirty) {
      unveil(viewChanged)
      inked = key
      const seen = (v: Pos) => v.floor === center.floor && region(v) === region(center)
      const seenFloor = seen(p) || g.visited.some((v) => seen(v) || (v.end && seen(v.end)))
      const place =
        !center.floor && k <= 1
          ? ''
          : seenFloor
            ? area(center)
            : center.floor
              ? '未踏の地下'
              : '未踏の地'
      const heading = place ? '旅の地図　' + place : '旅の地図'
      if (title.textContent !== heading) title.textContent = heading
      if (viewChanged) floors.forEach((b, i) => (b.ariaPressed = String(-i === center.floor)))
      const bedName = bed && (g.houses.find((h) => h.id === bed.house)?.name ?? area(bed))
      const label = bed
        ? (bed.hp ? '' : '破損・') + bedName + '　' + (bed.floor ? '地下' : '地上')
        : '未指定'
      if (where.textContent !== label) where.textContent = label
      home.classList.toggle('broken', !!bed && !bed.hp)
      next.disabled = !g.marks.length
    }
    const now = p.rest ? '休息中' : ''
    if (live.textContent !== now) live.textContent = now
    const message =
      feedback ||
      (stamp === '家' ? '炉・寝具・収納がそろった家の寝具の近くに記入' : '右クリックで印を付け外し')
    if (note.textContent !== message) note.textContent = message
    // 休息中は時計だけが進むことが多い。紙面と人物の位置が同じなら転写も省く。
    if (!dirty) return
    const sx = Math.round((origin.x - center.x) * k * 2) / 2 - padX,
      sy = Math.round((origin.y - center.y) * k * 2) / 2 - padY
    ctx.drawImage(layer, sx, sy, width, height)
    ctx.drawImage(fog, sx, sy, width, height)
    ctx.drawImage(paperGrain(), 0, 0, 780, 440)
    ctx.save()
    annotate()
    ctx.restore()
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
    center.x = Math.min(design.widthM - 0.01, Math.max(0, center.x))
    center.y = Math.min(design.heightM - 0.01, Math.max(0, center.y))
  }
  sheet.addEventListener('wheel', (e) => {
    e.preventDefault()
    const old = k
    k = e.deltaY > 0 ? Math.max(widestScale, k / 2) : k < 0.25 ? 0.25 : Math.min(16, k * 2)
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
  title.after(guide, nav)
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
    element('small', keyName('KeyQ') + '・' + keyName('KeyF') + ' で視点を回転', 'map-turn'),
    element('small', 'ドラッグで移動　ホイールで拡縮'),
    button('近く', () => {
      k = 16
      draw()
    }),
    button('遠く', () => {
      // 村を中心に縮めるだけでは北や東の帰路が紙の外に残る。歩いた道の両端を収める。
      const view = overview(g.visited, p, center.floor)
      if (view) {
        center.x = view.x
        center.y = view.y
      }
      last = ''
      k = view?.scale ?? 0.5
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
