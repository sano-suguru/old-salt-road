import { quadStride, type Batch } from './batch'
import { mat, palette, size } from './palette'
import { H, W, present } from './pixels'
import { projection, sinB } from './projection'
import * as shaders from './shaders'
import { chartMetres, type Vision } from './vision'
import { atlas, Racks, stride, type Volume, type Volumes } from './volume'

export const margin = 72
const { lampLimit, rays, shadowSide, span } = shaders

export type Frame = {
  camera: { x: number; y: number; k: number; angle: number }
  // 地面、人物、小物。水面と主人公の位置は、面と断面それぞれの番号で渡す。
  batch: Batch
  wet: readonly [number, number]
  // 建物の陰に重なる相手の始まり。主人公の手前まで続く。
  veiled: number
  // 範囲の表示を選んだときの、陰でも見せる予告。
  traced: readonly [from: number, to: number]
  hero: readonly [quads: number, volumes: number, end: number]
  air: Batch
  // 背景を組み直したときだけ渡す。casters は影だけを落とす屋根と壁。
  background?: { batch: Batch; casters: Batch; anchor: { x: number; y: number } } | undefined
  slant: readonly [number, number]
  sun: readonly number[]
  sky: readonly number[]
  fogColor: readonly number[]
  fog: number
  // 灯りのない所で目が慣れた明るさと、屋内に残る外光の割合。
  night: readonly [number, number, number, number]
  lamps: Float32Array
  hues: Float32Array
  lampCount: number
  reach: Float32Array
  lampsMoved: boolean
  vision: Vision
  indoors: boolean
  wind: number
  bank: number
  mood: readonly [number, number, number, number]
  pulse: readonly [number, number, number, number]
  blend: number
  outline: boolean
  time: number
}

// 描画できる環境かを、タイトルの表示前と復旧時にも調べる。
export function supported(gl: WebGL2RenderingContext) {
  return (
    gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) >= Object.keys(mat).length &&
    gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) >= atlas.w &&
    gl.getParameter(gl.MAX_TEXTURE_SIZE) >= shadowSide &&
    gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) >= 10
  )
}

const unit = {
  tiles: 0,
  sunDepth: 1,
  skyDepth: 2,
  reach: 3,
  memory: 4,
  colors: 5,
  normals: 6,
  albedo: 7,
  bearing: 8,
  depth: 9,
  moving: 10,
  picture: 11,
  previous: 12,
} as const

export function pipeline(gl: WebGL2RenderingContext) {
  if (!supported(gl)) throw new Error('この端末では画面を描けません')

  function program(vertex: string, fragment: string) {
    const p = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
      gl.deleteShader(s)
    }
    gl.linkProgram(p)
    const cache = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      let location = cache.get(name)
      if (location === undefined) cache.set(name, (location = gl.getUniformLocation(p, name)))
      return location
    }
    return { p, at, vertex, fragment }
  }
  type Program = ReturnType<typeof program>
  // 並行して準備できる環境では、結果の確認を後に回して待ち時間を縮める。
  const programs = {
    quadShadow: program(shaders.quadVertex, shaders.quadShadow),
    quad: program(shaders.quadVertex, shaders.quadColor(false)),
    water: program(shaders.quadVertex, shaders.quadColor(true)),
    volumeShadow: program(shaders.volumeVertex, shaders.volumeShadow),
    volume: program(shaders.volumeVertex, shaders.volumeColor),
    copy: program(shaders.screen, shaders.copy),
    light: program(shaders.screen, shaders.light),
    air: program(shaders.quadVertex, shaders.airColor),
    finish: program(shaders.screen, shaders.finish),
  }
  for (const [name, entry] of Object.entries(programs)) {
    if (!gl.getProgramParameter(entry.p, gl.LINK_STATUS)) {
      const shaderLogs = gl
        .getAttachedShaders(entry.p)
        ?.map((s) => gl.getShaderInfoLog(s))
        .join('\n')
      throw new Error(
        `描画の準備に失敗しました ${name}: ${gl.getProgramInfoLog(entry.p)} ${shaderLogs}`,
      )
    }
    gl.useProgram(entry.p)
    for (const [sampler, slot] of Object.entries(unit)) gl.uniform1i(entry.at(sampler), slot)
  }

  function texture(slot: number, kind: number, filter: number = gl.NEAREST) {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(kind, t)
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  function plane(slot: number, format: number, w: number, h: number) {
    const t = texture(slot, gl.TEXTURE_2D)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    return t
  }
  function target(colors: WebGLTexture[], depth?: WebGLTexture) {
    const f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    colors.forEach((t, i) =>
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0),
    )
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)
    gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE])
    if (!colors.length) gl.readBuffer(gl.NONE)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('描画先が不完全です')
    return f
  }

  const layers = Object.keys(mat).length
  texture(unit.tiles, gl.TEXTURE_2D_ARRAY)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, size, size, layers)
  gl.texSubImage3D(
    gl.TEXTURE_2D_ARRAY,
    0,
    0,
    0,
    0,
    size,
    size,
    layers,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    palette(),
  )
  for (const slot of [unit.colors, unit.normals]) {
    texture(slot, gl.TEXTURE_3D)
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, atlas.w, atlas.d, atlas.h)
  }
  const sunMap = target([], plane(unit.sunDepth, gl.DEPTH_COMPONENT24, shadowSide, shadowSide))
  const skyMap = target([], plane(unit.skyDepth, gl.DEPTH_COMPONENT24, shadowSide, shadowSide))
  const moveMap = target([], plane(unit.moving, gl.DEPTH_COMPONENT24, shadowSide, shadowSide))
  plane(unit.reach, gl.R32F, rays * 4, lampLimit + 1)
  texture(unit.memory, gl.TEXTURE_2D, gl.LINEAR)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 128, 128)
  // 不動の面を余白付きで持つ画像と、今の画面。同じ番号を差し替えて読む。
  const far = [W + margin * 2, H + margin * 2] as const
  const still = {
    albedo: plane(unit.albedo, gl.RGBA8, ...far),
    bearing: plane(unit.bearing, gl.RGBA8, ...far),
    depth: plane(unit.depth, gl.DEPTH_COMPONENT24, ...far),
  }
  const near = {
    albedo: plane(unit.albedo, gl.RGBA8, W, H),
    bearing: plane(unit.bearing, gl.RGBA8, W, H),
    depth: plane(unit.depth, gl.DEPTH_COMPONENT24, W, H),
  }
  const scenery = target([still.albedo, still.bearing], still.depth)
  const surface = target([near.albedo, near.bearing], near.depth)
  const lit = plane(unit.picture, gl.RGB10_A2, W, H)
  const lighting = target([lit])
  const floating = target([lit], near.depth)
  const finished = [plane(unit.previous, gl.RGBA8, W, H), plane(unit.previous, gl.RGBA8, W, H)]
  const frames = finished.map((t) => target([t]))
  let current = 0,
    melting = false

  function select(set: typeof still) {
    for (const name of ['albedo', 'bearing', 'depth'] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit[name])
      gl.bindTexture(gl.TEXTURE_2D, set[name])
    }
  }

  // 面は四隅の索引を共有する。背景は組み直すまで専用の領域に残す。
  const elements = gl.createBuffer()
  let capacity = 0
  function ensure(count: number) {
    if (count <= capacity) return
    capacity = Math.max(count, Math.ceil(capacity * 1.5), 16384)
    const order = new Uint32Array(capacity * 6)
    for (let i = 0, j = 0; i < capacity; i++) {
      const v = i * 4
      order[j++] = v
      order[j++] = v + 1
      order[j++] = v + 2
      order[j++] = v + 2
      order[j++] = v + 1
      order[j++] = v + 3
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW)
  }
  function mesh() {
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i ? 4 : 3, gl.FLOAT, false, quadStride, i * 12)
    }
    return {
      upload(source: Pick<Batch, 'data' | 'count'>, usage: number) {
        gl.bindVertexArray(vao)
        ensure(source.count)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        if (source.count)
          gl.bufferData(gl.ARRAY_BUFFER, source.data, usage, 0, source.count * quadStride)
      },
      draw(from: number, to: number) {
        if (to <= from) return
        gl.bindVertexArray(vao)
        gl.drawElements(gl.TRIANGLES, (to - from) * 6, gl.UNSIGNED_INT, from * 24)
      },
    }
  }
  const ground = mesh(),
    casters = mesh(),
    things = mesh(),
    vapour = mesh()

  // 断面を置いた場所。いっぱいになったら棚を空け、描く分だけ詰め直す。
  let racks = new Racks(),
    epoch = 0
  const seats = new WeakMap<Volume, { epoch: number; at: readonly [number, number, number] }>()
  function seat(model: Volume) {
    const old = seats.get(model)
    if (old?.epoch === epoch) return old.at
    const at = racks.place(model.w, model.d, model.h)
    if (!at) return undefined
    for (const [slot, data] of [
      [unit.colors, model.colors],
      [unit.normals, model.normals],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + slot)
      gl.texSubImage3D(
        gl.TEXTURE_3D,
        0,
        ...at,
        model.w,
        model.d,
        model.h,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data,
      )
    }
    seats.set(model, { epoch, at })
    return at
  }
  const boxes = gl.createVertexArray(),
    instances = gl.createBuffer()
  gl.bindVertexArray(boxes)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    // 外向きが表になる12枚の三角形。
    new Float32Array(
      [
        0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 1, 3, 0, 3, 2, 4,
        6, 7, 4, 7, 5,
      ].flatMap((v) => [v & 1, (v >> 1) & 1, v >> 2]),
    ),
    gl.STATIC_DRAW,
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  for (let i = 0; i < 7; i++) {
    gl.enableVertexAttribArray(i + 1)
    gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, stride * 4, i * 16)
    gl.vertexAttribDivisor(i + 1, 1)
  }
  function bodies(list: Volumes, from: number, to: number, paint: () => void) {
    while (from < to) {
      let end = from
      for (; end < to; end++) {
        const at = seat(list.models[end]!)
        if (!at) break
        const i = end * stride + 12
        list.data[i] = at[0]
        list.data[i + 1] = at[1]
        list.data[i + 2] = at[2]
      }
      if (end > from) {
        gl.bindVertexArray(boxes)
        gl.bindBuffer(gl.ARRAY_BUFFER, instances)
        gl.bufferData(
          gl.ARRAY_BUFFER,
          list.data,
          gl.STREAM_DRAW,
          from * stride,
          (end - from) * stride,
        )
        paint()
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, end - from)
      }
      if (end < to) {
        racks = new Racks()
        epoch++
      }
      from = end
    }
  }

  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.frontFace(gl.CCW)
  gl.clearColor(0, 0, 0, 0)

  let anchor = { x: 0, y: 0 },
    centre: [number, number, number] = [0, 0, 0],
    oldX = 0,
    oldY = 0,
    lean = NaN,
    kept: Volumes | undefined,
    groundCount = 0,
    casterCount = 0
  const redisplay = () => present(gl, frames[current]!)

  function draw(f: Frame) {
    const { x, y, k, angle } = f.camera
    const p = projection(angle, k),
      delta = p.project(x, y, f.batch.datum),
      axis = p.project(1, 0, 0),
      side = p.project(0, 1, 0)
    const dx = Math.round(delta.x),
      dy = Math.round(delta.y)
    const turn = [axis.x / k, side.x / k] as const
    function aim(entry: Program, stage: number, ox: number, oy: number) {
      gl.useProgram(entry.p)
      gl.uniform1i(entry.at('stage'), stage)
      // 回した向きの余弦と正弦。横の倍率と、奥行きの倍率。
      gl.uniform4f(entry.at('projection'), turn[0], turn[1], k, k * sinB)
      gl.uniform2f(entry.at('offset'), ox, oy)
      gl.uniform3f(entry.at('slant'), stage === 2 ? 0 : f.slant[0], stage === 2 ? 0 : f.slant[1], 0)
      gl.uniform3f(entry.at('center'), ...centre)
    }
    function shade(map: WebGLFramebuffer, stage: number, zoom: number, paint: () => void) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, map)
      const edge = shadowSide * zoom,
        low = (shadowSide - edge) / 2
      gl.viewport(low, low, edge, edge)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      aim(programs.volumeShadow, stage, 0, 0)
      aim(programs.quadShadow, stage, 0, 0)
      paint()
    }
    const { background } = f
    if (background) {
      anchor = background.anchor
      ground.upload(background.batch, gl.STATIC_DRAW)
      casters.upload(background.casters, gl.STATIC_DRAW)
      groundCount = background.batch.count
      casterCount = background.casters.count
      kept = background.batch.volumes
      centre = [
        Math.round(anchor.x / 3) * 3,
        Math.round(anchor.y / 3) * 3,
        Math.round(background.batch.datum),
      ]
      const at = p.project(anchor.x, anchor.y, background.batch.datum)
      // 光の傾きを求める隣接2×2画素の組を、背景を替えたときにも揃える。
      oldX = Math.round(at.x / 2) * 2
      oldY = Math.round(at.y / 2) * 2
    }
    const moved = f.slant[0] * 64 + f.slant[1]
    if (background || moved !== lean) {
      lean = moved
      const cover = () => {
        ground.draw(0, groundCount)
        casters.draw(0, casterCount)
        if (kept) {
          gl.enable(gl.CULL_FACE)
          bodies(kept, 0, kept.count, () => gl.useProgram(programs.volumeShadow.p))
          gl.disable(gl.CULL_FACE)
        }
      }
      shade(sunMap, 1, 1, cover)
      if (background) shade(skyMap, 2, 1, cover)
      gl.bindFramebuffer(gl.FRAMEBUFFER, scenery)
      gl.viewport(W / 2 + margin - span, H / 2 + margin - span, 2 * span, 2 * span)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      aim(programs.volume, 0, -oldX, -oldY)
      aim(programs.quad, 0, -oldX, -oldY)
      ground.draw(0, groundCount)
      if (kept) {
        gl.enable(gl.CULL_FACE)
        gl.useProgram(programs.volume.p)
        gl.uniform1i(programs.volume.at('silhouette'), 0)
        bodies(kept, 0, kept.count, () => gl.useProgram(programs.volume.p))
        gl.disable(gl.CULL_FACE)
      }
    }

    const { batch } = f,
      { volumes } = batch
    const [heroQuad, heroBody, heroEnd] = f.hero,
      [wetStart, wetEnd] = f.wet
    things.upload(batch, gl.STREAM_DRAW)
    // 動く物の影は中央24 mだけを4倍の細かさで描く。遠くの影は画面にほぼ入らない。
    shade(moveMap, 1, 4, () => {
      gl.enable(gl.CULL_FACE)
      bodies(volumes, 0, volumes.count, () => gl.useProgram(programs.volumeShadow.p))
      gl.disable(gl.CULL_FACE)
    })

    gl.bindFramebuffer(gl.FRAMEBUFFER, surface)
    gl.viewport(0, 0, W, H)
    select(still)
    gl.useProgram(programs.copy.p)
    gl.uniform2i(programs.copy.at('origin'), margin + dx - oldX, margin + oldY - dy)
    gl.depthFunc(gl.ALWAYS)
    gl.bindVertexArray(boxes)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthFunc(gl.LEQUAL)
    gl.viewport(W / 2 - span, H / 2 - span, 2 * span, 2 * span)
    const surge = f.wind * f.wind * (3 - 2 * f.wind)
    if (wetEnd > wetStart) {
      aim(programs.water, 0, -dx, -dy)
      gl.uniform1f(programs.water.at('waterTime'), Math.floor(f.time * 8 + 128 * surge) / 128)
      things.draw(wetStart, wetEnd)
    }
    aim(programs.volume, 0, -dx, -dy)
    aim(programs.quad, 0, -dx, -dy)
    things.draw(0, wetStart)
    things.draw(wetEnd, heroQuad)
    things.draw(heroEnd, batch.count)
    const body = programs.volume
    gl.enable(gl.CULL_FACE)
    bodies(volumes, 0, f.veiled, () => gl.useProgram(body.p))
    // 壁や屋根の裏は、粗い網目の輪郭だけを重ねる。
    const ghost = (from: number, to: number, r: number, g: number, b: number) => {
      if (from >= to) return
      gl.depthFunc(gl.GREATER)
      gl.depthMask(false)
      bodies(volumes, from, to, () => {
        gl.useProgram(body.p)
        gl.uniform1i(body.at('silhouette'), 1)
        gl.uniform3f(body.at('ghost'), r, g, b)
      })
      gl.uniform1i(body.at('silhouette'), 0)
      gl.depthMask(true)
      gl.depthFunc(gl.LEQUAL)
    }
    ghost(f.veiled, heroBody, 0.34, 0.2, 0.15)
    bodies(volumes, f.veiled, heroBody, () => gl.useProgram(body.p))
    if (f.outline) ghost(heroBody, volumes.count, 0.42, 0.4, 0.34)
    bodies(volumes, heroBody, volumes.count, () => gl.useProgram(body.p))
    gl.disable(gl.CULL_FACE)
    gl.useProgram(programs.quad.p)
    if (f.traced[1] > f.traced[0]) {
      gl.depthFunc(gl.GREATER)
      things.draw(...f.traced)
      gl.depthFunc(gl.LEQUAL)
    }
    things.draw(heroQuad, heroEnd)

    // 視界と灯り。動いた行だけを送る。
    gl.activeTexture(gl.TEXTURE0 + unit.reach)
    if (f.lampsMoved && f.lampCount)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, rays * 4, f.lampCount, gl.RED, gl.FLOAT, f.reach)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      lampLimit,
      rays * 4,
      1,
      gl.RED,
      gl.FLOAT,
      f.reach,
      lampLimit * rays * 4,
    )
    const { vision } = f
    if (vision.fresh) {
      vision.fresh = false
      gl.activeTexture(gl.TEXTURE0 + unit.memory)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 128, gl.RED, gl.UNSIGNED_BYTE, vision.memory)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    }
    function observe(entry: Program) {
      aim(entry, 0, -dx, -dy)
      gl.uniform4f(entry.at('eye'), vision.x, vision.y, vision.z, f.indoors ? 0 : 1)
      gl.uniform4f(
        entry.at('gaze'),
        Math.cos(vision.facing),
        Math.sin(vision.facing),
        // 全周のときは、真後ろに縁のぼかしを残さない。
        vision.sight.arc >= 360 ? -2 : Math.cos((vision.sight.arc * Math.PI) / 360),
        vision.sight.range,
      )
      gl.uniform4f(entry.at('chart'), vision.origin.x, vision.origin.y, chartMetres, 0)
      gl.uniform4fv(entry.at('lamps'), f.lamps)
      gl.uniform4fv(entry.at('hues'), f.hues)
      gl.uniform1i(entry.at('lampCount'), f.lampCount)
      gl.uniform3f(entry.at('skyColor'), f.sky[0]!, f.sky[1]!, f.sky[2]!)
    }
    gl.disable(gl.DEPTH_TEST)
    gl.viewport(0, 0, W, H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, lighting)
    select(near)
    const { light } = programs
    observe(light)
    gl.uniform3f(light.at('sunColor'), f.sun[0]!, f.sun[1]!, f.sun[2]!)
    gl.uniform3f(light.at('fogColor'), f.fogColor[0]!, f.fogColor[1]!, f.fogColor[2]!)
    gl.uniform4f(light.at('night'), ...f.night)
    gl.uniform1f(light.at('fog'), f.fog)
    gl.uniform2f(light.at('clouds'), f.bank, Math.sin(f.bank * Math.PI) ** 2)
    gl.bindVertexArray(boxes)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.DEPTH_TEST)
    if (f.air.count) {
      vapour.upload(f.air, gl.STREAM_DRAW)
      // 同じ画像を読みながら書かないよう、深度の読み出し元を外す。
      select(still)
      gl.bindFramebuffer(gl.FRAMEBUFFER, floating)
      gl.viewport(W / 2 - span, H / 2 - span, 2 * span, 2 * span)
      observe(programs.air)
      gl.uniform3f(programs.air.at('night'), f.night[0], f.night[1], f.night[2])
      gl.enable(gl.BLEND)
      gl.depthMask(false)
      vapour.draw(0, f.air.count)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
    }

    gl.disable(gl.DEPTH_TEST)
    // 倍率を変える間は、変える前の画面を残して溶かす。
    if (f.blend === 0 || !melting) current = 1 - current
    melting = f.blend > 0
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[current]!)
    gl.viewport(0, 0, W, H)
    gl.activeTexture(gl.TEXTURE0 + unit.previous)
    gl.bindTexture(gl.TEXTURE_2D, finished[1 - current]!)
    const { finish } = programs
    gl.useProgram(finish.p)
    gl.uniform4f(finish.at('mood'), ...f.mood)
    gl.uniform4f(finish.at('pulse'), ...f.pulse)
    gl.uniform1f(finish.at('blend'), f.blend)
    gl.uniform2i(finish.at('origin'), dx, -dy)
    gl.bindVertexArray(boxes)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.DEPTH_TEST)
    redisplay()
  }
  return Object.assign(draw, { redisplay })
}
