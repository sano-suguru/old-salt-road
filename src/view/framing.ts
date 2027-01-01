import { looseStakes } from '../art/parts/relics.ts'
import { chase, clamp, smooth, toward, wrap, type Spot } from '../core/math.ts'
import { cosB, sinB } from '../render/screen.ts'
import type { Sight } from '../render/sight.ts'
import { foeOf } from '../sim/data/foes.ts'
import type { Game } from '../sim/game.ts'
import { rate, type Foe } from '../sim/state.ts'
import { begun, done, ends } from '../world/fall.ts'
import { falls } from '../world/regions/falls.ts'
import { partOf, type Item, type Site } from '../world/site.ts'
import { dir8, ladder, steps } from './camera.ts'

// 画面の引きと寄せ、遠くの大きな物へのずらし。何が見えているかだけで決め、遊びの側へは戻さない。
export type Around = {
  indoors: boolean
  under: boolean
  fight: boolean
  // 引いて見せると決めた場所。
  vast: boolean
  falling?: boolean
  // 巨大な敵か、大きな建物の前。
  grand: boolean
  // 見上げるほど高い塔の近く。
  tall: boolean
  // 家より高い敵のそば。戦いの間も、頭が画面に入るまで引く。
  loom: number
  narrow: boolean
}
// 部屋の出入りと追跡はすぐに、眺めの良し悪しは続いた時だけ切り替える。
const patience = { grand: 0.5, back: 1.6, narrow: 0.8, fight: 0.2 } as const
export class Framing {
  private mood = 0
  private held = 0
  step(a: Around, dt: number) {
    const base = a.indoors || a.under ? steps.indoors : steps.open
    const usual = a.fight
      ? a.loom
        ? -a.loom
        : 0
      : a.tall && !a.indoors
        ? -2
        : a.grand || (a.vast && !a.indoors)
          ? -1
          : a.narrow
            ? 1
            : 0
    // 地下の広間や戦闘で引く分も同時に切り替える。基準だけ先に変えると一瞬二重に引く。
    const cave = a.under && !a.indoors && (a.fight || a.vast) ? steps.open - steps.indoors : 0
    // 着地を見届ける前に、追跡によって倒れる先が画面から外れないようにする。
    const want = a.falling ? Math.min(-1, usual, this.mood) : usual + cave
    if (want === this.mood) this.held = 0
    else {
      this.held += dt
      const wait = a.fight
        ? patience.fight
        : want < 0
          ? patience.grand
          : want > 0
            ? patience.narrow
            : patience.back
      if (this.held > wait) {
        this.mood = want
        this.held = 0
      }
    }
    // 広間へ寄せる、廊下で引くといった、場所に合わない組み合わせは作らない。
    const mood = this.mood > 0 && base !== steps.indoors ? 0 : this.mood
    return base + mood
  }
  reset() {
    this.mood = 0
    this.held = 0
  }
}

// 遠くからでも形の分かる建物と、そこから引き始める距離。0は向きだけに使う。
const sights: Readonly<Record<string, number>> = {
  cathedralHallA: 27,
  cathedralHallB: 27,
  cathedralHallC: 27,
  gatehouse: 30,
  keepA: 24,
  keepC: 24,
  siegeBase: 18,
  siegeFallen: 18,
  headframe: 16,
  ...Object.fromEntries(looseStakes.map((name) => [name, 0])),
  stakeDriven: 0,
  greatTrunk: 0,
  chapelSunken: 0,
  watchtower: 0,
}
// 見上げるほど高い塔と、頂の高さ。近づくと大きく引き、頂が画面に入るまで中心を上げる。
const towers: Readonly<Record<string, number>> = { bloodTower: 19, eyeTower: 17.5, eyeStump: 9.4 }
const under = { near: 27, k: ladder[steps.open - 2]!, half: 164, most: 80 } as const
const looming = { tall: 6, near: 20, k: ladder[steps.open - 1]!, most: 70 } as const
// 高さ top の頂が画面の上の端に届くまで、中心を上げる長さ（画素）。
const lift = (k: number, back: number, top: number, most: number) =>
  clamp(k * (back * sinB + top * cosB) - under.half, 0, most) / sinB
const lists = new WeakMap<Site, readonly Item[]>()
const landmarks = (site: Site) => {
  let list = lists.get(site)
  if (!list)
    lists.set(
      site,
      (list = site.items.filter((it) => !it.layer && (it.part in sights || it.part in towers))),
    )
  return list
}
// 画面からはみ出すほど大きい敵か。
export const giant = (kind: string) => {
  const d = foeOf(kind)
  return kind === 'wyvern' || ((d.size === 'large' || d.size === 'boss') && d.tall > 3.2)
}
type Eyes = { layer: number; x: number; y: number; z: number }
// 建物の手前まで、目を遮る物がないか。
function open(g: Game, eye: Eyes, it: Item) {
  const p = partOf(it.part),
    r = (Math.max(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1]) / 2) * it.size + 1.5,
    d = Math.hypot(it.x - eye.x, it.y - eye.y)
  if (d < r) return true
  const t = g.space.ray(eye.layer, { ...eye, z: eye.z + 2.6 }, { x: it.x, y: it.y, z: it.z + 4 })
  return d * (1 - t) < r
}
// 今いる所の幅。壁までの距離は、視界を求めた時の値を使う。
export function narrow(sight: Pick<Sight, 'free'>, was = false) {
  let least = 99,
    long = 0
  for (const a of dir8) {
    const w = sight.free(a) + sight.free(a + Math.PI)
    if (w >= least) continue
    least = w
    long = sight.free(a + Math.PI / 2) + sight.free(a - Math.PI / 2)
  }
  return least < (was ? 3.6 : 2.9) && long > Math.max(5, least * 2.2)
}
// 土煙の中で足場を見つけた頃に、徐々に進行方向へ戻す。
export function tumbling(g: Game) {
  const h = g.state.hero
  if (h.layer || h.dead !== undefined) return undefined
  for (const f of falls) {
    const start = g.flag(begun(f))
    if (!start) continue
    const landed = g.flag(done(f)) ? (g.tick - start - ends(f)) / rate : 0
    if (landed >= 1.25) continue
    const mid = (f.hit.from + f.hit.to) / 2,
      x = f.x + Math.cos(f.turn) * mid - h.x,
      y = f.y + Math.sin(f.turn) * mid - h.y,
      d = Math.hypot(x, y)
    if (d >= 26) continue
    const k =
      Math.min(0.5, 5 / Math.max(1, d)) * (1 - smooth(20, 26, d)) * (1 - smooth(0.55, 1.25, landed))
    return { x: x * k, y: y * k }
  }
  return undefined
}

const slowly = 0.25
export class Watch {
  private framing = new Framing()
  private layer = 0
  private next = 0
  private seen = -9
  private grand = false
  private tall = false
  private loom = 0
  private tight = false
  private pull: Spot = { x: 0, y: 0 }
  private raise: Spot = { x: 0, y: 0 }
  private lean: Spot = { x: 0, y: 0 }
  reset(layer = 0) {
    this.layer = layer
    this.framing.reset()
    this.next = 0
    this.seen = -9
    this.grand = this.tall = this.tight = false
    this.loom = 0
    this.pull = this.raise = this.lean = { x: 0, y: 0 }
  }
  // 大きさの段と、画面の画素で測ったずれを返す。
  look(
    g: Game,
    eye: Eyes,
    sight: Sight,
    shown: (f: Foe) => boolean,
    where: { indoors: boolean; under: boolean; angle: number },
    seconds: number,
    dt: number,
  ) {
    // 階を移った直後に、前の階で見えていた大きな敵や建物へ引き寄せない。
    if (this.layer !== eye.layer) this.reset(eye.layer)
    const { hero } = g.state,
      fight =
        g.active.some((f) => f.mind === 'chase' && f.dead === undefined && shown(f)) ||
        g.tick - hero.hurt < 3 * rate
    if (seconds >= this.next || seconds < this.next - 1) {
      this.next = seconds + slowly
      this.survey(g, eye, sight, shown, where, seconds)
    }
    const vast = g.site.zones.some(
      (z) =>
        z.wide &&
        z.layer === eye.layer &&
        g.site.shown(z) &&
        Math.hypot(z.x - eye.x, z.y - eye.y) < z.r,
    )
    const fall = where.indoors ? undefined : tumbling(g)
    const step = this.framing.step(
      {
        ...where,
        falling: !!fall,
        fight,
        vast,
        grand: this.grand,
        tall: this.tall,
        loom: this.loom,
        narrow: this.tight,
      },
      dt,
    )
    // 屋根より高い敵は、気づかれる前から全身を画面に入れる。
    const to =
      hero.dead !== undefined ? { x: 0, y: 0 } : fight || this.loom > 1 ? this.raise : this.pull
    this.lean = { x: chase(this.lean.x, to.x, 1.3, dt), y: chase(this.lean.y, to.y, 1.3, dt) }
    return { step, lean: this.lean, fall }
  }
  private survey(
    g: Game,
    eye: Eyes,
    sight: Sight,
    shown: (f: Foe) => boolean,
    { indoors, angle }: { indoors: boolean; angle: number },
    seconds: number,
  ) {
    let best = 0,
      loom = 0,
      up = 0
    const pull = { x: 0, y: 0 }
    const attract = (p: Spot, weight: number) => {
      const d = Math.hypot(p.x - eye.x, p.y - eye.y),
        // すぐそばの物は、もう画面に入っている。
        w = weight * clamp((d - 5) / 8) * clamp((52 - d) / 16)
      if (w <= best) return
      best = w
      const a = toward(eye, p)
      pull.x = Math.cos(a) * w
      pull.y = Math.sin(a) * w
    }
    for (const f of g.active) {
      if (f.dead !== undefined || !giant(f.kind) || !shown(f)) continue
      this.seen = seconds
      attract(f, 46)
      const top = foeOf(f.kind).tall + (f.aloft ?? 0),
        tower = top > 16
      // 家の中からは、屋根より高い体は見えない。
      if (
        top < looming.tall ||
        (tower && indoors) ||
        Math.hypot(f.x - eye.x, f.y - eye.y) > looming.near * (tower ? 1.5 : 1)
      )
        continue
      loom = Math.max(loom, tower ? 2 : 1)
      const back = (eye.x - f.x) * Math.sin(angle) + (eye.y - f.y) * Math.cos(angle)
      up = Math.max(
        up,
        lift(tower ? under.k : looming.k, back, f.z + top - eye.z, tower ? 150 : looming.most),
      )
    }
    this.loom = loom
    this.raise = { x: -Math.sin(angle) * up, y: -Math.cos(angle) * up }
    let front = false,
      high = false
    if (!indoors && !eye.layer)
      for (const it of landmarks(g.site)) {
        const d = Math.hypot(it.x - eye.x, it.y - eye.y)
        if (d > 52 || !g.site.shown(it) || !open(g, eye, it)) continue
        const top = towers[it.part]
        if (top) {
          if (d > under.near) continue
          high = true
          if (Math.abs(wrap(toward(eye, it) - g.state.hero.facing)) > 1.9) continue
          // 頂が画面の上の端に届くまで。手前に立つ塔は、もう下の方に見えている。
          const back = (eye.x - it.x) * Math.sin(angle) + (eye.y - it.y) * Math.cos(angle),
            rise = lift(under.k, back, top, under.most)
          if (rise <= best) continue
          best = rise
          pull.x = -Math.sin(angle) * best
          pull.y = -Math.cos(angle) * best
          continue
        }
        // 背を向けている建物へは寄せない。
        if (Math.abs(wrap(toward(eye, it) - g.state.hero.facing)) < 1.9) attract(it, 34)
        front ||= d < sights[it.part]!
      }
    this.pull = pull
    // 向きを変えて見失っても、すぐには戻さない。
    this.tall = high || loom > 1
    this.grand = front || seconds - this.seen < 3
    this.tight = (indoors || eye.layer > 0) && narrow(sight, this.tight)
  }
}
