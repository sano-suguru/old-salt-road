import type { Game } from '../game/model'
import { buildings } from '../world/district'
import { lowland } from '../world/elevation'
import { sceneryRevision } from '../world/space'
import { land } from './country'
import { raiseLand } from './elevation'
import { Paint, sparse, type Camera } from './paint'

type Origin = { x: number; y: number; floor: number }
class Sheet {
  key = ''
  world: Game | undefined
  readonly soil = new Paint()
  // 川面は波と反射を毎回求めるため、地面と分けて持つ。
  readonly waves = new Paint()
  river = 0
  constructor() {
    this.soil.waterFaces = this.waves
  }
  draw(g: Game, c: Camera, origin: Origin, key: string, hills: boolean, reach: number) {
    const basis = { ...c, x: origin.x, y: origin.y }
    this.world = g
    this.key = key
    this.soil.start(basis, 0)
    this.soil.hills = hills
    this.waves.start(basis, 0)
    land(this.soil, g, basis, buildings(g, origin, reach), this.waves)
    if (hills) {
      raiseLand(this.soil)
      raiseLand(this.waves)
    }
    this.river = this.waves.count
  }
}
// 草地、街道、川面は1 mごとの同じ原点を使う。建具だけが変わったときは、
// 直前の地面を傾斜補正の済んだ状態で写す。
// 歩いて次の区画へ移る時は、着く前のフレームで地面だけを用意し、組み直しを二回に分ける。
export class Terrain {
  private sheets: [Sheet, Sheet] = [new Sheet(), new Sheet()]
  private last = { x: 0, y: 0 }
  private ahead = ''
  get current() {
    return this.sheets[0]
  }
  private name(g: Game, c: Camera, o: Origin, hills: boolean, reach: number) {
    return [
      o.x,
      o.y,
      o.floor,
      c.angle,
      c.k,
      sparse(c),
      hills,
      sceneryRevision(g),
      ...buildings(g, o, reach).map((h) => h.id),
    ].join('/')
  }
  private fits(sheet: Sheet, g: Game, key: string) {
    return sheet.world === g && sheet.key === key
  }
  // この区画の地面。先に用意してあれば入れ替えるだけで済む。
  at(g: Game, c: Camera, o: Origin, hills: boolean, reach: number) {
    const key = this.name(g, c, o, hills, reach)
    if (!this.fits(this.sheets[0], g, key)) {
      this.sheets.reverse()
      if (!this.fits(this.sheets[0], g, key)) this.sheets[0].draw(g, c, o, key, hills, reach)
    }
    return this.sheets[0]
  }
  // 今の速さで少し先に入る区画の地面を、組み直しのないフレームで描いておく。
  prepare(g: Game, c: Camera, o: Origin, locate: (x: number, y: number) => Origin, reach: number) {
    const u = c.x - this.last.x,
      v = c.y - this.last.y
    this.last = { x: c.x, y: c.y }
    if ((!u && !v) || Math.hypot(u, v) > 0.4) return
    const next = locate(c.x + u * 12, c.y + v * 12)
    if (next.x === o.x && next.y === o.y) return
    // 一帯が平らかどうかは区画に入る瞬間の視点で決まる。違えば着いた時に描き直す。
    const hills = !next.floor && !lowland(c.x, c.y, reach - 2)
    // 近い区画に寄ったままの間、同じ照合を毎フレーム繰り返さない。
    const ahead = [next.x, next.y, c.angle, c.k, hills, sceneryRevision(g)].join('/')
    if (ahead === this.ahead) return
    this.ahead = ahead
    const key = this.name(g, c, next, hills, reach)
    if (this.sheets.some((s) => this.fits(s, g, key))) return
    this.sheets[1].draw(g, c, next, key, hills, reach)
  }
}
