import { cutEntrance } from './headworks'
import { hidesGable } from './gable'
import { hidesCrown } from './battlement'
import { jet, cutWell } from './cistern'
import { height, pitch as aimPitch, scarp, lowland } from '../world/elevation'
import { terrainVersion } from '../world/version'
import { Ranks } from './ranks'
import { raiseLand, raiseFaces } from './elevation'
import { trim } from './horizon'
import { cutHut } from './cut'
import { Loads } from './goods'
import { AirOrder } from './air'
import { fragments } from './impacts'
import { windPhase } from '../game/sky'
import { isPatch } from '../world/masonry'
import { geometry, meter } from '../../e2e/meter'
import { inlets } from './inlets'
import { backing } from './arch'
import { cellars } from './cellars'
import { foundry, exposeVent } from './furnace'
import { roost } from './roost'
import { huntSigns } from './hunt'
import { missiles } from './missiles'
import { type Game, type Pos, distance } from '../game/model'
import { buildings, prepare } from '../world/district'
import { visibleProps, inside, barrier, sceneryRevision, focusPoint } from '../world/space'
import { Batch, margin, pipeline } from './batch'
import { Paint, type Camera, sparse } from './paint'
import { building, land } from './country'
import { sight, missile } from './aim'
import { sleepingBed } from '../game/bedding'
import { asleep } from './bedding'
import { feet, figure } from './figures'
import { Occlusion, sun } from './lighting'
import { freight } from './freight'
import { fallWarning, prop, prune } from './props'
import { cutGutter, weather } from './weather'
import { mat } from './palette'
import { cloister, hidesChapel, obscures, vault } from './church'

const staticPart = (b: Game['props'][number]) =>
  b.id.startsWith('cellar-') ||
  b.id.startsWith('roost-') ||
  b.id.startsWith('yard-') ||
  b.kind === 'wall' ||
  b.kind === 'window' ||
  b.kind === 'stone' ||
  b.kind === 'tree' ||
  b.kind === 'apple' ||
  b.kind === 'door' ||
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
  const side = Math.floor(96 / c.k)
  return {
    x: Math.round(center.x / side) * side,
    y: Math.round(center.y / side) * side,
    floor: player.floor,
  }
}

export function createScene(gl: WebGL2RenderingContext) {
  const render = pipeline(gl)
  return Object.assign(compose(render), { redisplay: render.redisplay })
}

type Draw = (...args: Parameters<ReturnType<typeof pipeline>>) => void
export function compose(draw: Draw, limitBackground = trim) {
  const p = new Paint(true),
    over = new Paint(),
    air = new Paint()
  p.air = air
  const ranks = new Ranks()
  const loads = new Loads()
  const order = new AirOrder()
  const mask = new Occlusion()
  const bg = new Paint(true),
    waves = new Paint()
  // 草地、街道、川面は1 mごとの同じ原点を使う。枝や屋根だけが
  // 視線に入ったときは、直前の地面を傾斜補正の済んだ状態で写す。
  const soil = new Paint()
  soil.waterFaces = waves
  let groundKey = '',
    river = 0
  const water = new Batch()
  bg.waterFaces = waves
  p.waterFaces = water
  let world: Game | undefined
  let key = ''
  return (g: Game, c: Camera) => {
    const t = (g.tick + c.alpha) / 30
    p.start(c, t, g)
    air.start(c, t)
    water.count = 0
    const player = g.player,
      eye = { x: c.x, y: c.y, floor: player.floor }
    const radius = c.k === 12 ? 46 : c.k === 16 ? 36 : 27
    p.hills =
      g.generatorVersion >= terrainVersion && !player.floor && !lowland(c.x, c.y, radius + 18)
    p.datum = p.hills ? height(c.x, c.y) : 0
    const origin = backgroundOrigin(c, player)
    prepare(g, origin, radius + 20)
    const homes = buildings(g, origin, radius + 20)
    const visible = visibleProps(g, origin, radius + 12)
    const current = inside(g, player)
    const ride = player.ride
      ? visible.find((b) => b.id === player.ride && (b.kind === 'cart' || b.kind === 'boat'))
      : undefined
    const vehicle =
      ride ??
      visible.find(
        (b) =>
          (b.kind === 'cart' || b.kind === 'boat') &&
          distance(b, player) <= 1.8 &&
          !barrier(g, player, b, 'sight'),
      )
    // 足元だけでは、手を伸ばした先の荷や杭が手前の軒に隠れる。
    const target =
      c.focus && !c.focus.house && c.focus.id !== ride?.id ? focusPoint(c.focus) : undefined
    // 裏庭と壁の隙間は0.5m。戸前から薪を見るときは建物の裏側まで開かない。
    const fuel = target?.id.endsWith('-fuel')
    // 薪置き、製材所裏と坑口では、手前の家の屋根を退けても資材が奥の外壁に隠れる。
    const stock =
      target &&
      (fuel || target.kind === 'scrap' || (target.kind === 'log' && target.name !== '流木'))
        ? target
        : undefined
    const cut = new Set<string>()
    if (!current) cutHut(g, p, cut)
    // 視線の通る構えだけを対象にする。壁越しの敵に反応して木を透かさない。
    const attackers = g.actors.filter(
      (a) =>
        a.hp &&
        (a.windup || a.combat?.dash || a.combat?.stare) &&
        !a.z &&
        distance(a, player) <= 12 &&
        !barrier(g, player, a, 'sight'),
    )
    // 住民の札とその西隣の作業場まで見通せる所では、間に来る自宅の軒と外壁を退ける。
    const sign = visible.find(
      (b) =>
        b.kind === 'sign' &&
        b.house &&
        b.id.endsWith('-resident-note') &&
        distance(player, b) <= 4 &&
        !barrier(g, player, b, 'sight'),
    )
    const stall = sign ? { x: sign.x - 0.48, y: sign.y, floor: sign.floor } : undefined
    // 門の内側で閂を動かす間、操作位置にかぶさる扉だけを下げる。
    const latch = visible.find(
      (b) =>
        b.kind === 'facility' &&
        b.name === '城門' &&
        distance(b, player) < 2 &&
        !barrier(g, player, b, 'sight'),
    )
    const lift = visible.find(
      (b) =>
        b.name === '巻き上げ場' &&
        b.floor === 0 &&
        distance(b, player) <= 2 &&
        !barrier(g, player, b, 'sight'),
    )
    exposeVent(p, player, visible, cut)

    const arcade = visible.find((b) => b.name === '回廊の屋根')
    if (arcade && obscures(p, player, arcade, 4)) cut.add(arcade.id)
    const grate = visible.find((b) => b.name === '鉄格子')
    for (const h of homes) {
      // 視線を遮る家だけ、屋根を退けて手前の腰壁を残す。
      const open =
        h === current ||
        (stall && sign?.house === h.id && obscures(p, stall, h, 6, 1)) ||
        // 回廊に入っても隣棟の軒で足元が隠れる。通路の中央が見えるまで手前の屋根を退ける。
        (arcade &&
          cut.has(arcade.id) &&
          ((h.name === '施療棟' && obscures(p, arcade, h, 7)) ||
            (h.name === '教会' && hidesChapel(p, arcade, h)))) ||
        (h.name === '教会' && hidesChapel(p, player, h)) ||
        // 水輪と堰の間で、壁の外へ張り出した粉屋の軒にも視線が当たる。
        (h.id === 'D-h6' &&
          !player.floor &&
          obscures(p, player, { ...h, w: h.w + 2.4, h: h.h + 2.4 }, 8)) ||
        (!h.floor &&
          (obscures(p, player, h, 6) ||
            (vehicle && obscures(p, vehicle, h, 6, 0.77)) ||
            (target && obscures(p, target, h, 6, fuel ? 0.32 : 0.77)) ||
            (lift && obscures(p, lift, h, 7, 1.24))))
      if (open) cut.add(h.id)
      else if (
        (h.name === '門楼' || h.name === '塔') &&
        (hidesCrown(p, player, h) ||
          (stall && hidesCrown(p, stall, h, 1.25)) ||
          (vehicle && hidesCrown(p, vehicle, h, 0.85)) ||
          attackers.some((a) => hidesCrown(p, a, h)))
      )
        cut.add('crown/' + h.id)
      else if (
        h.id.startsWith('E-') &&
        (h.name === '家屋' || h.name === '店' || h.name === '倉庫') &&
        (hidesGable(p, player, h) || attackers.some((a) => hidesGable(p, a, h, 0.52)))
      )
        cut.add('crown/' + h.id)
    }
    const cot = sleepingBed(g)
    const bed =
      cot && visible.includes(cot) && (!cot.house || cot.floor || cut.has(cot.house))
        ? cot
        : undefined
    // 眠っている間は元の立ち位置から離れた枕と足元も見えるようにする。
    let figures: readonly Pos[] = attackers
    // 走り出した軍馬と人の間で、どちらの姿にも重ならない枝が予告の帯を隠す。
    // 戸越しや横を通り過ぎるだけの個体では木の輪郭を変えない。
    const charge = attackers.find((a) => a.name === '首のない軍馬' && a.combat?.dash)
    if (charge?.combat?.dash) {
      const u = Math.cos(charge.angle),
        v = Math.sin(charge.angle)
      const dx = player.x - charge.x,
        dy = player.y - charge.y
      const along = dx * u + dy * v
      if (along > 0 && along <= charge.combat.dash + 0.6 && Math.abs(dx * v - dy * u) < 1.2) {
        figures = [
          ...attackers,
          { x: charge.x + u * along * 0.5, y: charge.y + v * along * 0.5, floor: charge.floor },
        ]
      }
    }
    if (bed) {
      const { x: bx, y: by, w, h, floor } = bed
      const dx = w > h ? w * 0.35 : 0
      const dy = w > h ? 0 : h * 0.35
      figures = [...figures, { x: bx - dx, y: by - dy, floor }, { x: bx + dx, y: by + dy, floor }]
    }
    // 納骨堂や搬入口には家屋の指定がない。視線に入った壁・柱だけを低くする。
    for (const b of visible) {
      if (
        scarp(b) &&
        (obscures(p, player, b, b.stage! * 0.015 + 0.8) ||
          attackers.some((a) => obscures(p, a, b, b.stage! * 0.015 + 0.8)))
      )
        cut.add(b.id)
      if (
        b.kind === 'door' &&
        b.name === '城門' &&
        (obscures(p, player, b, 4) ||
          (latch && obscures(p, latch, b, 4, 0.85)) ||
          (vehicle && obscures(p, vehicle, b, 4, 0.77)))
      ) {
        cut.add(b.id)
        cut.add('roost-B-threshold')
      }
      // 屋外から軒の裏を歩く場合には、奥側の壁も人の前に来る。
      if (
        b.house &&
        b.house !== current?.id &&
        cut.has(b.house) &&
        (b.kind === 'door' || b.kind === 'wall' || b.kind === 'stone' || b.kind === 'window') &&
        (obscures(p, player, b, 4, 0.31) ||
          (stock && obscures(p, stock, b, 4, 0.74)) ||
          (stall && b.house === sign?.house && obscures(p, stall, b, 4, 1)) ||
          (vehicle && obscures(p, vehicle, b, 4, 0.77)) ||
          (lift && obscures(p, lift, b, 4, 1)) ||
          attackers.some((a) => obscures(p, a, b, 4)))
      )
        cut.add(b.id)
      if (
        (b.kind === 'tree' || b.kind === 'apple') &&
        (prune(p, player, b) || figures.some((a) => prune(p, a, b)))
      )
        cut.add(b.id)
      if (
        b.kind === 'well' &&
        b.name === '井戸' &&
        (cutWell(p, b, player) || attackers.some((a) => cutWell(p, b, a)))
      )
        cut.add(b.id)
      // 旧裏口が開いたら、手の届く位置から室内への抜け道を見通せる。
      if (
        !b.hp &&
        b.house &&
        isPatch(b) &&
        distance(player, b) <= 1.8 &&
        !barrier(g, player, b, 'sight')
      )
        cut.add(b.house)
      if (b.kind === 'stairs' && !b.floor && b.hp)
        cutEntrance(p, b, player, attackers, cut, vehicle)
      if (b.kind === 'roof' || b.kind === 'post') {
        // 町の軒は石像の翼が高さ4.62 mまで張り出す。柱の陰の手元も残す。
        if ((b.name === '軒柱' || b.id.startsWith('roost-E')) && !b.floor) {
          const length = b.kind === 'post' ? 4.7 : 6.8
          if (
            obscures(p, player, b, length, 0.57) ||
            (target && obscures(p, target, b, length, 0.77))
          )
            cut.add(b.id)
        } else if (
          b.id.startsWith('roost-') &&
          (obscures(p, player, b, 3) ||
            (target && c.focus?.id === 'B-cellar-6' && obscures(p, target, b, 3.9, 0.64)))
        )
          cut.add(b.id)
      }
      if (
        !b.house &&
        (b.kind === 'stone' ||
          (b.floor < 0 && b.kind === 'post') ||
          b.kind === 'door' ||
          b.name === '街道の庇' ||
          b.name === '回廊の柱') &&
        (b.floor ||
          b.name === '石壁' ||
          b.id === 'D-wreck' ||
          b.id === 'D-lane-weir' ||
          b.id.startsWith('D-churchyard-') ||
          b.id.startsWith('D-toll-') ||
          b.id.startsWith('road-') ||
          b.name === '搬入口の板戸' ||
          b.name === '回廊の柱') &&
        (obscures(p, player, b, 4) ||
          (vehicle && b.name === '石壁' && obscures(p, vehicle, b, 4, 0.77)))
      )
        cut.add(b.id)
    }
    const day = player.floor ? 0 : sun(g.time)
    const wind = player.floor ? 0 : windPhase(g.time)
    const bank = Math.floor(wind * 50) / 50
    let state = [
      origin.x,
      origin.y,
      origin.floor,
      c.angle,
      c.k,
      sparse(c),
      p.hills,
      g.weather,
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
      if (import.meta.env.MODE === 'measure') meter.gate = undefined
      key = state
      const basis = { ...c, x: origin.x, y: origin.y }
      bg.start(basis, t)
      bg.datum = p.hills ? height(origin.x, origin.y) : 0
      bg.hills = p.hills
      const ground = [
        origin.x,
        origin.y,
        player.floor,
        c.angle,
        c.k,
        sparse(c),
        p.hills,
        sceneryRevision(g),
        ...homes.map((h) => h.id),
      ].join('/')
      if (world !== g || groundKey !== ground) {
        groundKey = ground
        world = g
        soil.start(basis, t)
        soil.hills = p.hills
        waves.start(basis, t)
        land(soil, g, basis, homes, waves)
        if (p.hills) {
          raiseLand(soil)
          raiseLand(waves)
        }
        river = waves.count
      }
      // 井戸や水車の水はこの後に足す。古い水面を重ねない。
      waves.count = river
      bg.append(soil)
      inlets(bg, g, basis)
      huntSigns(bg, visible)
      if (grate) vault(bg, grate, visible, cut)
      if (arcade) cloister(bg, arcade, cut.has(arcade.id))
      for (const h of homes)
        building(
          bg,
          h,
          cut.has(h.id),
          g.weather === '雨',
          g.generatorVersion,
          cut.has('crown/' + h.id),
        )
    }
    foundry(p, g, visible, c.focus)
    const cellarLight =
      player.floor < 0 && g.generatorVersion >= 5
        ? cellars(bg, p, visible, cut, rebuild)
        : undefined
    for (const b of visible) {
      if (b === ride) continue
      if (cellarLight && b.id.startsWith('cellar-') && b.kind !== 'door') continue
      if (b.name === '坑道の遮蔽板') continue
      if (b.id.startsWith('roost-')) {
        if (rebuild) roost(bg, b, cut.has(b.id) || !!b.falls)
        if (b.hp && b.falls) fallWarning(p, b)
        continue
      }
      if (b === arcade || (b.id.startsWith('hunt-') && (b.kind === 'sign' || b.kind === 'stone')))
        continue
      if (b.kind === 'well' && b.name === '湧水' && b.hp > 0) jet(p, b)
      // 視線にかかった木の枝は、移動に沿って人物の前だけを透かす。
      const fixed = staticPart(b) && !((b.kind === 'apple' || b.kind === 'tree') && cut.has(b.id))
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
      if (b.kind === 'facility' && b.name.endsWith('雨樋') && cutGutter(p, b, player, homes, cut))
        cut.add(b.id)
      const home = b.house ? homes.find((h) => b.house === h.id) : undefined
      const face =
        (cellarLight || grate) && b.kind === 'stone' && !cut.has(b.id) ? backing(p, b) : b
      const layer = fixed ? bg : p
      const inspect = import.meta.env.MODE === 'measure' && meter.props.has(b)
      const start = inspect ? geometry(layer) : 0
      const beforeFire = inspect ? air.count : 0
      prop(
        layer,
        g,
        face,
        home,
        cut.has(home?.id ?? b.id),
        cut.has(b.id),
        cut,
        b.kind === 'tree' || b.kind === 'apple' ? figures : attackers,
      )
      if (inspect && geometry(layer) > start) {
        if (b.kind === 'door') {
          if (b.hp > 0) meter.gate = !!b.open
        } else if (b.kind !== 'torch' || air.count > beforeFire) meter.seen.add(b.id)
      }
    }
    if (rebuild) {
      if (bg.hills) raiseLand(bg, 0, soil.count)
      limitBackground(bg, origin.x, origin.y, margin)
    }
    loads.draw(p)
    if (grate) {
      p.lamp(grate.x - 1, grate.y, 2, 0.87)
      p.lamp(grate.x + 4, grate.y - 7, 1.7, 0.7)
      p.lamp(grate.x + 16, grate.y - 11, 1.7, 0.65)
    }
    over.count = 0
    p.cover = { homes, visible, player, cut, over }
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
      // 塔の上や軒に止まった個体を室内の住人として隠さない。
      const home = a.z ? undefined : inside(g, a)
      if (home && home !== current && barrier(g, player, a, 'sight')) continue
      const before = import.meta.env.MODE === 'measure' ? geometry(p) : 0
      ranks.draw(p, g, a, c.blood !== false, c.motion?.sample(a, c.alpha))
      if (import.meta.env.MODE === 'measure' && geometry(p) > before) meter.seen.add(a.id)
    }
    const actorEnd = p.count
    const position = c.motion?.sample(player, c.alpha) ?? player
    const rider = ride ? freight(p, g, ride, feet(p, position.x, position.y)) : undefined
    if (p.hills && p.count > actorEnd) raiseFaces(p, actorEnd)
    const wetStart = p.count
    p.append(waves)
    p.append(water)
    const wetEnd = p.count
    const heroStart = p.count
    if (p.planes) p.planes.held = p.planes.count
    const pitch =
      c.aim && player.guard && (c.aim.z || (p.hills && missile(player)))
        ? aimPitch(g, player, c.aim)
        : 0
    if (bed) asleep(p, g, bed, bed.house ? homes.find((h) => bed.house === h.id) : undefined)
    else figure(p, g, player, c.blood !== false, position, pitch, rider)
    const heroEnd = p.count
    missiles(p, g, c)
    if (c.aim && player.guard) sight(p, g, c.aim)
    if (c.focus && c.focus.id !== player.ride) {
      const b = focusPoint(c.focus)
      p.ground(b.x, b.y, 0.121, b.w + 0.68, b.h + 0.68, 0xffdf8d, mat.ring)
    }
    for (const roof of c.risk ?? []) if (roof.hp && !roof.falls) fallWarning(p, roof)
    if (c.preview) {
      const b = c.preview,
        color = b.open ? 0x8dfdd3 : 0xec6539
      p.ground(b.x, b.y, 0.148, b.w, b.h, color)
      for (const s of [-1, 1])
        for (const d of [-1, 1])
          p.box(b.x + (s * b.w) / 2, b.y + (d * b.h) / 2, 0, 0.071, 0.071, 0.48, color)
    }
    const marks = fragments(p, g, c, cut, homes, visible)
    const opaque = p.count
    p.append(over)
    weather(air, g, c, homes, visible, marks, cut)
    if (p.hills) {
      raiseLand(p, actorStart, wetStart - actorStart + river)
      raiseLand(air)
    }
    order.arrange(air)
    p.append(air)
    const sunset = 4 * day * (1 - day),
      gray = g.weather === '雨' ? 0.75 : g.weather === '霧' ? 0.84 : 1
    const ambient = [
      0.28 + (1 - day) * 0.084 + day * gray * 0.77 + sunset * 0.24,
      0.35 + (1 - day) * 0.096 + day * gray * 0.64,
      0.48 + (1 - day) * 0.116 + day * gray * 0.41 - sunset * 0.14,
    ]
    if (grate) {
      ambient[0] = 0.55
      ambient[1] = 0.65
      ambient[2] = 0.69
    }
    mask.update(g, p.lamps, p.used, rebuild)
    if (import.meta.env.MODE === 'measure') meter.prepare.push(performance.now() - meter.start)
    draw(
      p,
      opaque,
      c,
      cellarLight ?? ambient,
      g.weather === '霧' && !player.floor ? 0.038 : 0.002,
      p.lamps,
      t,
      rebuild ? bg : undefined,
      heroStart,
      heroEnd,
      wind,
      bank,
      mask,
      (1 - day) * (g.weather === '雨' ? 0 : g.weather === '霧' ? 0.72 : 1),
      wetStart,
      wetEnd,
      player.floor || day === 1
        ? undefined
        : {
            start: actorStart,
            end: actorEnd,
            strength: (1 - day) * (g.weather === '雨' ? 0.86 : 1),
          },
      // 寝具は上掛けや枕と重なる。隠れた体を示す格子まで毛布の上には出さない。
      !bed,
      position,
      origin,
    )
  }
}
