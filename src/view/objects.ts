import { heave } from './breeze.ts'
import { clamp } from '../core/math.ts'
import { chance } from '../art/grain.ts'
import { sillFrame, type Scuffs } from '../render/scuffs.ts'
import type { Thing } from '../render/stage.ts'
import { brittle } from '../sim/data/brittle.ts'
import { itemOf } from '../sim/data/items.ts'
import { foeOf } from '../sim/data/foes.ts'
import { clinging } from '../sim/foes/small.ts'
import {
  boardHard,
  doorState,
  middle,
  opened,
  outward,
  swingClear,
  swingMost,
} from '../sim/doors.ts'
import type { Game } from '../sim/game.ts'
import type { Offer } from '../sim/offers.ts'
import { turnOf } from '../sim/pick.ts'
import { across, shadeDoor } from '../sim/shade.ts'
import { plans } from '../sim/works.ts'
import { isDead } from '../sim/data/foes.ts'
import { isNight, rate, type Built } from '../sim/state.ts'
import { dropping, falling, landed, start, under, type Collapse } from '../world/collapse.ts'
import { begun, done, fling, pose, strikes, type Fall } from '../world/fall.ts'
import { layerOf, type Pulse } from '../world/pulse.ts'
import { collapses, wreckOf } from '../world/regions/collapses.ts'
import { falls } from '../world/regions/falls.ts'
import { pulses } from '../world/regions/pulses.ts'
import { chip } from '../world/regions/marsh/land.ts'
import { wheel } from '../world/regions/village/mill.ts'
import type { Door, Pos } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import { stays, strands } from './stays.ts'

// 戸、荷車、落とした物、作物、焼き付けずに毎コマ置く部品を並べる。
type Sees = (p: Pos) => boolean
const far = 21
// 風に揺れるだけの物。鼓動での持ち上がりは2画素ほどなので、あってもよい。
const drifts = (p: Pulse) =>
  !!p.sway &&
  p.parts.length === 1 &&
  !(p.tilt || p.roll || p.twist || p.swell) &&
  (p.lift ?? 0) < 0.1
// 汲むたびに強く引かれ、手が離れても吊り元を中心にしばらく振れる。
function swingBell(g: Game, tick: number) {
  const at = g.flag('bellAt'),
    t = (tick - at) / rate
  if (!at || t < 0 || t > 6) return 0
  return 0.18 * (g.flag('tapDrawn') - 1) * Math.sin(t * 3.6) * Math.exp(-0.7 * t)
}

function pump(g: Game, out: Thing[], tick: number, beat: number) {
  const h = g.state.hero,
    swell = clamp(beat, 0, 1),
    // 家の中では屋根ごと切って見せるので、外の物を出さない。
    inside = !h.layer && !!g.site.room(h)
  if (inside) return
  for (const p of pulses) {
    const layer = layerOf(g.site, p)
    if (layer !== h.layer || Math.hypot(p.x - h.x, p.y - h.y) > (p.near ?? 40)) continue
    if (!g.site.shown(p)) continue
    const at = p.base ?? p,
      q =
        p.wait === undefined
          ? p.late
            ? 1 - swell
            : swell
          : clamp(1.4 - Math.abs((tick - g.state.beat.last) / rate - p.wait) / 0.22, 0, 1),
      big = layer ? 1 : heave(tick / rate, g.state.weather.wind, p.x, p.y),
      [sx, sy] = p.sway ?? [0, 0],
      sway = [sx * big, sy * big] as const
    const { hang = 0 } = p,
      turn = p.turn + (p.twist ?? 0) * q,
      tilt =
        (p.tilt ?? 0) * q +
        sway[0] * Math.sin(tick * 0.043 + turn) +
        (p.parts[0] === 'towerBell' ? swingBell(g, tick) : 0),
      roll = (p.roll ?? 0) * q + sway[1] * Math.sin(tick * 0.031 + 1 + turn),
      lean = Math.sin(tilt) * Math.cos(roll),
      side = Math.sin(roll)
    out.push({
      part: p.parts[Math.round(q * (p.parts.length - 1))]!,
      ...(p.parts.length > 1 && { until: p.parts[0]! }),
      x: p.x - hang * (Math.cos(turn) * lean + Math.sin(turn) * side),
      y: p.y - hang * (Math.sin(turn) * lean - Math.cos(turn) * side),
      z:
        (p.z ?? g.space.ground(layer, at.x, at.y)) +
        (p.up ?? 0) +
        (p.lift ?? 0) * q -
        hang * Math.cos(tilt) * Math.cos(roll),
      turn,
      size: (p.size ?? 1) + (p.swell ?? 0) * q,
      tilt,
      roll,
      ...(drifts(p) && { sways: true }),
    })
  }
}
// 杭に引っ掛かった板切れが揺れ、最後の8コマで水面まで落ちる。
function flake(g: Game, out: Thing[], k: number) {
  if (g.flag('marshWalk')) return
  const age = g.flag('scene/marshChip')
  if (age < 0) return
  const t = Math.max(0, age - 1 + k),
    fall = clamp(1 + (t - chip.fall * rate) / 8),
    sway = Math.sin(t * 0.46) * 0.21 * (1 - fall)
  out.push({
    part: 'plank',
    x: chip.x + (chip.splash.x - chip.x) * fall,
    y: chip.y + (chip.splash.y - chip.y) * fall,
    z: chip.z + (chip.splash.z - chip.z) * fall ** 2,
    turn: 0.38 + 0.55 * fall,
    roll: Math.PI / 2 + sway + 1.6 * fall,
    tilt: -0.44 + sway + 1.2 * fall,
    size: 0.47,
  })
}
// 崩れて倒れる途中の部品。
function topple(g: Game, out: Thing[], k: number) {
  const h = g.state.hero
  if (h.layer) return
  for (const f of falls) {
    const from = g.flag(begun(f))
    if (!from || Math.hypot(f.x - h.x, f.y - h.y) > 60) continue
    const z = f.z ?? g.space.ground(0, f.x, f.y),
      t = g.tick + k - from
    stays(g, f, k, out)
    if (t >= strikes(f)) scatter(g, f, out, (t - strikes(f)) / rate)
    if (g.flag(done(f))) continue
    for (const p of f.pieces) {
      const at = pose(f, p, t),
        c = Math.cos(f.turn),
        s = Math.sin(f.turn)
      out.push({
        part: p.part,
        x: f.x + c * at.u - s * at.v,
        y: f.y + s * at.u + c * at.v,
        z: z + at.h,
        turn: f.turn,
        tilt: at.tilt,
      })
    }
    // 倒れた後の形は、地面の下に置いて先に読み込ませる。
    for (const part of new Set([
      ...f.rest,
      ...f.shards.map(([name]) => name),
      ...(f.stays ? strands : []),
    ]))
      out.push({ part, x: f.x, y: f.y, z: z - 90, turn: f.turn })
  }
}
// 飛び散った破片。止まった所の地面の傾きに合わせて寝かせる。
const settled = new WeakMap<Space, Map<Fall, readonly Thing[]>>()
function rests(space: Space, f: Fall) {
  const held = settled.get(space) ?? new Map<Fall, readonly Thing[]>()
  settled.set(space, held)
  const old = held.get(f)
  if (old) return old
  const c = Math.cos(f.turn),
    s = Math.sin(f.turn),
    list = f.shards.map(([part, u, v, way, size = 1]): Thing => {
      const x = f.x + c * u - s * v,
        y = f.y + s * u + c * v,
        turn = f.turn + way,
        [a, b] = [Math.cos(turn) * 0.8, Math.sin(turn) * 0.8],
        ground = (p: number, q: number) => space.ground(0, x + p, y + q),
        up = (ground(a, b) - ground(-a, -b)) / 1.6,
        side = (ground(-b, a) - ground(b, -a)) / 1.6
      return {
        part,
        x,
        y,
        z: ground(0, 0),
        turn,
        size,
        tilt: -Math.atan(up),
        roll: Math.atan(side),
      }
    })
  held.set(f, list)
  return list
}
function scatter(g: Game, f: Fall, out: Thing[], t: number) {
  const c = Math.cos(f.turn),
    s = Math.sin(f.turn)
  for (const [i, p] of rests(g.space, f).entries()) {
    const { u, v, h, spin } = fling(f, i, t)
    out.push(
      h > 0
        ? {
            ...p,
            x: p.x + c * u - s * v,
            y: p.y + s * u + c * v,
            z: p.z + h,
            tilt: p.tilt! + spin,
            turn: p.turn + spin * 0.4,
          }
        : p,
    )
  }
}
// 壊れて落ちる物と、その残骸。
function crumble(g: Game, out: Thing[], sees: Sees, k: number) {
  const h = g.state.hero
  for (const c of collapses(g.site)) {
    const d = Math.hypot(c.x - h.x, c.y - h.y)
    if (c.layer !== h.layer || d > 34) continue
    const from = g.flag(dropping(c))
    if (from || (c.on && g.flag(c.on)))
      tumble(g, c, from ? (g.tick + k - from) / rate : 0, out, sees)
    // 落ち始めてから読み込むと間に合わないので、近づいた時に地面の下へ置いておく。
    else if (d < 18)
      for (const part of new Set([...c.chunks.map((o) => o.part), ...(c.rest ?? [])]))
        out.push({ part, x: c.x, y: c.y, z: g.space.ground(h.layer, c.x, c.y) - 90, turn: 0 })
  }
  for (const w of g.state.wrecks)
    if (w.layer === h.layer && Math.hypot(w.x - h.x, w.y - h.y) < far)
      tumble(g, wreckOf(w), (g.tick + k - w.t) / rate, out, sees)
}
function tumble(g: Game, c: Collapse, t: number, out: Thing[], sees: Sees) {
  const layer = c.layer ?? 0,
    base = start(g.space, c),
    p = Math.cos(c.turn),
    q = Math.sin(c.turn)
  if (c.inside && !sees({ layer, x: c.x, y: c.y, z: g.state.hero.z })) return
  for (const o of c.chunks) {
    // 補間中に床へ届いても、背景の残骸が出るまでは動く部品を残す。
    if (o.fades && g.flag(landed(c))) continue
    const floor = under(g.space, c, o.to[0], o.to[1]).z,
      at = falling(o, base + o.from[2] - floor, t)
    out.push({
      part: o.part,
      x: c.x + p * at.u - q * at.v,
      y: c.y + q * at.u + p * at.v,
      z: floor + at.h,
      turn: c.turn + at.turn,
      tilt: at.tilt,
      roll: at.roll,
      size: o.size ?? 1,
    })
  }
}
// 選んだ戸の取っ手か、手が届いた灯りの芯だけに光を返す。
// 戸口の中心は動かないが、取っ手は蝶番を軸に戸板と一緒に動く。
export function glintAt(g: Game, o: Offer): Pos | undefined {
  const door = o.act === 'door' || o.act === 'peek'
  if (!door && o.act !== 'douse' && o.act !== 'kindle') return undefined
  const h = g.state.hero
  if (h.task || h.held || h.dead !== undefined || clinging(g)) return undefined
  if (door) {
    const d = g.doorOf.get(o.target)
    if (!d || d.kind !== 'door' || doorState(g, d).hp <= 0) return undefined
    const a = d.turn - opened(g, d) * swingMost
    return {
      layer: d.layer,
      x: d.x + Math.cos(a) * 0.86,
      y: d.y + Math.sin(a) * 0.86,
      z: d.z + 0.98,
    }
  }
  // 同じ台に蝋燭が何本あっても、選択肢を出した一本に合わせる。
  for (const i of g.glowsNear(h, 1.6)) {
    const l = g.site.glows[i]!
    if (l.item === Number(o.target) && l.x === o.p.x && l.y === o.p.y) return l
  }
  return undefined
}
export function objects(
  g: Game,
  out: Thing[],
  sees: Sees,
  k: number,
  beat = 0,
  knocks?: ReadonlyMap<string, number>,
  scuffs?: Scuffs,
) {
  const { state, site, space } = g,
    h = state.hero,
    night = isNight(state)
  out.length = 0
  const close = (p: Pos, r = far) => p.layer === h.layer && Math.hypot(p.x - h.x, p.y - h.y) < r
  for (const d of site.doors) {
    if (!close(d) || !site.shown(d)) continue
    const s = doorState(g, d),
      swing = opened(g, d),
      a = swing * swingMost
    if (
      scuffs &&
      d.kind === 'door' &&
      !s.boards &&
      (s.hp <= 0 || swing >= swingClear) &&
      close(d, 8)
    )
      scuffs.put(
        sillFrame,
        { ...middle(d), turn: d.turn },
        {
          size: d.w,
          flip: false,
          tint: [0.76, 0.52, 0.31],
          alpha: 0.8,
          rim: 0,
          far: 7,
        },
      )
    const passer = state.shade
    if (passer && passer.kind !== 'stand' && d === shadeDoor(g)) {
      // 閉じた窓の内側に灯りが点き、その前を影が通る。
      const m = middle(d),
        at = across(passer, g.tick + k)
      out.push({
        part: Math.abs(at) > 1 ? 'windowPane' : `windowShade${Math.round((at + 1) * 3)}`,
        x: m.x,
        y: m.y,
        z: d.z,
        turn: d.turn,
        size: d.h,
        lit: true,
      })
      continue
    }
    // 中に灯りのある家は、夜になると閉じた窓が内から明るむ。中へ入れば、ただの鎧戸に見える。
    if (
      d.kind === 'window' &&
      d.house?.item.lit &&
      night &&
      !s.open &&
      s.hp > 0 &&
      !s.boards &&
      site.room({ ...h, z: h.z + 0.3 })?.house !== d.house
    ) {
      const m = middle(d)
      // 薬師が実際に窓のそばを通る時だけ、同じ階の窓に影が差す。
      const f = state.folk.liese
      let part = 'windowPane'
      if (
        d.house.item.part === 'physic' &&
        f.alive &&
        !f.layer &&
        Math.abs(f.z + 1 - d.z) < 0.6 &&
        Math.hypot(f.x - m.x, f.y - m.y) < 3 &&
        site.room({ ...f, z: f.z + 0.2 })?.house === d.house
      ) {
        const offset = ((f.x - m.x) * Math.cos(d.turn) + (f.y - m.y) * Math.sin(d.turn)) / d.w
        if (Math.abs(offset) < 1) part = `windowShade${Math.round((offset + 1) * 3)}`
      }
      out.push({ part, x: m.x, y: m.y, z: d.z, turn: d.turn, size: d.h, lit: true })
      continue
    }
    const stage = wear(d, s.hp),
      left = state.flags[`board/${d.id}`],
      at = knocks?.get(d.id),
      t = at === undefined ? 0 : g.tick + k - at,
      shake = at === undefined ? 0 : Math.cos(t * 1.43) * 0.1 * clamp(1 - t / 9) ** 2
    if (s.hp > 0 || stage) {
      out.push({
        part: stage ? d.part + stage : d.part,
        ...(stage && { until: stage > 1 ? d.part + (stage - 1) : d.part }),
        x: d.x,
        y: d.y,
        z: d.z,
        turn: d.turn - a + shake / d.w,
        roll: stage > 1 && stage < 4 ? 0.03 : 0,
        size: 1,
      })
    }
    if (s.boards > 0) {
      const c = Math.cos(d.turn),
        q = Math.sin(d.turn)
      for (let i = 0; i < s.boards; i++) {
        const lift = d.h * (0.2 + (0.72 * i) / 4),
          offset = 0.1 + shake * (i === s.boards - 1 ? 1.5 : 0.5),
          // いちばん上の一枚から割れていく。
          split = i < s.boards - 1 || left === undefined ? '' : left > boardHard * 0.5 ? '1' : '2'
        out.push({
          part: 'plank' + split,
          until: 'plank',
          x: d.x + (c * d.w) / 2 + q * offset,
          y: d.y + (q * d.w) / 2 - c * offset,
          z: d.z + lift,
          turn: d.turn,
          tilt: (chance(i, Math.round(d.x * 7), 2) - 0.5) * 0.24 + (split === '2' ? 0.14 : 0),
        })
      }
    }
    if (stage || left !== undefined) debris(g, d, stage, out)
    if ((stage === 3 && !s.open) || (s.boards > 0 && (s.hp <= 0 || s.open))) arms(g, d, k, out)
  }
  // 壊した家具と柵の残り。
  for (const id of state.gone) {
    const it = site.items[id],
      left = it && brittle(it.part)?.left
    if (!left || !close(it) || !sees(it)) continue
    out.push({
      part: left[0],
      x: it.x,
      y: it.y,
      z: it.z,
      turn: it.turn + 0.5 * (chance(it.id, 3, 7) - 0.5),
      size: left[1] * it.size,
      look: it.look,
    })
  }
  for (const d of state.drops) {
    if (!close(d) || !sees(d)) continue
    const def = itemOf(d.stack.id)
    out.push({
      part: def.part,
      x: d.x,
      y: d.y,
      z: d.z,
      turn: turnOf(d),
      lit: !!d.lit,
      cold: !!def.light && !d.lit,
    })
  }
  for (const s of state.sacks)
    if (close(s) && sees(s)) out.push({ part: 'travelPack', x: s.x, y: s.y, z: s.z, turn: s.id })
  if (g.flag('millOn') && !h.layer && Math.hypot(wheel.x - h.x, wheel.y - h.y) < 34)
    out.push({
      part: 'millWheel',
      ...wheel,
      turn: 0,
      tilt: (g.tick + k) * (g.flag('millBlood') ? 0.045 : 0.022),
    })
  pump(g, out, g.tick + k, beat)
  if (close(chip)) flake(g, out, k)
  topple(g, out, k)
  crumble(g, out, sees, k)
  for (const v of state.vehicles)
    if (close(v, 26))
      out.push({
        part: v.kind === 'cart' ? 'handcart' : 'boat',
        x: v.x,
        y: v.y,
        z: v.z + (v.kind === 'boat' ? Math.sin((g.tick + k) * 0.05) * 0.025 : 0),
        turn: v.turn,
        roll: v.kind === 'boat' ? Math.sin((g.tick + k) * 0.037) * 0.03 : 0,
      })
  for (const b of state.built)
    if (close(b)) builtThings(b, out, (state.fires[`b${b.id}`] ?? 0) > state.time)
  for (const s of state.snares) {
    if (!close(s, 16)) continue
    out.push({ part: 'snare', x: s.x, y: s.y, z: s.z, turn: s.id })
    if (s.caught) out.push({ part: 'meatRaw', x: s.x + 0.1, y: s.y, z: s.z, turn: 1 })
  }
  for (const p of Object.values(state.plots)) {
    if (h.layer || Math.hypot(p.x - h.x, p.y - h.y) > far) continue
    const z = space.ground(0, p.x, p.y)
    if (!p.crop) out.push({ part: 'bareCrop', x: p.x, y: p.y, z, turn: 0 })
    else
      out.push({
        part: p.crop === 'wheat' ? 'wheat' : p.crop === 'cabbage' ? 'cabbagePatch' : 'turnipPatch',
        x: p.x,
        y: p.y,
        z,
        turn: 0,
        size: 0.35 + 0.65 * clamp(p.grown),
      })
  }
  for (const s of state.shots) {
    if (!close(s) || s.kind === 'body' || s.kind === 'head') continue
    const fast = Math.hypot(s.vx, s.vy),
      turn = Math.atan2(s.vy, s.vx)
    const spin = s.t * 0.4
    const part =
      s.kind === 'arrow' || s.kind === 'bolt'
        ? 'arrow'
        : s.kind === 'rock'
          ? 'boulder1'
          : s.kind === 'stone'
            ? 'stoneItem'
            : s.kind === 'lure'
              ? 'lure'
              : 'pot'
    out.push({
      part,
      x: s.x,
      y: s.y,
      z: s.z - (part === 'arrow' ? 0 : 0.12),
      turn,
      tilt: part === 'arrow' ? -Math.atan2(s.vz, fast) : spin,
      roll: part === 'arrow' ? 0 : spin * 0.6,
      size: s.kind === 'rock' ? 0.7 : s.kind === 'bolt' ? 0.7 : 1,
    })
  }
  // 倒れた者の胸に打った釘。
  for (const f of g.active)
    if (f.still === 'nailed' && isDead(f.kind) && close(f, 14) && sees(f))
      out.push({ part: 'nails', x: f.x, y: f.y, z: f.z + 0.2 * foeOf(f.kind).tall, turn: 0 })
  return out
}
// 戸の傷みの段階。1 はひび、2 は隙間、3 は板が抜け、4 は破れた後の残り。鉄の戸は変わらない。
const breaks = new Set(['door', 'doorOld', 'gate', 'shutter'])
export const wear = (d: Door, hp: number) => {
  if (!breaks.has(d.part)) return 0
  const left = hp / d.hard
  return left <= 0 ? 4 : left <= 0.4 ? 3 : left <= 0.7 ? 2 : left <= 0.95 ? 1 : 0
}
// 割れた木片は、戸の内側の床に落ちたまま残る。
function debris(g: Game, d: Door, stage: number, out: Thing[]) {
  const m = middle(d),
    side = outward(d) + Math.PI,
    x = m.x + Math.cos(side) * 0.6,
    y = m.y + Math.sin(side) * 0.6
  out.push({
    part: stage > 2 ? 'splintersB' : 'splintersA',
    x,
    y,
    z: g.space.stand(d.layer, x, y, d.kind === 'window' ? d.z - 0.4 : d.z),
    turn: d.turn + 0.4 * Math.sin(d.x * 5),
  })
}
// 板の抜けた所から、向こうで戸を叩く死者の腕が入る。叩くたびに奥まで伸び、間は指を曲げて探る。
function arms(g: Game, d: Door, k: number, out: Thing[]) {
  const m = middle(d),
    way = outward(d),
    c = Math.cos(way),
    q = Math.sin(way)
  let n = 0
  for (const f of g.active) {
    if (n > 1 || f.dead !== undefined || f.layer !== d.layer || foeOf(f.kind).size !== 'human')
      continue
    const px = f.x - m.x,
      py = f.y - m.y
    if (
      Math.hypot(px, py) > 1.25 ||
      Math.abs(f.z - d.z) > 1.4 ||
      g.tick > (f.cool['pound'] ?? -99) + 24
    )
      continue
    const from = Math.sign(px * c + py * q) || 1,
      t = (g.tick + k) * 0.11 + f.seed,
      // 叩いた直後は強く突き出す。
      jab = f.act?.struck.includes('#door')
        ? Math.sin((Math.PI * Math.min(f.act.t + k, 19)) / 19)
        : 0,
      reach = -0.24 + 0.1 * Math.sin(t) + 0.26 * jab,
      along = (n ? -0.15 : 0.06) * d.w + 0.03 * Math.sin(t * 0.7)
    out.push({
      part: jab > 0.35 || Math.sin(t * 1.3) > 0.2 ? 'deadArm' : 'deadArmGrip',
      x: m.x - c * from * reach + Math.cos(d.turn) * along,
      y: m.y - q * from * reach + Math.sin(d.turn) * along,
      z: d.z + d.h * (n ? 0.5 : 0.6) + 0.03 * Math.sin(t * 1.7),
      turn: way + (from > 0 ? Math.PI : 0) + 0.24 * Math.sin(t * 0.9) * (1 - jab),
      tilt: 0.16 * Math.sin(t * 1.2 + 1) - 0.12 * jab,
      roll: 0.3 * Math.sin(t * 0.6),
    })
    n++
  }
}
// 建てた物を部品に分ける。
export function builtThings(b: Built, out: Thing[], burning = false) {
  const p = plans[b.kind]
  if (b.kind === 'wall' || b.kind === 'roof' || b.kind === 'floor') {
    const c = Math.cos(b.turn),
      q = Math.sin(b.turn)
    const n = b.kind === 'wall' ? 10 : 9,
      droop = b.falling === undefined ? 0 : (1 - b.falling / 55) * 0.25
    for (let i = 0; i < n; i++) {
      const u = b.kind === 'wall' ? 0 : -0.9 + (1.8 * i) / (n - 1)
      out.push({
        part: 'plank',
        x: b.x - q * u,
        y: b.y + c * u,
        z: b.z + (b.kind === 'wall' ? 0.12 + i * 0.225 : 2.35 - droop * (i % 3)),
        turn: b.turn,
        roll: b.kind === 'wall' ? 0 : Math.PI / 2,
        tilt: (chance(b.id, i, 4) - 0.5) * 0.03,
      })
    }
  } else if (b.kind === 'door') {
    const c = Math.cos(b.turn),
      q = Math.sin(b.turn)
    out.push({
      part: 'door',
      x: b.x - c * 0.5,
      y: b.y - q * 0.5,
      z: b.z,
      turn: b.turn - (b.open ? swingMost : 0),
    })
  } else
    out.push({
      part: p.part,
      x: b.x,
      y: b.y,
      z: b.z,
      turn: b.turn,
      lit: b.kind === 'fire' && burning,
      cold: b.kind === 'fire' && !burning,
    })
}
