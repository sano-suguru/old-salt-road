import { crossings, water } from '../world/terrain'
import { propRevision } from '../world/space'
import { landmark } from '../world/travel'
import { noise } from '../view/palette'
import { distance, type Game, type Pos } from '../game/model'
import { button, element, panel, row, area } from './dom'
export function map(g: Game, close: () => void) {
  const p = g.player,
    d = panel('旅の地図　・　' + area(p), close, 'map')
  const sheet = element('canvas')
  sheet.width = 780
  sheet.height = 440
  const ctx = sheet.getContext('2d')!
  const center = { x: p.x, y: p.y, floor: p.floor }
  let k = 4
  const x = (v: Pos) => 390 + (v.x - center.x) * k,
    y = (v: Pos) => 220 + (v.y - center.y) * k
  function ink(v: Pos, col: string, r: number) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(x(v), y(v), r, 0, Math.PI * 2)
    ctx.fill()
  }
  const layer = element('canvas')
  layer.width = 780
  layer.height = 440
  const pen = layer.getContext('2d')!
  let last = ''
  let pins: (Pos & { name: string })[] = []
  const paper = '#efd9a6',
    sepia = '#5c402c',
    teal = '#18484c'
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
        v.floor !== p.floor ||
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
    if (!p.floor) {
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
      // 川筋・浅瀬・運河を通行判定と同じ位置に写す。
      for (const [west, east, north, south] of [
        [434, 444, 385, 552],
        [549, 573, 1280, 1792],
        [1550, 2570, 1611, 1622],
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
        pen.beginPath()
        pen.moveTo(u, v + l * 0.5)
        pen.lineTo(u + w, v + l * 0.5)
        pen.stroke()
      }
    } else {
      for (const wall of g.props) {
        if (wall.floor !== p.floor || !wall.hp || !['stone', 'wall', 'door'].includes(wall.kind))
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
    pen.fillStyle = '#58391216'
    for (let i = 0; i < 9000; i++)
      pen.fillRect(noise(i, 21) * 780, noise(i, 12) * 440, (i % 4) + 1, 1)
    pen.strokeStyle = '#72503599'
    pen.lineWidth = 1
    pen.strokeRect(6, 6, 768, 428)
    pen.strokeRect(9, 9, 762, 422)
    const known = new Set(g.discoveries)
    pins = [
      ...crossings.filter((b) => known.has(b.name)),
      ...g.houses.filter((h) => known.has(h.id)),
      ...g.props.filter((b) => b.id === p.bed || (known.has(b.id) && landmark(b))),
    ].filter((v) => v.floor === p.floor && x(v) > 15 && x(v) < 765 && y(v) > 15 && y(v) < 425)
    pen.font = 'bold 15px serif'
    pen.lineJoin = 'round'
    const labels = [
      { u: 699, v: 5, w: 76, h: 99 },
      { u: 8, v: 371, w: 175, h: 60 },
    ]
    for (const v of pins) {
      const a = x(v),
        b = y(v)
      if (k < 3) continue
      const w = pen.measureText(v.name).width + 8
      for (const [u, t] of [
        [a + 8, b - 22],
        [a - w - 8, b - 22],
        [a + 8, b + 2],
        [a - w - 8, b + 2],
        [a - w / 2, b - 45],
        [a - w / 2, b + 27],
      ] as const) {
        if (u < 12 || u + w > 768 || t < 14 || t > 405) continue
        if (labels.some((l) => u < l.u + l.w && u + w > l.u && t < l.v + l.h && t + 20 > l.v))
          continue
        if (pins.some((z) => x(z) > u - 6 && x(z) < u + w + 6 && y(z) > t - 6 && y(z) < t + 26))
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
        pen.fillStyle = teal
        pen.fillText(v.name, u + 4, t + 16)
        break
      }
    }
    for (const v of pins) {
      pen.save()
      pen.translate(x(v), y(v))
      pen.rotate(Math.PI / 4)
      pen.fillStyle = teal
      pen.fillRect(-4, -4, 8, 8)
      pen.strokeStyle = paper
      pen.lineWidth = 1
      pen.strokeRect(-4, -4, 8, 8)
      pen.restore()
    }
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
    const m = k > 2 ? 20 : 200
    pen.fillRect(26, 407, k * m, 2)
    for (const n of [0, 0.5, 1]) pen.fillRect(26 + k * m * n, 402, 2, 10)
    pen.fillText(m + ' m', 26, 397)
  }
  function draw() {
    const key = [
      center.x,
      center.y,
      k,
      g.visited.length,
      g.discoveries?.length,
      p.bed,
      propRevision(g),
    ].join('/')
    if (last !== key) {
      trace()
      last = key
    }
    ctx.drawImage(layer, 0, 0)
    for (const v of g.marks)
      if (v.floor === p.floor) {
        ctx.fillStyle = '#923c28'
        ctx.font = 'bold 23px serif'
        ctx.fillText('×', x(v) - 10, y(v) + 8)
      }
    ink(p, sepia, 8)
    ink(p, paper, 7)
    ink(p, '#9e311b', 5)
  }
  sheet.addEventListener('wheel', (e) => {
    e.preventDefault()
    const old = k
    k = Math.min(16, Math.max(0.25, k * (e.deltaY > 0 ? 0.5 : 2)))
    const b = sheet.getBoundingClientRect()
    center.x += ((e.clientX - b.left) / b.width - 0.5) * 780 * (1 / old - 1 / k)
    center.y += ((e.clientY - b.top) / b.height - 0.5) * 440 * (1 / old - 1 / k)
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
    if (v.x < 0 || v.y < 0 || v.x >= 3072 || v.y >= 2048) return
    const i = g.marks.findIndex((s) => distance(v, s) * k <= 12)
    if (i >= 0) g.marks.splice(i, 1)
    else g.marks.push(v)
    draw()
  })
  sheet.addEventListener('pointermove', (e) => {
    if (e.buttons === 1) {
      center.x -= ((e.movementX / sheet.clientWidth) * 780) / k
      center.y -= ((e.movementY / sheet.clientHeight) * 440) / k
      draw()
    }
  })
  d.append(
    sheet,
    row(
      element('small', '右クリックで印　ドラッグで移動　ホイールで拡縮'),
      button('近く', () => {
        k = 4
        draw()
      }),
      button('遠く', () => {
        k = 0.5
        draw()
      }),
      button('現在地', () => {
        center.x = p.x
        center.y = p.y
        draw()
      }),
    ),
  )
  draw()
  return draw
}
