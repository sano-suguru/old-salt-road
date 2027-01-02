import { looseStakes } from '../art/parts/relics.ts'
import { clamp, dist, ease, mix } from '../core/math.ts'
import { Cast, Volumes, type Drawn, type Subject } from '../body/index.ts'
import { stride } from '../body/core/volume.ts'
import { sideOf } from '../body/foe/hand.ts'
import { Air } from '../render/air.ts'
import { fireOf, frames, wispOf } from '../render/sprites.ts'
import { behind, cutaway, severed } from '../render/cut.ts'
import { Sight, type Lamp } from '../render/sight.ts'
import { type Camera } from '../render/screen.ts'
import { daylight, heartbeat, skyOf, thud } from '../render/sky.ts'
import { Scuffs } from '../render/scuffs.ts'
import { type Shot, type Stage, type Thing } from '../render/stage.ts'
import { presence } from '../sim/elsa.ts'
import { lasts, where } from '../sim/shade.ts'
import { beam, rays } from '../sim/bosses/eye.ts'
import { nape, tied } from '../sim/tendon.ts'
import { doorsNear, middle, opened, outward } from '../sim/doors.ts'
import { foeOf } from '../sim/data/foes.ts'
import type { Game } from '../sim/game.ts'
import { burns } from '../sim/lamps.ts'
import { quellLeft } from '../sim/quell.ts'
import { hourOf, rate, stageOf, type Built, type Foe } from '../sim/state.ts'
import type { Cue, Hearing } from '../sound/cue.ts'
import { places } from '../world/chart.ts'
import { washes } from '../world/survey.ts'
import { dry } from '../world/land.ts'
import { landing, namesIn, textOf, type Chamber, type Item, type Pos } from '../world/site.ts'
import { Eye, leanOf } from './camera.ts'
import { leaving } from './ashore.ts'
import { Carver } from './carver.ts'
import { Effects } from './effects.ts'
import { Watch } from './framing.ts'
import { leaks } from './below.ts'
import { Figments } from './figments.ts'
import { builtThings, objects } from './objects.ts'
import { cracks, marks, shadows } from './marks.ts'
import { hush, pulses, taint, wedges, wells } from './welling.ts'
import { airs, evening } from './airs.ts'
import {
  armed,
  between,
  elsaSubject,
  folkSubject,
  foeSubject,
  heroSubject,
  type Was,
} from './poses.ts'
import { burrowing, pressure, shows, upstairs } from './shows.ts'
import { moths } from './moths.ts'
import { settle, swarmed, veiled } from './swarm.ts'
import { coursing, flow, throb } from './throb.ts'
import { Breeze, cells, gust, gale, heading, metres } from './breeze.ts'

const soaked = (kind: string) => kind === 'rain' || kind === 'storm'

// 世界の状態を一コマの絵に直す。状態は書き換えない。
export type Look = {
  // wide は敵の姿が見える角度、outline は構えた敵の輪郭を引く補助、light は軽量。
  bright: number
  shake: number
  flash: number
  gore: number
  wide: number
  outline: boolean
  light: boolean
}
const hues = {
  fire: [1.32, 0.73, 0.28],
  torch: [1.32, 0.73, 0.28],
  candle: [1.25, 0.78, 0.38],
  lantern: [1.28, 0.8, 0.36],
  blaze: [1.4, 0.66, 0.2],
  window: [1.2, 0.78, 0.4],
  sky: [0.62, 0.8, 1.12],
  blood: [1.35, 0.34, 0.12],
  wisp: [0.6, 0.94, 0.9],
  throat: [1.3, 0.62, 0.24],
} as const
// 焼けた分だけ炭にする。濡れの値を負にして渡す。
function scorch(bodies: Volumes, from: number, much: number) {
  for (let i = from; i < bodies.count; i++) bodies.data[i * stride + 25] = -clamp(much)
}
// 攻撃の溜めの強さ。当たり終わるまで続き、隙の間は0に戻る。
export function warn(f: Foe, k: number) {
  const { act } = f
  if (!act || f.dead !== undefined || act.struck[0] === '#door') return 0
  if (!foeOf(f.kind).blows.some((b) => b.name === act.name)) return 0
  const [wind, hit] = act.beat,
    t = act.t - 1 + k
  return t < 0 || t >= wind + hit ? 0 : mix(0.45, 1, clamp(t / wind))
}
// 身構えた肩で草を開き、飛び出す時にもう一段押しのける。
export function partGrass(air: Air, g: Game, f: Foe, p: Was, h: Pos, k: number, seen: boolean) {
  const r = Math.min(1.6, foeOf(f.kind).r)
  if (!seen || f.kind !== 'hound' || f.dead !== undefined || f.stagger > 0 || quellLeft(g, f))
    return r
  const push = f.act
    ? warn(f, k)
    : f.mind === 'notice'
      ? 0.6 * clamp((g.tick - f.since + k) / 5)
      : 0
  if (!push || dist(p, h) > 3) return r
  // ごく近くでは視界の判定が壁を省くので、肩まで見通せるかを確かめる。
  if (g.space.ray(h.layer, { ...h, z: h.z + 1.1 }, { ...p, z: p.z + 0.65 }) < 1) return r
  // 肩に触れた草の穂を散らす。同じ姿勢の間に繰り返さない。
  const t = (g.tick - f.since + k) / rate
  if (!f.act && t < 0.5 && g.space.footing(p).cover > 0.3) {
    for (let i = 0; i < 10; i++) {
      const a = p.facing + (i % 2 ? 1 : -1) * (0.76 + 0.15 * i),
        far = 0.25 + (1.7 + 0.4 * (i % 3)) * t
      air.put(
        'leaf',
        i + 13 * t,
        p.x + far * Math.cos(a),
        p.y + far * Math.sin(a),
        p.z + 0.55 + t * (2.7 + 0.22 * (i % 7) - 4.9 * t),
        { tint: i % 3 ? [0.95, 0.76, 0.45] : [0.5, 0.65, 0.35], alpha: clamp((0.5 - t) * 8) },
      )
    }
  }
  return r + push
}
function kindle(bodies: Volumes, from: number, much: number) {
  for (let i = from; i < bodies.count; i++) bodies.data[i * stride + 26] = -much
}
// 喉の光は、噛む前と息を吐く前に強まる。暗い所でも、頭の向きと攻撃の前触れを読ませる。
function throatGlow(f: Foe, k: number, seconds: number) {
  const { act } = f,
    calm = (f.form['doze'] ? 0.3 : 0.55) + 0.1 * Math.sin(seconds * 1.5 + f.seed)
  if (!act || (act.name !== 'bite' && act.name !== 'breath')) return calm
  const [wind, hit, rest] = act.beat,
    t = act.t - 1 + k,
    peak = act.name === 'breath' ? 1.7 : 1.2
  return mix(calm, peak, t < wind ? ease(clamp(t / wind)) : clamp(1 - (t - wind - hit) / rest))
}
// 壁際で火が壁や岩の中に入ると、灯りが何も照らさなくなるので、体の側へ戻す。
function kept(g: Game, h: Pos, [x, y, z]: readonly [number, number, number]) {
  const long = Math.max(Math.hypot(x - h.x, y - h.y), 0.12),
    t = g.space.ray(h.layer, { x: h.x, y: h.y, z }, { x, y, z }),
    cave = h.layer ? g.site.cave(h.layer) : undefined
  let k = t < 1 ? Math.max(0, t - 0.12 / long) : 1
  if (cave)
    while (k > 0 && cave.open(h.x + (x - h.x) * k, h.y + (y - h.y) * k) > -0.12)
      k = Math.max(0, k - 0.15)
  return [h.x + (x - h.x) * k, h.y + (y - h.y) * k, z] as const
}
export class Scene {
  private cold: ReadonlySet<number> = new Set()
  readonly stage: Stage
  readonly eye = new Eye()
  readonly sight = new Sight()
  readonly carver: Carver
  private cast = new Cast()
  private bodies = new Volumes()
  private air = new Air()
  private things: Thing[] = []
  private scuffs = new Scuffs()
  private effects = new Effects()
  private figments = new Figments()
  private breeze = new Breeze()
  private watch = new Watch()
  private was = new Map<string, Was>()
  private now = new Map<string, Was>()
  private blind = 1
  private wound = 0
  private swarm = 0
  private flick = new Map<string, number>()
  private gone = 0
  private inside: Chamber | undefined
  private flags = ''
  // 置いた物の有無を決める旗の名。
  private named = new Set<string>()
  private levels: Readonly<Record<string, number>> = {}
  // 音の側へ渡す、画面だけの音。
  extra: Cue[] = []
  // 置く所を決めている間の、建てる物の姿。
  ghost: Built | undefined
  private shown = new Map<string, boolean>()
  // 喉まで登った這う手と、その高さ。振りほどかれたら床へ落とす。
  private choke = { id: '', up: 0 }
  // 最後に描いた時のカメラ。画面の上の位置を求めるのに使う。
  camera: Camera = { x: 0, y: 0, z: 0, k: 24, angle: 0 }
  constructor(stage: Stage, carver: Carver) {
    this.stage = stage
    this.carver = carver
  }
  enter(g: Game) {
    this.stage.world(g.site, g.space)
    this.gone = g.state.gone.length
    this.named = new Set(g.site.items.flatMap((i) => (i.when ? namesIn(i.when) : [])))
    this.flags = this.switches(g)
    this.stage.quarry.state(g.state.levels, this.flags.split(','))
    const { hero } = g.state
    this.stage.prepare(hero.x, hero.y, hero.layer, true)
    this.levels = { ...g.state.levels }
    this.sight.forget()
    this.effects.clear()
    this.was.clear()
    this.now.clear()
    this.cast = new Cast()
    this.tick(g)
    this.tick(g)
    this.watch.reset()
    this.swarm = 0
    this.inside = undefined
    this.eye.jump(g.state.hero)
  }
  private switches(g: Game) {
    return Object.keys(g.state.flags)
      .filter((k) => this.named.has(k))
      .toSorted()
      .join()
  }
  // 1 tick ごとに、前の位置を覚える。
  tick(g: Game) {
    const { state } = g
    ;[this.was, this.now] = [this.now, this.was]
    this.now.clear()
    const put = (id: string, p: Pos & { facing: number; aloft?: number }) =>
      this.now.set(id, {
        layer: p.layer,
        x: p.x,
        y: p.y,
        z: p.z,
        facing: p.facing,
        aloft: p.aloft ?? 0,
      })
    put('hero', state.hero)
    for (const f of g.active) put(f.id, f)
    for (const f of Object.values(state.folk)) if (f.alive) put(`folk/${f.id}`, f)
    if (state.elsa) {
      put('elsa', state.elsa)
      // 画面に入ってから彫り始めると、人影が灯りより遅れて現れる。
      this.carver.ready(elsaSubject(g, state.elsa, this.place('elsa', state.elsa, 1), 1))
    }
    this.effects.react(g, g.cues)
    this.extra.push(...this.figments.step(g, (x, y) => this.sight.sees({ ...state.hero, x, y })))
    for (const n of g.news) if (n.kind === 'shake') this.eye.shake(n.force, n.long)
    this.sync(g)
    // 通路を選んだら、次の定期確認を待たずに行き先を準備する。
    const { task } = state.hero
    if (task?.act === 'pass' && task.t === 1) this.preparePass(g, task.target, task.data, true)
    else if (g.tick % 20 === 0) this.foresee(g)
  }
  preparePass(g: Game, id: string, side: string | undefined, chosen = false) {
    const pass = g.site.passages.find((p) => p.id === id)
    if (!pass || (pass.hours && !chosen)) return
    const to = side === 'b' ? pass.a : pass.b
    this.stage.prepare(to.x, to.y, to.layer, chosen)
  }
  // 近くの出入口の先を、入る前に頼んでおく。倒れた後は、次に映すクラス選択の場所を頼む。
  private foresee(g: Game) {
    const { hero } = g.state
    if (hero.dead !== undefined) {
      const p = landing(g.site, 'parade')
      this.stage.prepare(p.x, p.y, p.layer)
      return
    }
    // 徒歩で来たときも、一打で楔の形が切り替わる前に次の形を用意する。
    for (const w of wedges(g))
      if (w.layer === hero.layer && dist(w, hero) < 12 && !g.flag(`stake/${w.id}`))
        this.stage.preparePart(looseStakes[g.flag(`stroke/${w.id}`) + 1] ?? 'stakeDriven')
    // 舟は行き先が多く、着くまでに暗い間があるので、選ばれてから頼む。
    for (const { a, b, hours } of g.site.passages)
      for (const [from, to] of hours
        ? []
        : ([
            [a, b],
            [b, a],
          ] as const))
        if (from.layer === hero.layer && dist(from, hero) < 12)
          this.stage.prepare(to.x, to.y, to.layer)
  }
  // 近くで火が消えている灯りを、背景へ伝える。
  private chill(g: Game) {
    const { hero: h } = g.state
    const cold = new Set<number>(),
      turned: Item[] = []
    for (const i of g.glowsNear(h, 34)) {
      const l = g.site.glows[i]!
      if (l.item && (l.kind === 'fire' || l.kind === 'candle') && !burns(g, l.item, l.kind))
        cold.add(l.item)
    }
    for (const id of new Set([...cold, ...this.cold])) {
      if (cold.has(id) && this.cold.has(id)) continue
      const it = g.item(id)
      // 画面の外の物は、見えた時に塗る。
      if (it && dist(it, h) < 26) turned.push(it)
    }
    this.cold = cold
    this.stage.chill(cold, turned)
  }
  // 消えた物と切り替わった物を、背景へ伝える。
  private sync(g: Game) {
    const { state, site } = g
    if (g.tick % 6 === 0) this.chill(g)
    for (; this.gone < state.gone.length; this.gone++) {
      const it = site.items[state.gone[this.gone]!]
      if (it) this.stage.mend(it)
    }
    const flags = this.switches(g)
    if (flags !== this.flags) {
      const old = new Set(this.flags.split(',')),
        next = new Set(flags.split(','))
      this.flags = flags
      const turned = new Set(
        [...old].filter((k) => !next.has(k)).concat([...next].filter((k) => !old.has(k))),
      )
      const floors: Item[] = []
      for (const it of site.items)
        if (it.when && namesIn(it.when).some((k) => turned.has(k))) {
          this.stage.mend(it)
          if (it.house) floors.push(it)
        }
      // 家が消えた跡の地面は、床の下として塗られているので計算し直す。
      if (floors.length) {
        this.stage.quarry.state(state.levels, flags.split(','))
        this.stage.redo((layer, [x0, y0, x1, y1]) =>
          floors.some(
            (it) =>
              it.layer === layer &&
              it.x > x0 - 14 &&
              it.x < x1 + 14 &&
              it.y > y0 - 14 &&
              it.y < y1 + 14,
          ),
        )
      }
    }
    // 水位が続けて変わる間は、前の計算が終わってから最新の水位でやり直す。
    const moved = Object.keys(state.levels).filter((k) => state.levels[k] !== this.levels[k])
    if (moved.length && !this.stage.detail.plots) {
      this.levels = { ...state.levels }
      this.stage.quarry.state(state.levels, flags.split(','))
      this.stage.redo((layer, box) => washes(site.survey, moved, layer, box))
    }
  }
  place(id: string, p: Pos & { facing: number }, k: number): Was {
    const now = this.now.get(id) ?? { ...p, aloft: 0 }
    return between(this.was.get(id), now, k)
  }
  // 部屋の境の敷居では、前の部屋を見せ続ける。立ち止まった時に、外観と屋内が入れ替わらないようにする。
  // 開いた戸口に立った時は、入る前から中を見せる。戸のすぐ内側の敵が、壁に隠れたまま襲ってこないようにする。
  private chamber(g: Game, eye: Pos) {
    const { site } = g
    let room = site.room(eye)
    if (!room) {
      const { inside } = this,
        beside = inside && site.room(eye, 0.45)
      if (
        beside &&
        inside &&
        (beside.house === inside.house || inside.house.joined?.includes(beside.house))
      )
        room = beside
      else {
        const gap = doorsNear(g, eye, inside ? 1.05 : 0.8).find(
          (d) => d.kind !== 'window' && opened(g, d) > 0.6,
        )
        // 外の地面は床より低いことがあり、壁の厚さも家ごとに違うので、戸の内側の点で部屋を調べる。
        if (gap) {
          const m = middle(gap),
            out = outward(gap)
          for (const far of [-0.6, 0.6])
            room ??= site.room({
              layer: gap.layer,
              x: m.x + Math.cos(out) * far,
              y: m.y + Math.sin(out) * far,
              z: gap.z + 0.3,
            })
        }
      }
    }
    // 奥の戸から出たら、戸が開いていても外の景色に戻す。
    if (room && behind(room, eye, this.eye.angle)) room = undefined
    return (this.inside = room)
  }
  private eyeOf(g: Game, h: Was): Pos & { facing: number; crouch: boolean } {
    const { task, crouch } = g.state.hero
    if (task?.act === 'peeking') {
      const d = g.doorOf.get(task.target)
      if (d) {
        // 斜めに立っていても、戸の真向かいから奥を見る。小さな戸の脇は壁が厚い。
        const m = middle(d),
          out = outward(d),
          a = Math.cos(out) * (h.x - m.x) + Math.sin(out) * (h.y - m.y) > 0 ? out + Math.PI : out,
          at = (far: number) => ({
            layer: d.layer,
            x: m.x + Math.cos(a) * far,
            y: m.y + Math.sin(a) * far,
            z: h.z,
          }),
          far = [0.28, 0.45, 0.62].find((k) => {
            const p = at(k)
            return g.site.room({ ...p, z: p.z + 0.2 })
          })
        return {
          ...at(far ?? 0.28),
          facing: a,
          crouch: false,
        }
      }
    }
    return { layer: h.layer, x: h.x, y: h.y, z: h.z, facing: h.facing, crouch }
  }
  // 奥の壁の戸や窓から外を覗く時は、その壁が外に立つ者を隠すので、外の側を見せる。
  private peep(g: Game, h: Was, room: Chamber) {
    const { task } = g.state.hero,
      d = task?.act === 'peeking' ? g.doorOf.get(task.target) : undefined
    if (!d) return undefined
    const m = middle(d),
      { facing } = this.eyeOf(g, h),
      p = { x: m.x + Math.cos(facing) * 0.95, y: m.y + Math.sin(facing) * 0.95, z: h.z }
    if (g.site.room({ ...p, layer: d.layer, z: p.z + 0.3 }) || !behind(room, p, this.eye.angle))
      return undefined
    return { ...p, tall: 1.75 }
  }
  frame(g: Game, k: number, seconds: number, dt: number, o: Look, glint?: Pos): Shot {
    const { state, site } = g,
      { hero } = state
    const h = this.place('hero', hero, k),
      eye = this.eyeOf(g, h)
    const hour = hourOf(state),
      day = daylight(hour)
    const sinceBeat = (g.tick - state.beat.last + k) / rate
    const thump = state.beat.last >= 0 ? thud(sinceBeat) : 0,
      stream = flow(g, k, eye, seconds, o.flash)
    // 心臓が止まった後は脈打たず、神の血の光も失われる。
    const beat =
      state.ending === 'stop'
        ? -0.5
        : Math.min(1, heartbeat(seconds) * (0.45 + 0.55 * o.flash) + thump)
    // 家の中から外を覗いている間も、いる部屋を見せ続ける。
    const seen = { ...eye, z: eye.z + 0.2 },
      from = hero.task?.act === 'peeking' && !site.room(seen) ? { ...h, z: h.z + 0.2 } : seen,
      room = this.chamber(g, { ...from, layer: h.layer }),
      cut = room && cutaway(room, this.eye.angle, eye.z),
      indoors = !!room,
      under = eye.layer > 0

    // 灯り。
    const lamps: Lamp[] = []
    const quelled = g.site.posts
      .filter((p) => p.use === 'stake' && g.flag(`stake/${textOf(p, 'id')}`))
      .map((p) => [p.x, p.y, hush(g, textOf(p, 'id')!, k)] as const)
    const bodies = this.bodies
    bodies.count = 0
    bodies.models.length = 0
    this.air.clear()
    const heroBody = heroSubject(g, h, k, beat)
    const flameAt = this.person(heroBody, seconds)
    for (const s of armed(g, heroBody)) this.carver.ready(s)
    bodies.front = bodies.close = bodies.count
    for (const l of g.lamps) {
      const key = l.by ?? `${l.item ?? 0}/${l.x.toFixed(2)}/${l.y.toFixed(2)}`
      const old = this.flick.get(key) ?? l.z * 7
      this.flick.set(key, old)
      const t = seconds * (l.kind === 'blood' ? 0 : 1) + old
      const wave =
        l.kind === 'blood'
          ? quelled.some(([x, y, far]) => Math.hypot(l.x - x, l.y - y) < far)
            ? 0.12
            : 0.34 + 0.3 * coursing(stream, l.x, l.y) + (l.power > 1 ? 0.35 : 0)
          : 1 - 0.09 * o.flash * (0.5 + 0.5 * Math.sin(t * 11) * Math.sin(t * 7.3))
      // あと一打の楔では、脈の途中で時々灯りが弱まる。周囲の血や主人公の見つかりやすさは変えない。
      const flicker =
        l.item !== undefined && site.items[l.item]?.part === looseStakes.at(-1)
          ? 1 - o.flash * 0.45 * clamp(Math.sin(seconds * 3.1 + Math.sin(seconds * 2.2)) * 2 - 1)
          : 1
      const open = !l.item || !site.room(l)
      const power =
        l.power * wave * flicker * (l.kind === 'blood' || under ? 1 : 1 - (open ? 0.5 : 0.3) * day)
      const at = l.by === 'hero' && flameAt?.flame && kept(g, h, flameAt.flame)
      const r = site.room(l)
      lamps.push({
        layer: l.layer,
        x: at ? at[0] : l.x,
        y: at ? at[1] : l.y,
        z: at ? at[2] : l.z,
        hue: hues[l.kind],
        power,
        reach: l.reach,
        spread: under || !open ? 1 : 1 - 0.35 * day,
        ...(l.by ? {} : { key }),
        ...(r ? { low: r.z - 0.3, high: r.z + r.tall } : {}),
      })
      if (l.by === 'hero' || !cut || !severed(cut.cut, l, this.eye.angle))
        this.flames(g, l, seconds, at || undefined, h)
    }
    for (const { layer, x, y, z, red, power, turn, half, key } of rays(g, k))
      lamps.push({
        layer,
        x,
        y,
        z: z + 3.2,
        hue: [0.82 + red * 0.5, 0.98 - red * 0.42, 1.2 - red * 0.75],
        power: power * (2.3 - 0.4 * day),
        reach: beam.far,
        low: z - 3.4,
        high: z + 4.4,
        key,
        cone: { turn, half, level: z + beam.level },
      })
    for (const f of g.active) {
      if (f.kind !== 'basilisk' || f.dead !== undefined || f.layer !== h.layer) continue
      const p = this.place(f.id, f, k)
      lamps.push({
        layer: f.layer,
        x: p.x + Math.cos(p.facing) * 1.5,
        y: p.y + Math.sin(p.facing) * 1.5,
        z: p.z + 0.9,
        hue: hues.throat,
        power: throatGlow(f, k, seconds),
        reach: 5,
        key: f.id,
      })
    }
    const boat = leaving(g, k, beat)
    if (boat) lamps.push(boat.lamp)
    // 離れた所へ移った直後は、前のコマのカメラでは選べない。
    const last = this.camera,
      near = Math.hypot(last.x - h.x, last.y - h.y) < 12
    this.sight.illuminate(g.space, lamps, h, near ? last : undefined)
    const mine = g.lamps.some((l) => l.by === 'hero'),
      lit = clamp(g.shown * 1.2)
    const dark = under ? 6.5 : 9,
      stage = stageOf(hero.vein)
    let range = indoors
      ? 11
      : dark + (18 - dark) * Math.max(day * (under ? 0 : 1), mine ? 0.55 : lit * 0.3)
    // 引いた昼の画面でも、見える範囲の縁を画面の中に出さない。
    if (!indoors && !under && this.camera.k < 24) range *= 1 + 0.45 * day
    range += stage * 0.7
    this.swarm = settle(this.swarm, swarmed(g), dt)
    range = veiled(range, this.swarm)
    // 隠れた所からは、隙間から見える分しか見えない。
    if (hero.hidden) range *= 0.6
    if (state.weather.kind === 'fog' && !indoors && !under) range *= 0.8
    const storey = `${eye.layer}/${room ? `${(room.house.joined?.[0] ?? room.house).id}/${room.z.toFixed(1)}` : ''}`
    this.sight.look(g.space, { ...eye, storey }, seconds, range)
    const sees = (x: number, y: number) => this.sight.sees({ layer: eye.layer, x, y, z: eye.z })

    // 敵と住民。
    const figures: { x: number; y: number; z: number; tall: number }[] = [
      { x: h.x, y: h.y, z: h.z, tall: hero.dead !== undefined ? 0.5 : hero.crouch ? 1.2 : 1.75 },
    ]
    this.shown.clear()
    let pressed = 0,
      loomed = 0,
      rival: Shot['rival']
    // 喉を掴む手は主人公に全部重なるので、抜かずに描く。
    const chokes = (f: Foe) => f.kind === 'hand' && hero.held?.by === f.id
    const press = (f: Foe) =>
      f.dead === undefined &&
      !chokes(f) &&
      !['boss', 'large'].includes(foeOf(f.kind).size) &&
      Math.hypot(f.x - h.x, f.y - h.y) < 1.7
    // 大きな者の後ろへ回った時も、主人公の姿は隠さない。
    const looms = (f: Foe) =>
      f.dead === undefined &&
      ['boss', 'large'].includes(foeOf(f.kind).size) &&
      Math.hypot(f.x - h.x, f.y - h.y) < 9
    const nears = (f: Foe) => Number(press(f)) * 2 + Number(looms(f))
    for (const f of [...g.active].toSorted((a, b) => nears(b) - nears(a))) {
      const p = this.place(f.id, f, k),
        // 背中から掴まれた時も、何に掴まれたかを見せる。
        vis = hero.held?.by === f.id || shows(g, this.sight, f, p, eye, o.wide)
      this.shown.set(f.id, vis)
      const fade = this.sight.fade(this.idOf(f.id), vis, seconds, () =>
        shows(g, this.sight, f, p, eye, 9),
      )
      const d = foeOf(f.kind),
        away = Math.hypot(p.x - h.x, p.y - h.y)
      if (fade <= 0.02) {
        // 背後の近い者は、足元の影だけで気配を示す。
        if (
          f.dead === undefined &&
          away < 5 + d.tall &&
          !f.hidden &&
          !f.form['hidden'] &&
          Math.abs(p.z - h.z) < 1.2 &&
          sees(p.x, p.y)
        )
          figures.push({ x: p.x, y: p.y, z: p.z, tall: Math.min(d.tall, 3.4) })
        continue
      }
      if (f.form['hidden'] && !(f.form['hidden'] < 1) && !burrowing(f)) continue
      const s = foeSubject(g, f, p, k, beat, fade)
      // 掴んだ這う手は、脚を登って喉を締める。足元のままでは小さすぎて、何に止められたか分からない。
      if (chokes(f)) this.choke = { id: f.id, up: clamp((hero.held!.t + k) / 14) }
      else if (this.choke.id === f.id) this.choke.up = Math.max(0, this.choke.up - dt * 5)
      if (this.choke.id === f.id && this.choke.up > 0) {
        const { angle } = this.camera,
          up = ease(this.choke.up),
          [nx, ny] = [Math.sin(angle), Math.cos(angle)],
          side = sideOf(s.seed)
        // 画面の横から腕を回す。正面からだと腕が胸の前に重なり、服の一部に見える。
        s.x += (h.x + nx * 0.25 - ny * 0.06 * side - s.x) * up
        s.y += (h.y + ny * 0.25 + nx * 0.06 * side - s.y) * up
        s.z += (h.z + 1.36 - s.z) * up
        if (chokes(f)) {
          s.facing = side > 0 ? -angle : Math.PI - angle
          s.form = { ...s.form, held: 1 }
        }
        // 遠目にも指が分かるように、大きめに描く。
        s.size = (s.size ?? 1) * (1 + 0.25 * up)
        s.gore = 0.5
      }
      if (f.kind === 'oswald') s.ties = tied(g, f).map((m) => nape(this.place(m.id, m, k), m.rise))
      if (f.kind === 'lamplighter' && f.form['ax'] !== undefined)
        s.ties = [{ x: f.form['ax'], y: f.form['ay']!, z: f.form['az']! }]
      const first = bodies.count,
        drawn = this.person(s, seconds)
      if (f.form['char'] || f.still === 'burnt')
        scorch(bodies, first, f.still === 'burnt' ? 1 : f.form['char']! / (7 * rate))
      const alarm = warn(f, k)
      if (alarm) kindle(bodies, first, alarm)
      // 闇の中では、獣の目だけが先に見える。
      if (drawn?.eyes && (under || day < 0.35) && f.dead === undefined)
        for (const [x, y, z] of drawn.eyes)
          this.air.put(this.camera.k > 30 ? 'speck' : 'dot', 0, x, y, z, {
            tint: [1.5, 1.05, 0.42],
            alpha: fade,
            glow: 1,
            near: 0.07,
          })
      if (f.kind === 'wisp' && drawn) this.veil(f, drawn.head, fade, seconds, g.tick + k)
      // 主人公に見えていて、間合いに入っている敵。物に隠れた時に、主人公と一緒に透かす。
      if (
        f.dead === undefined &&
        (f.mind === 'chase' || hero.held?.by === f.id) &&
        !f.form['hidden'] &&
        away < Math.min(d.size === 'boss' ? 8 : 5, rival ? rival.far : 9) &&
        Math.abs(p.z - h.z) < 1.4
      )
        rival = { x: p.x, y: p.y, z: p.z, tall: d.tall, far: away }
      if (nears(f)) bodies.close = bodies.count
      if (press(f)) pressed++
      // 大きな者は胴が太いので、重なる距離も長い。
      if (looms(f)) loomed = Math.max(loomed, clamp((d.r + 2.4 - away) / 0.8))
      if (figures.length < 24 && (f.aloft ?? 0) < 0.5)
        figures.push({ x: p.x, y: p.y, z: p.z, tall: f.dead === undefined ? d.tall : 0.4 })
    }
    for (const f of Object.values(state.folk)) {
      if (!f.alive || ['away', 'moving', 'band'].includes(f.place)) continue
      if (f.layer !== eye.layer || Math.hypot(f.x - h.x, f.y - h.y) > 22) continue
      const p = this.place(`folk/${f.id}`, f, k)
      const vis = this.sight.sees(p) && !upstairs(g, eye, p)
      const fade = this.sight.fade(this.idOf(f.id), vis, seconds)
      if (fade <= 0.02) continue
      if (this.person(folkSubject(g, f, p, k, beat, fade), seconds))
        this.shown.set(`folk/${f.id}`, true)
      figures.push({ x: p.x, y: p.y, z: p.z, tall: 1.7 })
    }
    for (const s of state.shots) {
      if (s.kind !== 'body' && s.kind !== 'head') continue
      const spin = s.t * 0.5
      this.person(
        {
          id: `shot${s.id}`,
          kind: s.kind === 'body' ? 'walker' : 'severed',
          seed: s.id % 40,
          x: s.x,
          y: s.y,
          z: s.z - 0.4,
          facing: spin,
          act: { name: 'flail', t: s.t / rate, wind: 9, hit: 0, rest: 0 },
        },
        seconds,
      )
    }
    const phantom = this.figments.draw(g, k)
    if (phantom) this.person(phantom, seconds)
    const stander = state.shade?.kind === 'stand' ? where(g, state.shade) : undefined
    const stood = g.tick + k - (state.shade?.since ?? 0)
    if (stander && this.sight.sees(stander))
      this.person(
        {
          id: `shade/${state.shade!.id}`,
          kind: 'walker',
          seed: Math.round(stander.x) % 40,
          x: stander.x,
          y: stander.y,
          z: stander.z,
          facing: Math.atan2(stander.y - h.y, stander.x - h.x),
          mind: 'idle',
          fade: Math.min(0.9, stood / 40, (lasts.stand - stood) / 40),
        },
        seconds,
      )

    const passer = state.elsa
    if (passer) {
      const p = this.place('elsa', passer, k),
        fade = this.sight.fade(this.idOf('elsa'), this.sight.sees(p), seconds) * presence(passer)
      if (fade > 0.02) {
        this.person(elsaSubject(g, passer, p, fade), seconds)
        figures.push({ x: p.x, y: p.y, z: p.z, tall: 1.7 })
      }
    }

    for (const s of boat?.riders ?? []) this.person(s, seconds)

    // 物と粒。
    marks(g, this.scuffs, o.gore)
    objects(g, this.things, (p) => this.sight.sees(p), k, beat, this.effects.knocks, this.scuffs)
    if (boat) this.things.push(...boat.thrown)
    wells(g, this.scuffs, k, beat, o.gore)
    pulses(g, this.scuffs, k)
    shadows(g, this.scuffs, (f) => this.place(f.id, f, k))
    cracks(g, this.scuffs)
    if (this.ghost) builtThings(this.ghost, this.things)
    this.effects.fires(g, dt, sees)
    this.effects.wick(g, dt)
    this.effects.burrows(g, dt, sees)
    this.effects.reek(g, dt)
    const local = airs[state.region] ?? airs['road']!
    const drifts =
      state.region === 'flower' && g.flag('flowerSpoilt') ? (['ash'] as const) : local.drift
    // 風は画面の時計でなく、ゲームの時計で吹く。草、布、粒、炎、音の強まりをそろえる。
    const windTime = (g.tick + k) / rate
    this.effects.weather(g, windTime, dt, !indoors && !under, o.light || indoors ? [] : drifts)
    if (!indoors && !under) moths(g, windTime, this.air)
    this.effects.brace(g, dt, sees)
    this.effects.step(dt, eye.layer)
    this.effects.draw(this.air, sees)
    if (glint && (!cut || !severed(cut.cut, glint, this.eye.angle)))
      this.air.put('glint', 0, glint.x, glint.y, glint.z, {
        tint: [1.4, 1.16, 0.77],
        alpha: 0.8 + 0.2 * o.flash * Math.sin(seconds * 4),
        glow: 1,
        near: 0.36,
      })

    // 画面の中心と大きさ。
    const { step, lean, fall } = this.watch.look(
        g,
        eye,
        this.sight,
        (f) => !!this.shown.get(f.id),
        { indoors, under, angle: this.eye.angle },
        seconds,
        dt,
      ),
      scale = this.eye.scale(step),
      ahead = leanOf(h.facing, hero.running ? 1 : 0.7, scale),
      // 手動で寄せても、倒れる先につられて主人公が画面の端へ行かないようにする。
      drift = fall ? Math.min(1, 88 / (Math.max(1, Math.hypot(fall.x, fall.y)) * scale)) : 0
    this.eye.follow(
      h,
      hero.dead !== undefined
        ? { x: 0, y: 0 }
        : {
            x: ahead.x + lean.x / scale + (fall?.x ?? 0) * drift,
            y: ahead.y + lean.y / scale + (fall?.y ?? 0) * drift,
          },
      dt,
    )
    const camera = (this.camera = this.eye.camera(scale, dt, o.shake))

    // 体の具合と場所の空気。
    this.wound += (clamp(1 - hero.hp / 55) - this.wound) * Math.min(1, dt * 2)
    const cold = clamp((35 - hero.warm) / 30),
      dread = clamp((hero.dread - 60) / 40)
    const target = hero.dead !== undefined ? 0.75 : 1
    this.blind += (target - this.blind) * Math.min(1, dt)
    const { weather } = state
    const since = clamp((state.time - weather.since) * 3)
    const kind = weather.kind === 'storm' ? 'rain' : weather.kind
    const strength = weather.kind === 'storm' ? Math.min(1.25, since * 1.25) : since
    // 上がった後の道は、しばらく濡れて光る。
    const wet = soaked(weather.kind)
      ? soaked(weather.last)
        ? 1
        : since
      : soaked(weather.last)
        ? clamp(1 - (state.time - weather.since) / 1.5)
        : 0
    const flash = weather.kind === 'storm' && o.flash > 0 ? lightning(seconds) * o.flash : 0
    const sky = skyOf({
      hour,
      weather: local.ash && kind === 'clear' ? 'ash' : kind,
      strength: local.ash && kind === 'clear' ? 0.5 : strength,
      layer: eye.layer,
      wet,
      seconds,
      cast: under ? { ...local.under } : evening(state, local.cast),
    })
    if (flash) {
      sky.sun = [sky.sun[0] + flash * 1.6, sky.sun[1] + flash * 1.8, sky.sun[2] + flash * 2.4]
    }
    // 影響が進むと、暗い所の地形が見えやすくなる。
    if (stage)
      sky.night = [
        sky.night[0] * (1 + stage * 0.18),
        sky.night[1] * (1 + stage * 0.1),
        sky.night[2] * (1 + stage * 0.06),
        sky.night[3],
      ]
    return {
      camera,
      layer: eye.layer,
      cut,
      lit: day < 0.5 || under,
      sky,
      wilt: g.flag('flowerSpoilt') > 0,
      hero: { x: h.x, y: h.y, z: h.z, tall: 1.75 },
      peep: room && this.peep(g, h, room),
      rival,
      indoors,
      things: this.things,
      scuffs: this.scuffs,
      bodies,
      figures,
      pressed,
      loomed,
      sight: this.sight,
      air: this.air,
      beat,
      ripple: this.effects.ripple,
      heave: this.effects.heave,
      taint: taint(g, k),
      quelled,
      leaks: room && leaks(g, room),
      throb: throb(g, k, o.shake),
      flow: stream,
      breeze: under ? undefined : { ...this.stir(g, h, k, dt), cells, metres },
      gore: o.gore,
      aided: o.outline,
      plain: o.light,
      mood: [
        o.bright * this.blind,
        (1 - 0.2 * this.wound) * (1 - 0.3 * cold),
        clamp(this.wound + (hero.dead !== undefined ? 0.5 : 0)),
        (dread * 0.5 + Math.max(0, stage - 2) * 0.25) * o.shake,
      ],
      swarm: this.swarm,
      pulse: [0.55 + 0.45 * beat * o.flash, cold, 1, seconds],
      seconds,
    }
  }
  private flames(
    g: Game,
    l: Game['lamps'][number],
    seconds: number,
    at: readonly [number, number, number] | undefined,
    h: Was,
  ) {
    const pose = seconds * 12 + (this.flick.get(l.by ?? '') ?? l.x)
    if (l.by === 'hero') {
      if (!at || l.kind === 'lantern' || l.kind === 'blood') return
      // 進む向きと逆へ、炎の先を流す。
      const { vx, vy } = g.state.hero,
        ca = Math.cos(this.eye.angle),
        sa = Math.sin(this.eye.angle)
      const lean = clamp(-(vx * ca - vy * sa) * 2.1, -8, 8)
      const { list, down } = this.torchOf(l.kind)
      this.air.flame(list, pose, at[0], at[1], at[2] - down, lean)
      return
    }
    if (!l.flame) return
    // 屋外に据えた火は、地面を照らす光と一緒にいつも見せる。ほかの炎は、遮る物がなければ背を向けていても見える。
    const open = !l.by && !l.layer && !g.site.room(l)
    if (
      !open &&
      !this.sight.sees({ layer: l.layer, x: l.x, y: l.y, z: h.z }) &&
      g.space.ray(l.layer, { x: h.x, y: h.y, z: h.z + 1.5 }, l) < 0.94
    )
      return
    const glow = open ? 2 : 1,
      // 屋外の炎は、先が風下へなびく。
      lean = open
        ? 7 *
          gale(g.tick / rate, g.state.weather.wind, l.x, l.y) *
          (heading[0] * Math.cos(this.eye.angle) - heading[1] * Math.sin(this.eye.angle))
        : 0
    // 器の縁が炎の根元を隠せるよう、手前へは少ししか寄せない。
    if (l.kind === 'blaze') {
      // 燃え広がった所は、大小の火を散らして埋める。
      const n = Math.max(1, Math.round(l.flame * 5))
      for (let i = 0; i < n; i++) {
        const a = i * 2.4,
          r = l.flame * 0.8 * Math.sqrt(i / n),
          wide = Math.min(0.62, 0.3 + l.flame * 0.3) * (i % 3 === 1 ? 0.6 : i % 3 === 2 ? 0.8 : 1)
        this.air.flame(
          fireOf(wide * this.camera.k),
          pose * (1 + (i % 4) * 0.08) + i * 5,
          l.x + Math.cos(a) * r,
          l.y + Math.sin(a) * r,
          l.z - 0.4,
          lean,
          { glow },
        )
      }
    } else if (l.kind === 'candle')
      this.air.flame(this.torchOf(l.kind).list, pose, l.x, l.y, l.z, 0, { glow })
    else if (l.kind === 'fire' || l.kind === 'torch') {
      const vessel = l.kind === 'fire' && l.flame > 0.25
      this.air.flame(
        vessel ? fireOf(l.flame * 1.75 * this.camera.k) : this.torchOf(l.kind).list,
        pose,
        l.x,
        l.y,
        l.z - (vessel ? 0.4 : 0),
        lean,
        vessel ? { glow, near: l.flame > 0.4 ? 0.45 : 0.03 } : { glow },
      )
    }
  }
  // 風と、体が押しのける草。隠れている者の居場所は、草の動きにも出さない。
  private stir(g: Game, h: Was, k: number, dt: number) {
    const seconds = (g.tick + k) / rate,
      walkers = g.active
        .filter((f) => !f.hidden && !f.form['hidden'] && !(f.aloft ?? 0) && f.layer === h.layer)
        .map((f) => {
          const p = this.place(f.id, f, k)
          return Object.assign({ r: partGrass(this.air, g, f, p, h, k, this.seen(f.id)) }, p)
        })
    walkers.push({ ...h, r: 0.3 })
    const { data } = this.breeze.update(h, seconds, dt, g.state.weather.wind, walkers)
    return { data, seconds }
  }
  // 鬼火の膜。燃え上がる前には、膨らんで白くなる。消える時は、縮みながら落ちる。
  private veil(
    f: Foe,
    at: readonly [number, number, number],
    fade: number,
    seconds: number,
    now: number,
  ) {
    const gone = f.dead === undefined ? 0 : clamp((now - f.dead) / 22)
    if (gone >= 1) return
    const lit = f.form['lit'] ?? 0.4,
      a = f.act,
      swell = a
        ? a.t < a.beat[0]
          ? (a.t / a.beat[0]) ** 2
          : clamp(1.6 - (a.t - a.beat[0]) / 12)
        : 0,
      wide = 0.56 * (0.7 + 0.3 * clamp(lit * 1.6)) * (1 + 0.75 * swell) * (1 - 0.6 * gone),
      bright = (0.85 + 0.35 * lit) * (1 - gone) + 0.5 * swell
    const list = wispOf(wide * this.camera.k),
      pose = seconds * (4.5 + 5 * lit + 9 * swell) + (f.seed % 12)
    // 動く向きの後ろへ、糸がなびく。
    const ca = Math.cos(this.eye.angle),
      sa = Math.sin(this.eye.angle)
    this.air.flame(
      list,
      pose,
      at[0],
      at[1],
      at[2] - 0.2 - 0.6 * gone ** 2,
      clamp((f.vx * ca - f.vy * sa) * 1.6, -5, 5),
      {
        alpha: fade * clamp(lit * 3) * (1 - gone),
        tint: [bright, bright, bright],
      },
    )
  }
  // 手に持つ火と蝋燭。引いた画面では、倍率に合う小さな絵へ替える。
  private torchOf(kind: string) {
    const { k } = this.camera
    if (kind === 'candle')
      return { list: frames[k > 36 ? 'candle' : k > 20 ? 'candleMid' : 'candleFar'], down: 0.06 }
    return k > 36 ? { list: frames.flame, down: 0.06 } : { list: fireOf(0.23 * k), down: 0.02 }
  }
  private ids = new Map<string, number>()
  private idOf(id: string) {
    let n = this.ids.get(id)
    if (!n) this.ids.set(id, (n = this.ids.size + 1))
    return n
  }
  private person(s: Subject, seconds: number): Drawn | undefined {
    const shown = this.carver.shown(s)
    return shown && this.cast.draw(this.bodies, shown, seconds)
  }
  seen(id: string) {
    return this.shown.get(id) ?? false
  }
  hearing(g: Game, paused: boolean): Hearing {
    const { state } = g,
      h = state.hero,
      hour = hourOf(state)
    const { crowd, ...pursuit } = pressure(g, this.shown)
    const near = (r: number, test: (l: Game['lamps'][number]) => boolean) =>
      g.lamps.reduce(
        (v, l) => (test(l) ? Math.max(v, clamp(1 - Math.hypot(l.x - h.x, l.y - h.y) / r)) : v),
        0,
      )
    let water = 0
    if (!h.layer)
      for (let i = 0; i < 12; i++) {
        const a = i * 0.5236,
          r = 3 + (i % 3) * 5
        if (g.space.water(0, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r) !== dry)
          water = Math.max(water, 1 - r / 18)
      }
    return {
      x: h.x,
      y: h.y,
      z: h.z,
      right: -this.eye.angle,
      region: state.region || 'road',
      indoors: !!g.site.room({ ...h, z: h.z + 0.2 }),
      under: h.layer > 0,
      day: daylight(hour),
      weather: state.weather.kind,
      wind: state.weather.wind,
      gust: gust(g.tick / rate, h.x, h.y),
      ...pursuit,
      vein: stageOf(h.vein),
      swarm: this.swarm,
      health: h.hp / 100,
      near: clamp(1 - Math.hypot(h.x - places.city.x, h.y - places.city.y) / 700),
      stakes: state.stakes.length,
      around: {
        water,
        fire: near(9, (l) => l.kind === 'fire' || l.kind === 'blaze'),
        trees: ['forest', 'village', 'flower'].includes(state.region) ? 0.8 : 0.3,
        blood: near(8, (l) => l.kind === 'blood'),
        crowd,
      },
      lull: !!state.ashore,
      paused,
    }
  }
  // 主人公の体と、降ろされた時に見える舟だけを、読み込みの間に先に彫っておく。
  carve(g: Game) {
    const h = this.place('hero', g.state.hero, 1)
    return [heroSubject(g, h, 1, 0), ...(leaving(g, 1, 0)?.riders ?? [])]
      .map((s) => this.carver.ready(s))
      .every(Boolean)
  }
}
const lightning = (t: number) => {
  const n = Math.floor(t / 7),
    at = Math.abs(Math.sin(n * 91.7)) * 6,
    u = t - n * 7 - at
  return u < 0 || u > 0.5 ? 0 : Math.max(0, Math.sin(u * 40)) * (1 - u * 2)
}
