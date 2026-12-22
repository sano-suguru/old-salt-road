import { start } from '../src/game/simulation'
import { pos } from '../src/game/model'
import { stack } from '../src/game/catalog'
import { generate } from '../src/world/land'
import { compose } from '../src/view/scene'
import { pipeline } from '../src/view/batch'
import { mat } from '../src/view/palette'
import { addProp } from '../src/world/space'

const delta = (a: Uint32Array, b: Uint32Array) =>
  a.reduce((sum, v, i) => sum + Number(v !== b[i]), 0)

// P07 専用の負荷配置。描画中にゲームを進めず、復旧時に一度だけ同じ時刻を再構成。
export function pressure() {
  const g = start(generate(518), 518, '従士')
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  document.body.replaceChildren(canvas)
  document.body.style.margin = '0'
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const ext = gl.getExtension('WEBGL_lose_context')
  if (!ext) throw Error('WEBGL_lose_context')
  g.weather = '雨'
  g.tick = 201
  const player = g.player
  Object.assign(player, { x: 2509.5, y: 521.5 })
  player.items = [{ ...stack('held', 'torch'), slot: 'off', litUntil: g.time + 60 }]
  const a = g.actors.find((b) => b.name === 'ワイバーン')!
  Object.assign(a, {
    x: 2509.5,
    y: 530.5,
    z: 6,
    angle: -Math.PI / 2,
    windup: 24,
    target: pos(player),
    combat: { dash: 9, special: 'dive', flight: { phase: 'warn', route: 0, progress: 0 } },
  })
  const steam = g.props.find((b) => b.name === 'ふいご')!
  steam.stage = 1
  const torch = g.props.find((b) => b.kind === 'torch')!
  for (let n = 0; n < 8; n++) addProp(g, { ...torch, id: 'fire-' + n, x: 2502 + n * 1.6, y: 516.7 })
  for (let i = 0; i < 48; i++)
    g.noises.push({
      x: 2504 + (i % 12) * 0.7,
      y: 523.8 + Math.floor(i / 12) * 0.3,
      floor: 0,
      radius: 8,
      name: i % 3 ? '水しぶき' : '板が割れる',
      tick: g.tick - (i % 10),
    })
  const current = JSON.stringify(g)
  const c = { ...pos(player), k: 16, alpha: 0, low: false, angle: 30 }
  // 危険帯と影は不透明部に残す。復旧後に同じ絵が返るだけでは、常時欠ける予告を検出できない。
  function instrument() {
    const render = pipeline(gl)
    return compose((...args) => {
      const [batch, opaque] = args
      let shadow = false,
        landing = false,
        paths = 0,
        strips = 0
      for (let i = 0; i < opaque * 28; i += 28) {
        const data = batch.data,
          layer = data[i + 3],
          color = data[i + 4]
        if (layer === mat.beastShadow) shadow = true
        if (color === 0xffdb75 && layer === mat.ring) landing = true
        if (color === 0xffdb75 && layer === mat.flat && Math.abs(data[i + 2]! - 0.14) < 0.001)
          paths++
        if (
          color === 0xffffff &&
          layer === mat.flat &&
          Math.abs(data[i + 2]! - 0.12) < 0.001 &&
          Math.abs(data[i + 15]! - data[i + 1]!) > 2
        )
          strips++
      }
      if (!shadow || !landing || paths < 2 || strips < 2)
        throw Error('予告が欠けた ' + JSON.stringify({ shadow, landing, paths, strips }))
      render(...args)
    })
  }
  let draw = instrument()
  const read = (low: boolean) => {
    draw(g, { ...c, low })
    const data = new Uint8Array(640 * 360 * 4)
    gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, data)
    if (gl.getError()) throw Error('画素の読出し')
    if (JSON.stringify(g) !== current) throw Error('描画中に世界が変化')
    return new Uint32Array(data.buffer)
  }
  const full = read(false)
  let before: Uint32Array
  return {
    reduce() {
      before = read(true)
      return delta(full, before)
    },
    restore() {
      return new Promise<number>((resolve, reject) => {
        canvas.addEventListener(
          'webglcontextlost',
          (e) => {
            e.preventDefault()
            setTimeout(() => ext.restoreContext(), 100)
          },
          { once: true },
        )
        canvas.addEventListener(
          'webglcontextrestored',
          () => {
            try {
              draw = instrument()
              resolve(delta(before, read(true)))
            } catch (e) {
              reject(e)
            }
          },
          { once: true },
        )
        ext.loseContext()
      })
    },
  }
}
