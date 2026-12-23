import { monitor, type RecordPair } from './frames'
import { start, step } from '../src/game/simulation'
import { pos, sound } from '../src/game/model'
import { stack } from '../src/game/catalog'
import { height } from '../src/world/elevation'
import { generate } from '../src/world/land'
import { compose } from '../src/view/scene'
import { pipeline } from '../src/view/pipeline'
import { mat } from '../src/view/palette'
import { addProp } from '../src/world/space'

const delta = (a: Uint32Array, b: Uint32Array) =>
  a.reduce((sum, v, i) => sum + Number(v !== b[i]), 0)

// 負荷テストでは描画中のゲーム進行を止め、復旧時に同じ状態を一度だけ再現する。
export function pressure(record?: RecordPair) {
  const g = start(generate(518), 518, '従士')
  const canvas = document.createElement('canvas')
  canvas.width = record ? 1280 : 640
  canvas.height = record ? 720 : 360
  document.body.replaceChildren(canvas)
  document.body.style.margin = '0'
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const internal = record && monitor(gl)
  const ext = gl.getExtension('WEBGL_lose_context')
  if (!ext) throw Error('WEBGL_lose_context')
  g.weather = '雨'
  g.tick = 201
  const player = g.player
  Object.assign(player, { x: 2509.5, y: 521.5, angle: Math.PI / 2 })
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
    sound(
      g,
      {
        x: 2504 + (i % 12) * 0.7,
        y: 523.8 + Math.floor(i / 12) * 0.3,
        floor: 0,
      },
      i % 3 ? '水しぶき' : '板が割れる',
      8,
    ).tick -= i % 10
  const current = JSON.stringify(g)
  const c = { ...pos(player), k: 24, alpha: 0, low: false, angle: 30, warnings: true }
  // 危険帯と影は不透明部に残す。復旧後に同じ絵が返るだけでは、常時欠ける予告を検出できない。
  const rain: number[] = []
  function instrument() {
    const render = pipeline(gl)
    return compose((frame) => {
      const { batch, air } = frame
      let shadow = false,
        landing = false,
        paths = 0,
        strips = 0
      for (let i = 0; i < air.count; i++)
        if (air.data[i * 28 + 3] === mat.beastShadow) shadow = true
      for (let i = 0; i < batch.count * 28; i += 28) {
        const data = batch.data,
          layer = data[i + 3],
          color = data[i + 4]
        if (color === 0xffdb75 && layer === mat.ring) landing = true
        if (layer !== mat.warning) continue
        // 鉱山の作業場は標高10 m。地面に沿った帯の四隅をそれぞれ直下の地表から測る。
        const raised = (z: number) => {
          for (let j = i; j < i + 28; j += 7)
            if (Math.abs(data[j + 2]! - height(data[j]!, data[j + 1]!) - z) >= 0.001) return false
          return true
        }
        if (color === 0xffdb75 && raised(0.14)) paths++
        if (color === 0xffffff && raised(0.12) && Math.abs(data[i + 15]! - data[i + 1]!) > 2)
          strips++
      }
      if (!shadow || !landing || paths < 2 || strips < 2)
        throw Error('予告が欠けた ' + JSON.stringify({ shadow, landing, paths, strips }))
      let drops = 0
      for (let j = 0; j < air.count * 28; j += 28) {
        const color = air.data[j + 4]
        if (color === 0x95aeb8 || color === 0xb4cbd1) drops++
      }
      rain.push(drops)
      render(frame)
    })
  }
  let draw = instrument()
  const read = (low: boolean, name: string) => {
    draw(g, { ...c, low })
    if (JSON.stringify(g) !== current) throw Error('描画中に世界が変化')
    if (internal && record) {
      const data = internal()
      record('P07-' + name, gl, data)
      return data
    }
    const data = new Uint8Array(640 * 360 * 4)
    gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, data)
    if (gl.getError()) throw Error('画素の読出し')
    return new Uint32Array(data.buffer)
  }
  // 同じ予告から実際に着地まで進める。軽量切替と復旧を挟んだ本体を、通常表示の複製と照合。
  function follow(world: typeof g, low: boolean) {
    const beast = world.actors.find((b) => b.id === a.id)!
    const heard = new Set(world.noises)
    const cues: string[] = []
    let contact = 0
    const render = compose(pipeline(gl))
    for (let i = 1; i <= 60; i++) {
      step(world, {
        x: 0,
        y: 0,
        aim: pos(beast),
        run: false,
        attack: false,
        guard: false,
        push: false,
      })
      for (const n of world.noises) {
        if (!heard.has(n)) cues.push([n.name, n.tick, n.x, n.y].join('/'))
        heard.add(n)
      }
      const hit = beast.combat?.flight?.hits?.includes(world.player.id) && !contact
      if (hit) contact = world.tick
      if (i === 24 || i === 51 || hit) {
        render(world, { ...c, low })
        if (record && internal)
          record('P07-' + (low ? 'after' : 'before') + '-' + world.tick, gl, internal())
      }
    }
    return { contact, cues, hp: world.player.hp }
  }
  const full = read(false, 'normal')
  let baseline: ReturnType<typeof follow> | undefined
  let before: Uint32Array
  return {
    reduce() {
      before = read(true, 'low')
      // 別の世界での描画は復旧前の転送元を読み終えてから行う。静的地形を上書きしない。
      if (record) baseline = follow(structuredClone(g), false)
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
              const changed = delta(before, read(true, 'recovered'))
              if (!rain[1] || rain[1] !== rain[2] || rain[1] > 160)
                throw Error('復旧直後の雨筋 ' + rain)
              if (baseline) {
                const result = follow(g, true)
                if (
                  !result.contact ||
                  result.cues.filter((n) => n.startsWith('重い着地/')).length !== 1 ||
                  JSON.stringify(result) !== JSON.stringify(baseline)
                )
                  throw Error('降下と着地 ' + JSON.stringify({ baseline, result }))
                console.log('P07', JSON.stringify({ rain, ...result }))
              }
              resolve(changed)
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
