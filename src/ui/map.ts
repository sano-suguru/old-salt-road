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
  function draw() {
    ctx.fillStyle = '#c3ac80'
    ctx.fillRect(0, 0, 780, 440)
    ctx.save()
    ctx.beginPath()
    for (const v of g.visited)
      if (v.floor === p.floor) {
        ctx.moveTo(x(v) + 24 * k, y(v))
        ctx.arc(x(v), y(v), 24 * k, 0, 2 * Math.PI)
      }
    ctx.clip()
    ctx.fillStyle = '#e4cfa0'
    ctx.fillRect(0, 0, 780, 440)
    ctx.strokeStyle = '#a48355'
    ctx.lineWidth = k * 2
    if (!p.floor)
      for (const road of g.roads) {
        ctx.beginPath()
        for (const v of road.points) ctx.lineTo(x(v), y(v))
        ctx.stroke()
      }
    ctx.fillStyle = '#705740'
    for (const v of g.houses)
      if (v.floor === p.floor)
        ctx.fillRect(x(v) - (v.w * k) / 2, y(v) - (v.h * k) / 2, v.w * k, v.h * k)
    ctx.font = 'bold 14px serif'
    for (const v of g.props)
      if (
        v.floor === p.floor &&
        v.hp > 0 &&
        (['well', 'facility', 'stairs', 'bell'].includes(v.kind) || v.id === p.bed)
      ) {
        ink(v, '#205759', 4)
        if (k >= 3) ctx.fillText(v.name, x(v) + 6, y(v) - 4)
      }
    ctx.restore()
    for (const v of g.marks)
      if (v.floor === p.floor) {
        ctx.fillStyle = '#923c28'
        ctx.font = 'bold 23px serif'
        ctx.fillText('×', x(v) - 10, y(v) + 8)
      }
    ink(p, '#f9dfa2', 7)
    ink(p, '#8d2f1f', 5)
    ctx.fillStyle = '#4b3726'
    ctx.font = '20px serif'
    ctx.fillText('北', 737, 40)
    ctx.fillText('↑', 737, 65)
    ctx.fillRect(20, 415, k * 20, 2)
    ctx.fillText('20 m', 20, 408)
  }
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
      element('small', '右クリックで印　／　ドラッグで移動'),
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
