import { wrap } from '../core/math.ts'
import { harvest, stock, type Goods } from './core/carvings.ts'
import { birth, type Puppet } from './core/puppet.ts'
import { Volumes } from './core/volume.ts'
import { bearer } from './dead/bearer.ts'
import { crawler } from './dead/crawler.ts'
import { paired } from './dead/paired.ts'
import { runner, walker } from './dead/walker.ts'
import { beasts } from './foe/beasts.ts'
import { giants } from './foe/giants.ts'
import { people } from './foe/people.ts'
import { elsa } from './folk/elsa.ts'
import { folk, resident } from './folk/index.ts'
import { hero, heroes } from './hero/index.ts'
import type { Drawn } from './motion/human.ts'
import { skiff } from './skiff.ts'
import type { Subject } from './subject.ts'

// 人物と敵の体。種類（Subject.kind）ごとに Body を一つ用意し、bodies に登録する。
//
// 新しい体を足すとき:
// 1. 部品を彫る。core/sculpt.ts の形（ball, limb, lathe, join, carved …）と core/ink.ts の色を重ね、
//    once(鍵, 作り方) で一度だけ作る。関節が原点、骨は下（-z）、前が +x、右が +y。
// 2. 人型なら core/figure.ts の parts() と Bones で Build を作り、Pose（腰、背、手足の先の位置）を
//    assemble() に渡す。人型でない体は、core/rig.ts の frame, chain, reach, bone で行列を作り、
//    out.put(断面, 行列, 染料) を並べる。
// 3. 動きの続きは Puppet に覚える。draw の初めに advance() を呼ぶと、進んだ距離から歩みの位相が決まる。
//    足は motion/step.ts の stride() で送り、周期には advance() と同じ距離を渡すと滑らない。
//    姿勢の種類が変わるときは change() と ease() で前の姿勢から混ぜる。
// 4. 起き上がった人型は dead/risen.ts の husk() に体と服と歩き方を渡せば、気づく、走る、掴む、
//    倒れる、起き上がる、暮らしの続きまで動く。
export type Body = {
  // 一体を描き、手や灯りの位置を返す。m はその一体の前の姿の記憶。
  draw: (out: Volumes, s: Subject, seconds: number, m: Puppet) => Drawn
  // 先に彫っておく姿。省くと、立ち姿だけを描いて必要な断面を集める。
  models?: (s: Subject) => readonly Partial<Subject>[]
}
// 鞘から抜いた剣を描く姿。
const brandished = { name: 'slash', t: 1, wind: 1, hit: 1, rest: 1 }
export const bodies: Record<string, Body> = {
  ...Object.fromEntries(
    heroes.map((k): [string, Body] => [
      k,
      { draw: hero, models: (s) => (s.right?.item === 'sword' ? [{}, { act: brandished }] : [{}]) },
    ]),
  ),
  // 住民は、死後の姿（form.risen）も先に彫る。
  ...Object.fromEntries(
    folk.map((k): [string, Body] => [
      k,
      { draw: resident, models: () => [{}, { form: { risen: 1 } }] },
    ]),
  ),
  elsa: { draw: elsa, models: () => [{}, { guard: true }, { form: { dark: 1 } }] },
  walker: { draw: walker },
  runner: { draw: runner },
  crawler: { draw: crawler },
  paired: { draw: paired },
  bearer: { draw: bearer },
  ...people,
  ...beasts,
  ...giants,
  // タイトルとクラス選択の、護送の舟。
  skiff: { draw: skiff },
}
export const register = (more: Record<string, Body>) => Object.assign(bodies, more)
const plain = (kind: string, seed: number): Subject => ({
  id: 'models',
  kind,
  seed,
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
})
export class Cast {
  private puppets = new Map<string, Puppet>()
  draw(out: Volumes, s: Subject, seconds: number): Drawn {
    let m = this.puppets.get(s.id)
    // 読み込みなどで時刻が戻ったとき、前の姿を引き継がない。
    if (!m || m.seed !== s.seed || seconds < m.time - 0.5) {
      m = birth(s, seconds)
      this.puppets.set(s.id, m)
    }
    const body = bodies[s.kind]
    if (!body) throw new Error(`体の種類 ${s.kind} がない`)
    // 歩みや仕事の手を止めても、体は鼓動に向く。背後からの攻撃の判定と向きを合わせる。
    if (s.quell !== undefined && Math.abs(wrap(s.facing - m.angle)) > 1e-6) m.angle = s.facing
    return body.draw(out, s, s.quell === undefined ? seconds : m.time, m)
  }
  // いなくなった者の記憶を捨てる。
  forget(id: string) {
    this.puppets.delete(id)
  }
  // 種類と個体に必要な断面を彫って返す。別スレッドで呼び、受け取った側は stock() に渡す。
  static models(kind: string, seed: number, state: Partial<Subject> = {}): Goods {
    const body = bodies[kind]
    if (!body) return []
    const base = { ...plain(kind, seed), ...state }
    return harvest(() => {
      for (const more of body.models?.(base) ?? [{}]) {
        const s = { ...base, ...more }
        body.draw(new Volumes(), s, 1, birth(s, 0))
      }
    })
  }
}
export { stock, Volumes, type Drawn, type Goods, type Subject }
export type { Act, Held, Mind } from './subject.ts'
