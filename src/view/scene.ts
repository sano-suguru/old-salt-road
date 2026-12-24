import { isThreat } from '../game/village'
import { knows } from '../game/folk'
import { plume, vigil } from './landmarks'
import { height, pitch as aimPitch, lowland, scarp } from '../world/elevation'
import { geometry, meter } from '../../e2e/meter'
import { narrowed } from '../game/wounds'
import { ajar } from '../game/hinges'
import { windPhase } from '../game/sky'
import { sleepingBed } from '../game/bedding'
import { type Game, type Pos, type Prop, distance } from '../game/model'
import { buildings, prepare } from '../world/district'
import { isPatch } from '../world/masonry'
import { focusPoint, inside, sceneryRevision, visibleProps } from '../world/space'
import { AirOrder } from './air'
import { sight, missile } from './aim'
import { atmosphere } from './atmosphere'
import { backing } from './arch'
import { asleep } from './bedding'
import { cellars } from './cellars'
import { deep, depths } from './depths'
import { alarm, floating, likely, lying, remnant } from './alarms'
import { cloister, obscures, vault } from './church'
import { building } from './country'
import { jet } from './cistern'
import { cutHut, opening } from './cut'
import { raiseFaces, raiseLand } from './elevation'
import { feet, figure, wakefire } from './figures'
import { freight } from './freight'
import { foundry } from './furnace'
import { Loads } from './goods'
import { huntSigns } from './hunt'
import { fragments } from './impacts'
import { enclosed, monument, tallness } from '../world/monuments'
import { plots } from './ruins'
import { aftermath } from './aftermath'
import { inlets } from './inlets'
import { Occlusion, slant } from './lighting'
import { missiles } from './missiles'
import { mat } from './palette'
import { Paint, type Camera, sparse } from './paint'
import { Phantoms } from './phantom'
import { pipeline, type Frame } from './pipeline'
import { fallWarning, prop } from './props'
import { roost } from './roost'
import { presence } from './threat'
import { Vision, dayRange } from './vision'
import { concealed, outlook } from '../game/going'
import { sunken } from '../game/happenings'
import { Terrain } from './terrain'
import { weather } from './weather'

const staticPart = (b: Prop) =>
  b.id.startsWith('cellar-') ||
  b.id.startsWith('roost-') ||
  b.id.startsWith('yard-') ||
  b.kind === 'wall' ||
  b.kind === 'window' ||
  b.kind === 'stone' ||
  b.kind === 'tree' ||
  b.kind === 'apple' ||
  b.kind === 'well' ||
  b.kind === 'post' ||
  b.kind === 'stairs' ||
  b.kind === 'grave' ||
  // 道標は人と重なるたびに上部を隠す。足跡と積み石は地面に固定。
  (b.id.startsWith('road-') &&
    ((b.kind === 'sign' && b.id.endsWith('-trace')) || b.kind === 'roof')) ||
  b.name === '回廊の屋根'

// 一辺を投影前の96画素以内に揃える。画面の横方向は30度のとき最大で
// (48+3) × (cos30°+sin30°) ≈ 69.67画素。丸めても72画素の余白に収まる。
// 足元から僅かにずれただけの視点は、被弾時の揺れや補間で区画を跨がないようにする。
export function backgroundOrigin(c: Pick<Camera, 'x' | 'y' | 'k'>, player: Pos) {
  const center =
    Math.max(Math.abs(c.x - player.x), Math.abs(c.y - player.y)) * c.k <= 3 ? player : c
  const side = Math.max(1, Math.floor(96 / c.k))
  return {
    x: Math.round(center.x / side) * side,
    y: Math.round(center.y / side) * side,
    floor: player.floor,
  }
}

// 画面の対角と、画面外から影を落とす建物までを含む半径。
const reachOf = (k: number) => Math.ceil(520 / k + 11)

export { lineup } from './lineup'
export function createScene(gl: WebGL2RenderingContext) {
  const render = pipeline(gl)
  const scene = compose(render)
  return Object.assign(scene, { redisplay: render.redisplay })
}

export function compose(draw: (frame: Frame) => void) {
  const p = new Paint(),
    air = new Paint()
  p.air = air
  const loads = new Loads()
  const order = new AirOrder()
  const mask = new Occlusion()
  const vision = new Vision()
  const phantoms = new Phantoms()
  const bg = new Paint(),
    casters = new Paint()
  const terrain = new Terrain()
  const water = new Paint()
  p.waterFaces = water
  let world: Game | undefined
  let key = ''
  function render(g: Game, c: Camera) {
    const t = (g.tick + c.alpha) / 30 + (c.after ?? 0)
    p.start(c, t, g)
    p.warnings = !!c.warnings
    air.start(c, t)
    water.count = 0
    const player = g.player,
      eye = { x: c.x, y: c.y, floor: player.floor }
    const radius = reachOf(c.k)
    p.hills = !player.floor && !lowland(c.x, c.y, radius + 18)
    p.datum = p.hills ? height(c.x, c.y) : 0
    const origin = backgroundOrigin(c, player)
    prepare(g, origin, radius + 20)
    const homes = buildings(g, origin, radius + 20)
    const visible = visibleProps(g, origin, radius + 12)
    const current = inside(g, player)
    const ride = player.ride
      ? visible.find((b) => b.id === player.ride && (b.kind === 'cart' || b.kind === 'boat'))
      : undefined
    // 屋根と手前の壁を外すのは、主人公が中にいる建物だけ。
    const cut = new Set<string>()
    if (current) cut.add(current.id)
    else cutHut(g, p, cut)
    // 戸口や窓から覗く間は中も描く。目から見えない所は暗いままにする。
    const spy = opening(g)
    if (spy?.room) cut.add(spy.room.id)
    // 手前の枝葉が部屋の中へ重なるときは、幹だけを残す。
    if (current)
      for (const b of visible)
        if (
          (b.kind === 'tree' || b.kind === 'apple') &&
          obscures(p, player, { ...b, w: b.w + current.w, h: b.h + current.h }, 5)
        )
          cut.add(b.id)
    if (current)
      for (const b of visible)
        if (
          b.kind === 'facility' &&
          b.name.endsWith('雨樋') &&
          obscures(p, player, { ...b, w: b.w + 8, h: b.h + 1 }, 5)
        )
          cut.add(b.id)
    const arcade = visible.find((b) => b.name === '回廊の屋根')
    const grate = visible.find((b) => b.name === '鉄格子')
    // 石で囲まれた搬入口の階段も、中に立っている間だけ手前を低くする。
    const pit = visible.find((b) => b.id === 'D-yard')
    if (player.floor < 0 || grate || (pit && distance(player, pit) < 2))
      for (const b of visible)
        if (
          !b.house &&
          (b.kind === 'stone' || b.kind === 'post' || b.kind === 'door') &&
          obscures(p, player, b, 4)
        )
          cut.add(b.id)
    // 屋根のない焼け跡と高い石造りも、囲いの中に立っている間だけ低く切る。
    const lot = player.floor
      ? undefined
      : g.plots?.find(
          (h) =>
            h.use === 'burnt' &&
            Math.abs(player.x - h.x) < h.w / 2 &&
            Math.abs(player.y - h.y) < h.h / 2,
        )
    for (const b of visible)
      if (
        lot &&
        (b.name === '焼けた壁' || b.name === '焼け残った煙突') &&
        b.id.startsWith(lot.id + '-') &&
        obscures(p, player, b, 3)
      )
        cut.add(b.id)
      // 主人公の周りが見える幅だけ低くする。
      else if (
        monument(b) &&
        obscures(p, player, b, tallness(b) * 1.05 + 1.5, 5) &&
        enclosed(b, player)
      )
        cut.add(b.id)
    for (const b of visible)
      if (scarp(b) && obscures(p, player, b, b.stage! * 0.015 + 0.8)) cut.add(b.id)
    const cot = sleepingBed(g)
    const bed =
      cot && visible.includes(cot) && (!cot.house || cot.floor || cut.has(cot.house))
        ? cot
        : undefined
    const wind = player.floor ? 0 : windPhase(g.time)
    const bank = Math.floor(wind * 50) / 50
    const lean = slant(g.time)
    let state = [
      origin.x,
      origin.y,
      origin.floor,
      c.angle,
      c.k,
      sparse(c),
      p.hills,
      g.weather === '雨',
      sceneryRevision(g),
      ...cut,
    ].join('/')
    for (const b of visible) {
      if (b.hp && b.falls) state += '!' + b.id
      if (staticPart(b) && (!b.hp || b.barred || b.open || isPatch(b)))
        state += '/' + b.id + ':' + [b.hp, b.open, b.barred].join(',')
      if (b.kind === 'apple' && (b.ready ?? 0) > g.time) state += '~' + b.id
    }
    const rebuild = world !== g || state !== key
    if (rebuild) {
      key = state
      const basis = { ...c, x: origin.x, y: origin.y }
      const datum = p.hills ? height(origin.x, origin.y) : 0
      for (const layer of [bg, casters]) {
        layer.start(basis, t)
        layer.datum = datum
        layer.hills = p.hills
      }
      world = g
      const { soil, waves, river } = terrain.at(g, c, origin, p.hills, radius + 20)
      // 井戸や水車の水はこの後に足す。古い水面を重ねない。
      waves.count = river
      bg.waterFaces = waves
      bg.append(soil)
      inlets(bg, g, basis)
      huntSigns(bg, visible)
      if (grate) vault(bg, grate, visible, cut)
      if (arcade) cloister(bg, arcade, false)
      if (!player.floor) plots(bg, g, origin, radius + 6)
      for (const h of homes) {
        building(bg, h, cut.has(h.id), g.weather === '雨')
        if (cut.has(h.id)) aftermath(bg, h, visible)
        // 外した屋根と壁も、影と室内の暗さには残す。
        if (cut.has(h.id)) building(casters, h, false, false)
      }
    }
    const { soil, waves, river } = terrain.current
    if (!rebuild)
      terrain.prepare(
        g,
        c,
        origin,
        (x, y) =>
          backgroundOrigin(
            { ...c, x, y },
            { ...player, x: player.x + x - c.x, y: player.y + y - c.y },
          ),
        radius + 20,
      )
    foundry(p, g, visible, c.focus)
    const underground = player.floor < 0 && cellars(bg, p, visible, cut, rebuild)
    if (player.floor < 0) depths(bg, p, origin, visible, rebuild)
    for (const b of visible) {
      if (b === ride) continue
      if (underground && b.id.startsWith('cellar-') && b.kind !== 'door') continue
      if (remnant(b)) continue
      if (deep(b) && (b.kind === 'stone' || b.kind === 'sign')) continue
      if (b.name === '坑道の遮蔽板') continue
      if (b.id.startsWith('roost-')) {
        if (rebuild) roost(bg, b, !!b.falls)
        if (b.hp && b.falls) fallWarning(p, b)
        continue
      }
      if (b === arcade || (b.id.startsWith('hunt-') && (b.kind === 'sign' || b.kind === 'stone')))
        continue
      if (b.kind === 'well' && b.name === '湧水' && b.hp > 0) jet(p, b)
      const fixed = staticPart(b)
      if (fixed && !rebuild) continue
      if (!fixed) {
        const u = b.x - c.x,
          v = b.y - c.y
        if (
          Math.abs(u * p.cos - v * p.sin) * p.k > 400 ||
          Math.abs(u * p.sin + v * p.cos) * p.k > 460 + (b.kind === 'bell' ? p.k * 14 : 0)
        )
          continue
        if (
          b.house &&
          !b.floor &&
          !cut.has(b.house) &&
          (b.kind === 'shelf' || b.kind === 'bed' || b.kind === 'crate')
        )
          continue
      }
      if (
        b.kind === 'bag' &&
        b.name === '置いた荷' &&
        b.hp > 0 &&
        b.items.length &&
        b.shaft === undefined
      ) {
        loads.add(b)
        continue
      }
      const home = b.house ? homes.find((h) => b.house === h.id) : undefined
      const face =
        (underground || grate) && b.kind === 'stone' && !cut.has(b.id) ? backing(p, b) : b
      const layer = fixed ? bg : p
      const inspect = import.meta.env.MODE === 'measure' && meter.props.has(b)
      const start = inspect ? geometry(layer) : 0
      const beforeFire = inspect ? air.count : 0
      const open = cut.has(home?.id ?? b.id)
      prop(layer, g, face, home, open, cut.has(b.id), cut)
      if (fixed && open && home && (b.kind === 'wall' || b.kind === 'window' || b.kind === 'stone'))
        prop(casters, g, face, home, false)
      if (fixed && open && monument(b)) prop(casters, g, face, home, false)
      if (inspect && geometry(layer) > start) {
        if (b.kind === 'door') {
          if (b.hp > 0) meter.gate = !!b.open
        } else if (b.kind !== 'torch' || air.count > beforeFire) meter.seen.add(b.id)
      }
    }
    if (rebuild && bg.hills) {
      raiseLand(bg, 0, soil.count)
      raiseLand(casters)
    }
    loads.draw(p)
    if (grate) {
      p.lamp(grate.x - 1, grate.y, 2, 0.87)
      p.lamp(grate.x + 4, grate.y - 7, 1.7, 0.7)
      p.lamp(grate.x + 16, grate.y - 11, 1.7, 0.65)
    }
    const position = c.motion?.sample(player, c.alpha) ?? player
    vision.z = p.hills ? height(position.x, position.y) : 0
    vision.sight.range = dayRange * outlook(g)
    vision.sight.arc = c.reveal ? 360 : 120 + (c.wider ?? 0) - narrowed(g.player)
    vision.update(
      g,
      position,
      c.now ?? t,
      mask.reach,
      (b) => ajar(g, b),
      spy?.id === player.peek ? spy : undefined,
    )
    // 遺体の炎も、近くの相手を照らす灯りとして数える。
    for (const a of g.actors) {
      if (a.hp > 0 || (!a.vigil && !a.pyre) || distance(a, eye) > radius) continue
      if (!c.reveal && !vision.glows(a)) continue
      const from = p.count
      wakefire(p, g, a)
      if (p.hills) raiseFaces(p, from)
    }
    vision.illuminate(p.lamps, p.hues, p.used)
    air.cover = { homes, visible, player, cut, over: air }
    const actorStart = p.count
    for (const a of g.actors) {
      // 画面外から始まる降下の影と終点も残す。
      const approach = a.combat?.dash ?? 0
      if (distance(a, eye) > radius + approach + (a.z ?? 0) * 1.44) continue
      const u = a.x - c.x,
        v = a.y - c.y
      if (
        Math.abs(u * p.cos - v * p.sin) * p.k > 435 + approach * p.k ||
        Math.abs(u * p.sin + v * p.cos) * p.k > 460 + ((a.z ?? 0) * 1.44 + approach) * p.k
      )
        continue
      const at = c.motion?.sample(a, c.alpha) ?? a
      // 麦の向こうの相手は、葉の揺れる近さになるまで姿が見えない。
      const veiledBy = !c.reveal && a.hp > 0 && !a.z && concealed(g, a)
      const fade = c.reveal ? 1 : veiledBy ? 0 : vision.fade(g, a, at)
      if (!c.reveal && fade < 1 && isThreat(a) && vision.presence(at, a.floor))
        presence(air, vision, at, 1 - fade)
      if (fade <= 0) continue
      const before = import.meta.env.MODE === 'measure' ? geometry(p) : 0
      const start = p.count
      figure(p, g, a, c.blood !== false, at, 0, undefined, fade)
      if (p.hills) raiseFaces(p, start)
      if (import.meta.env.MODE === 'measure' && geometry(p) > before) meter.seen.add(a.id)
    }
    for (let i = 0; i < soil.wicks.length; i += 3) {
      const wx = soil.wicks[i]!,
        wy = soil.wicks[i + 1]!,
        wz = soil.wicks[i + 2]!
      air.flame(wx, wy, wz, 0.17, 0.23, mat.wick, Math.floor(t * 7 + i * 1.7) % 12)
      // 一本ずつの光は弱い。近くの塊だけが足元の蝋を照らす。
      if (i % 4 === 0 && Math.abs(wx - eye.x) < 8 && Math.abs(wy - eye.y) < 8)
        p.lamp(wx, wy, wz + 0.15, 0.34, false, undefined, 2.6)
    }
    // 遺体と音の鳴る物は、伏せた死者と同じ条件で見え隠れさせる。
    for (const b of visible) {
      if (b.name === '大蝋燭' || b.name === '炉の煙突') {
        const from = p.count
        if (b.name === '大蝋燭') vigil(p, b)
        else if (!knows(g, 'end-furnace')) plume(p, b)
        if (p.hills) raiseFaces(p, from)
      }
      const drowned = sunken(g, b)
      if (drowned && distance(drowned, eye) < radius) {
        const body = floating(b, drowned)
        const fade = c.reveal ? 1 : vision.fade(g, body)
        const from = p.count
        if (fade > 0) {
          p.ground(drowned.x, drowned.y, 0.03, 2.3, 1.5, 0x15130f, mat.leaf, body.angle)
          figure(p, g, body, false, body, 0, undefined, fade)
        }
        if (p.hills) raiseFaces(p, from)
      }
      if (!remnant(b) || !b.hp || distance(b, eye) > radius) continue
      const fade = c.reveal ? 1 : vision.fade(g, likely(b), b)
      if (fade <= 0) continue
      const from = p.count
      if (b.kind === 'alarm') alarm(p, g, b, fade)
      else lying(p, g, b, fade)
      if (p.hills) raiseFaces(p, from)
    }
    const phantom = c.reveal ? undefined : phantoms.update(g, vision, c.now ?? t)
    if (phantom) {
      const start = p.count
      figure(p, g, phantom.body, false, phantom.body, 0, undefined, phantom.fade * 0.85)
      if (p.hills) raiseFaces(p, start)
    }
    const actorEnd = p.count
    const rider = ride ? freight(p, g, ride, feet(p, position.x, position.y)) : undefined
    if (p.hills && p.count > actorEnd) raiseFaces(p, actorEnd)
    const wetStart = p.count
    p.append(waves)
    p.append(water)
    const wetEnd = p.count
    const heroStart = p.count
    const heroBody = p.volumes.count
    const pitch =
      c.aim && player.guard && (c.aim.z || (p.hills && missile(player)))
        ? aimPitch(g, player, c.aim)
        : 0
    if (bed) asleep(p, g, bed, bed.house ? homes.find((h) => bed.house === h.id) : undefined)
    else figure(p, g, player, c.blood !== false, position, pitch, rider)
    const heroEnd = p.count
    missiles(p, g, c)
    if (c.aim && player.guard) sight(p, g, c.aim)
    if (c.focus && c.focus.id !== player.ride) mark(p, focusPoint(c.focus))
    for (const roof of c.risk ?? []) if (roof.hp && !roof.falls) fallWarning(p, roof)
    if (c.preview) {
      const b = c.preview,
        color = b.open ? 0x7f8b6a : 0x8a3a26
      p.ground(b.x, b.y, 0.148, b.w, b.h, color)
      for (const s of [-1, 1])
        for (const d of [-1, 1])
          p.box(b.x + (s * b.w) / 2, b.y + (d * b.h) / 2, 0, 0.071, 0.071, 0.48, color)
    }
    const marks = fragments(p, g, c, cut, homes, visible)
    weather(air, g, c, homes, visible, marks, cut)
    if (p.hills) {
      raiseLand(p, actorStart, wetStart - actorStart + river)
      raiseLand(air)
    }
    order.arrange(air)
    const light = atmosphere(g)
    mask.update(g, p.lamps, p.hues, p.used, rebuild)
    if (import.meta.env.MODE === 'measure') meter.prepare.push(performance.now() - meter.start)
    const hurt = Math.max(0, Math.min(1, (45 - player.hp) / 45))
    const chill = Math.max(0, Math.min(1, (player.cold - 45) / 55))
    draw({
      camera: c,
      batch: p,
      wet: [wetStart, wetEnd],
      traced: p.warnings ? [actorStart, wetStart] : [0, 0],
      hero: [heroStart, heroBody, heroEnd],
      air,
      background: rebuild ? { batch: bg, casters, anchor: origin } : undefined,
      slant: lean,
      sun: light.sun,
      sky: light.sky,
      fogColor: light.fogColor,
      fog: light.fog,
      night: light.night,
      lamps: p.lamps,
      hues: p.hues,
      lampCount: p.used,
      reach: mask.reach,
      lampsMoved: mask.dirty,
      vision,
      indoors: !!current || player.floor < 0,
      wind,
      bank,
      mood: [
        c.bright ?? 1,
        0.9 - hurt * 0.55 - chill * 0.2,
        hurt,
        Math.max(c.dread ?? 0, ((g.player.dread ?? 0) - 40) / 60),
      ],
      pulse: [
        0.75 + 0.25 * Math.sin(t * (3.2 + hurt * 3)),
        chill * 0.8,
        c.flash === false ? 0 : 1,
        t,
      ],
      blend: c.blend ?? 0,
      // 寝具は上掛けや枕と重なる。隠れた体を示す格子まで毛布の上には出さない。
      outline: !bed,
      time: t,
    })
  }
  return Object.assign(render, { vision })
}

// 選んだ物の四隅だけに、細い印を付ける。
function mark(p: Paint, b: Pick<Prop, 'x' | 'y' | 'w' | 'h'>) {
  const thin = Math.max(0.05, 1.4 / p.k)
  const w = b.w / 2 + 0.16,
    h = b.h / 2 + 0.16
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      const l = Math.min(0.3, w * 0.8),
        m = Math.min(0.3, h * 0.8)
      p.ground(b.x + s * (w - l / 2), b.y + d * h, 0.121, l, thin, 0x9a8f74, mat.warning)
      p.ground(b.x + s * w, b.y + d * (h - m / 2), 0.121, thin, m, 0x9a8f74, mat.warning)
    }
}
