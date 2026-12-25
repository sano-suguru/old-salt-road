import { once } from './carvings.ts'
import { bone as ivory, gore, grain, pit } from './ink.ts'
import {
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  reach,
  scaleOf,
  square,
  type Frame,
  type Vec,
} from './rig.ts'
import { ball, join, limb, sculpt } from './sculpt.ts'
import type { Bob } from './sway.ts'
import type { Dress, Volume, Volumes } from './volume.ts'

export type Pair<T> = [T, T]
// 腰、背、首の角度と、手足の先の位置。前が x、右が y、地面が z=0。左右は [左, 右]。
// 角度は [前へ倒す, 右へ傾ける, 右へ回す]。
export type Pose = {
  hips: Vec
  hipTurn: Vec
  spine: Vec
  neck: Vec
  feet: Pair<Vec>
  toes: Pair<Vec>
  hands: Pair<Vec>
  // 肘と膝を張り出す向き。
  elbows: Pair<Vec>
  knees: Pair<Vec>
  grip: Pair<boolean>
  skirt: number
  // 1で、首の角度を胴ではなく地面に対して決める。走る間も顔が揺れない。
  lock: number
  // 足先と膝の正面。抱き合った二人のように、体の向きと進む向きが違うときに使う。
  face: number
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const pair = (a: Pair<Vec>, b: Pair<Vec>, t: number): Pair<Vec> => [
  blend(a[0], b[0], t),
  blend(a[1], b[1], t),
]
export const between = (a: Pose, b: Pose, t: number): Pose => ({
  hips: blend(a.hips, b.hips, t),
  hipTurn: blend(a.hipTurn, b.hipTurn, t),
  spine: blend(a.spine, b.spine, t),
  neck: blend(a.neck, b.neck, t),
  feet: pair(a.feet, b.feet, t),
  toes: pair(a.toes, b.toes, t),
  hands: pair(a.hands, b.hands, t),
  elbows: pair(a.elbows, b.elbows, t),
  knees: pair(a.knees, b.knees, t),
  grip: t < 0.5 ? a.grip : b.grip,
  skirt: mix(a.skirt, b.skirt, t),
  lock: mix(a.lock, b.lock, t),
  face: mix(a.face, b.face, t),
})

// 関節の位置。寸法は m で、体の大きさは root の倍率で変える。
export type Bones = {
  // 立ったときの腰と足首の高さ、股関節の左右の幅。
  hip: number
  ankle: number
  apart: number
  thigh: number
  shin: number
  waist: number
  // 首の付け根（胴の座標）と、頭の倍率。
  neck: Vec
  head: number
  shoulders: Pair<Vec>
  upper: number
  fore: number
  // 腰を前へ倒したときに、裾が真下へ戻る割合。
  flow: number
}
export type Parts = {
  readonly pelvis: Volume
  readonly torso: Volume
  readonly head: Volume
  readonly arms: Pair<Volume>
  // 前腕と手。開いた形と、物を握った形。
  readonly open: Pair<Volume>
  readonly grip: Pair<Volume>
  readonly thighs: Pair<Volume>
  readonly shins: Pair<Volume>
  readonly feet: Pair<Volume>
}
// 部位の彫り方。side は -1 が左、1 が右。
export type Makers = {
  pelvis: () => Volume
  torso: () => Volume
  head: () => Volume
  arm: (side: number) => Volume
  hand: (side: number, grip: boolean) => Volume
  thigh: (side: number) => Volume
  shin: (side: number) => Volume
  foot: (side: number) => Volume
}
const lazy = <T>(get: () => T) => {
  let value: T | undefined
  return () => (value ??= get())
}
// 使うまで彫らない部位の組。even は脚の左右を同じ形で済ませる。
export function parts(key: string, make: Makers, even = false): Parts {
  const one = (name: string, f: () => Volume) => lazy(() => once(`${key}/${name}`, f))
  const two = (name: string, f: (side: number) => Volume, same = false) =>
    lazy((): Pair<Volume> => {
      const left = once(`${key}/${name}0`, () => f(-1))
      return [left, same ? left : once(`${key}/${name}1`, () => f(1))]
    })
  const get = {
    pelvis: one('pelvis', make.pelvis),
    torso: one('torso', make.torso),
    head: one('head', make.head),
    arms: two('arm', make.arm),
    open: two('open', (s) => make.hand(s, false)),
    grip: two('grip', (s) => make.hand(s, true)),
    thighs: two('thigh', make.thigh, even),
    shins: two('shin', make.shin, even),
    feet: two('foot', make.foot, even),
  }
  return {
    get pelvis() {
      return get.pelvis()
    },
    get torso() {
      return get.torso()
    },
    get head() {
      return get.head()
    },
    get arms() {
      return get.arms()
    },
    get open() {
      return get.open()
    },
    get grip() {
      return get.grip()
    },
    get thighs() {
      return get.thighs()
    },
    get shins() {
      return get.shins()
    },
    get feet() {
      return get.feet()
    },
  }
}

export type Placed = {
  root: Frame
  hips: Frame
  // 裾を付ける向き。腰を倒しても裾は真下へ戻ろうとする。
  skirt: Frame
  torso: Frame
  head: Frame
  // 手首の行列。掌は palm() で求める。
  hands: Pair<Frame>
  // 膝と足首。
  legs: Pair<Pair<Vec>>
  size: number
  sway: number
}
export type Bobs = Record<string, Bob>
export type Piece = readonly [Volume, Frame]
// 髪、裾、下げ物のように、部位に遅れて付いてくる部品。
export type Trail = (at: Placed, bobs: Bobs, dt: number) => readonly Piece[]
export type Build = { bones: Bones; parts: Parts; trail: Trail }
export type Missing = readonly string[] | undefined

export const palm = (hand: Frame): Vec => at(hand, [0.012, 0, -0.05])

// 失った部位の付け根。骨の先を赤い肉から少しだけ出す。
const stump = () =>
  once('stump', () =>
    sculpt(
      grain,
      [-0.08, -0.08, -0.09],
      [0.08, 0.08, 0.05],
      [
        {
          field: ball(0, 0, 0, 0.05, 0.05, 0.045),
          ink: (_x, _y, z) => (z < -0.03 ? pit : gore(1)),
        },
        {
          field: join(0.004, limb(0, 0, 0, 0.004, 0, -0.06, 0.0155, 0.0149)),
          ink: ivory(1.2),
        },
      ],
    ),
  )

// 姿勢から部位の行列を求めて並べる。
export function assemble(
  out: Volumes,
  { bones, parts: body, trail }: Build,
  dress: Dress,
  root: Frame,
  pose: Pose,
  bobs: Bobs,
  dt: number,
  lost?: Missing,
  // 腕を伸ばす割合。
  long: readonly [number, number] = [1, 1],
): Placed {
  const size = scaleOf(root)
  const put = (v: Volume, m: Frame) => out.put(v, m, dress)
  const gone = (name: string) => !!lost?.includes(name)
  const hips = chain(root, frame(...pose.hips, pose.hipTurn[2], pose.hipTurn[0], pose.hipTurn[1]))
  const torso = chain(hips, frame(0, 0, bones.waist, pose.spine[2], pose.spine[0], pose.spine[1]))
  const flat = pose.face ? chain(root, frame(0, 0, 0, pose.face)) : root
  const ahead = along(flat, [1, 0, 0])
  const leg = (i: 0 | 1): Pair<Vec> => {
    const side = i ? 1 : -1,
      hip = at(hips, [0, bones.apart * side, 0])
    const [knee, ankle] = reach(
      hip,
      at(root, pose.feet[i]),
      bones.thigh * size,
      bones.shin * size,
      along(root, pose.knees[i]),
    )
    if (gone('legs') || gone(i ? 'legR' : 'legL')) {
      if (!gone('legs')) put(stump(), bone(hip, knee, ahead, size * 1.5))
      return [knee, ankle]
    }
    put(body.thighs[i], bone(hip, knee, ahead, size))
    put(body.shins[i], bone(knee, ankle, ahead, size))
    const [pitch, roll, yaw] = pose.toes[i]
    put(
      body.feet[i],
      chain(flat, frame(0, 0, 0, yaw, pitch, roll))
        .slice(0, 9)
        .concat(ankle),
    )
    return [knee, ankle]
  }
  const legs: Pair<Pair<Vec>> = [leg(0), leg(1)]
  const skirt = bones.flow
    ? chain(hips, frame(0, 0, 0, 0, pose.skirt - pose.hipTurn[0] * bones.flow))
    : hips
  put(body.pelvis, skirt)
  put(body.torso, torso)
  let head = chain(torso, frame(...bones.neck, pose.neck[2], pose.neck[0], pose.neck[1]))
  if (pose.lock > 0.01) {
    const fixed = chain(root, frame(0, 0, 0, pose.neck[2], pose.neck[0], pose.neck[1]))
    head = square(
      head.map((v, i) => (i < 9 ? v + (fixed[i]! - v) * pose.lock : v)),
      size,
    )
  }
  if (bones.head !== 1) head = chain(head, frame(0, 0, 0, 0, 0, 0, bones.head))
  if (gone('head')) put(stump(), chain(head, frame(0, 0, 0.03, 0, Math.PI)))
  else put(body.head, head)
  const arm = (i: 0 | 1): Frame => {
    const shoulder = at(torso, bones.shoulders[i])
    const k = size * long[i]
    const [elbow, wrist] = reach(
      shoulder,
      at(root, pose.hands[i]),
      bones.upper * k,
      (bones.fore + 0.05) * k,
      along(root, pose.elbows[i]),
    )
    const drawn = (from: Vec, to: Vec) => {
      const m = bone(from, to, ahead, size)
      if (long[i] !== 1) for (let j = 6; j < 9; j++) m[j]! *= long[i]
      return m
    }
    const fore = drawn(elbow, wrist)
    if (gone(i ? 'armR' : 'armL')) put(stump(), bone(shoulder, elbow, ahead, size * 1.3))
    else {
      put(body.arms[i], drawn(shoulder, elbow))
      put((pose.grip[i] ? body.grip : body.open)[i], fore)
    }
    return fore.slice(0, 9).concat(wrist)
  }
  const hands: Pair<Frame> = [arm(0), arm(1)]
  const placed: Placed = {
    root,
    hips,
    skirt,
    torso,
    head,
    hands,
    legs,
    size,
    // 倒れた姿勢では裾の傾きが大きな負の値になるので、下側も止める。
    sway: Math.max(-0.12, Math.min(0.12, pose.skirt * 3)),
  }
  for (const [v, m] of trail(placed, bobs, dt)) put(v, m)
  return placed
}

// 着いた足が地面から浮かないよう、脚が伸び切る高さより腰を下げる。
export function settle(pose: Pose, bones: Bones) {
  const length = (bones.thigh + bones.shin) * 0.995
  let top = Infinity
  for (const i of [0, 1] as const) {
    const [x, y, z] = pose.feet[i]
    const away = Math.hypot(x - pose.hips[0], y - pose.hips[1] - (i ? bones.apart : -bones.apart))
    top = Math.min(top, z + Math.sqrt(Math.max(0.1, length ** 2 - away ** 2)))
  }
  if (pose.hips[2] > top) pose.hips = [pose.hips[0], pose.hips[1], top]
}
