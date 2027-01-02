import { summit } from './climb.ts'
import { clamp, dist, least, toward, turnTo, wrap } from '../core/math.ts'
import { dry } from '../world/land.ts'
import { tended } from './stairs.ts'
import { bank, climbStep, slowed } from '../world/space.ts'
import { count, load, take } from './bag.ts'
import { vigor } from './body.ts'
import { itemOf } from './data/items.ts'
import { foeOf } from './data/foes.ts'
import { tumble } from './foes/move.ts'
import type { Game } from './game.ts'
import { bleeding, harmHero } from './hurt.ts'
import { throb } from './quell.ts'
import { lay } from './lay.ts'
import type { Input } from './input.ts'
import { approach, picked } from './pick.ts'
import { armOf, begin, charge, follow, hurtFoe, shoot, shove } from './strike.ts'
import { rate, stageOf, type Foe, type Hero } from './state.ts'
import { print } from './tracks.ts'

// 主人公の動き。歩き、しゃがみ、走り、梯子、落下、攻撃、組み付かれた時の振りほどき。
const dt = 1 / rate
const paces = { crouch: 1.15, walk: 2.35, run: 4.75 }
const heroR = 0.27
const deedTicks = {
  shove: [5, 3, 8],
  dodge: [2, 8, 7],
  throw: [9, 2, 9],
  cast: [10, 5, 15],
  coat: [16, 6, 12],
  quell: [18, 2, 14],
  eat: [10, 16, 10],
  drink: [10, 16, 10],
} as const
export function act(
  h: Hero,
  name: keyof typeof deedTicks,
  o: Partial<NonNullable<Hero['act']>> = {},
) {
  delete h.task
  h.act = { name, t: 0, beat: [...deedTicks[name]], struck: [], ...o }
}
export function moveHero(g: Game, i: Input) {
  const { state, space } = g,
    h = state.hero
  if (h.dead !== undefined) {
    // 突き飛ばされた勢いは、倒れた地面で止まる。
    h.vx *= 0.82
    h.vy *= 0.82
    slide(g, h)
    if (g.tick - h.dead < 24) lay(g, h, 0.08)
    return
  }
  if (h.stagger > 0) h.stagger--
  if (h.act?.name === 'climb' && h.act.form) {
    over(h, h.act.form)
    return
  }
  h.stone = Math.max(0, h.stone - dt / 7)
  if (h.act?.name === 'rise') {
    waking(g, h, i)
    return
  }
  if (h.held) {
    struggle(g, h, i)
    return
  }
  // 掴んだ相手が倒れるかよろめけば、もがく動作も終わる。
  if (h.act?.name === 'caught') delete h.act
  if (h.climbing) {
    rung(g, h, i)
    return
  }
  if (h.asleep) {
    h.vx = h.vy = h.speed = 0
    if (Math.hypot(i.mx, i.my) > 0.5 || i.attack || i.dodge) delete h.asleep
    return
  }
  i = tended(h, i)
  const wants = Math.hypot(i.mx, i.my)
  // 拾う動作は短いので、歩いたり構えたりしたまま押しても、やめない。
  const quick = h.task?.act === 'pick'
  if (
    h.task &&
    (i.attack || i.heavy || i.dodge || i.shove || (!quick && (wants > 0.3 || i.guard)))
  ) {
    if (
      wants > 0.3 &&
      (h.task.act === 'press' || (h.task.act === 'treat' && h.task.data === 'bandage')) &&
      bleeding(h) > 0
    )
      g.say('手が離れた。まだ血が出ている', 'stanch')
    delete h.task
  }
  if (h.hidden && (wants > 0.3 || i.attack)) delete h.hidden
  // 高床の下では、頭がつかえるので立ち上がれない。
  h.crouch = i.crouch || (g.space.beneath(h, { ...h, z: h.z + 1.4 }) && !roomy(g, h))
  h.guard = i.guard && !h.act && h.stagger <= 0 && !h.cart && !h.boat && !h.task
  if (i.aimed && !h.act?.aim) h.facing = turnTo(h.facing, i.aim, 0.42)
  attack(g, h, i)
  // 速さ。荷、体の具合、足元の材、水の深さで決まる。
  const foot = space.footing(h),
    deep = space.depth(h),
    bulk = load(h)
  const burden = bulk < 0.8 ? 1 : 1 - Math.min(0.45, (bulk - 0.8) * 1.1)
  const can = h.breath > 2 && bulk <= 1 && !h.crouch && !h.guard && deep < 0.6 && !h.cart
  // 泳いでいる間は、水底の坂も足元の材も関係ない。
  const swims = deep > swim.from
  const pitch = wants > 0.1 && h.vz === 0 && !swims ? space.pitch(h, Math.atan2(i.my, i.mx)) : 0
  h.running =
    i.run && can && pitch < bank && wants > 0.3 && !(!h.running && h.breath < 14) && !h.act
  let pace = h.crouch ? paces.crouch : h.running ? paces.run : paces.walk
  if (h.crouch && h.cls === 'hunter') pace *= 1.2
  pace *= slowed(pitch)
  if (h.guard) pace *= 0.6
  if (h.cart) pace *= 0.72
  if (h.act)
    pace *=
      h.act.name === 'draw'
        ? 0.42
        : h.act.name === 'dodge' || h.act.name === 'quell'
          ? 0
          : h.act.t < h.act.beat[0] + h.act.beat[1]
            ? 0.35
            : 0.5
  if (h.stagger > 0) pace *= 0.25
  if (h.task) pace = 0
  pace *=
    burden *
    vigor(h) *
    (swims ? 1 : foot.going) *
    (deep > 0.25 ? clamp(1 - (deep - 0.25) * 0.75, 0.34) : 1)
  if (swims) pace *= swim.pace
  const n = wants > 1 ? 1 / wants : 1
  const gx = i.mx * n * pace,
    gy = i.my * n * pace
  const grip = h.act?.name === 'dodge' ? 2 : 11
  h.vx += (gx - h.vx) * (1 - Math.exp(-dt * grip))
  h.vy += (gy - h.vy) * (1 - Math.exp(-dt * grip))
  if (!i.aimed && wants > 0.15 && !h.act && !h.guard)
    h.facing = turnTo(h.facing, Math.atan2(i.my, i.mx), 0.34)
  // 踏み込み。
  if (h.act && h.act.aim !== undefined && (h.act.name === 'slash' || h.act.name === 'heavy')) {
    const w = armOf(h)[h.act.name],
      [wind] = h.act.beat
    if (w.step && h.act.t >= wind - 4 && h.act.t < wind + 1) {
      const k = (w.step / 5) * rate
      h.vx = Math.cos(h.act.aim) * k
      h.vy = Math.sin(h.act.aim) * k
    }
  }
  const fallen = picked(g)
  if (fallen) {
    const { vx, vy, facing } = approach(g, h, fallen)
    h.vx = vx
    h.vy = vy
    h.facing = turnTo(h.facing, facing, 0.6)
  }
  charge(g, h)
  const before = { x: h.x, y: h.y }
  slide(g, h)
  if (fallen) h.vx = h.vy = 0
  const moved = Math.hypot(h.x - before.x, h.y - before.y)
  if (!h.vz && !h.boat && deep < 0.5) h.trod = { layer: h.layer, x: h.x, y: h.y, z: h.z }
  h.speed += (moved * rate - h.speed) * 0.5
  // 息。
  if (swims) {
    h.breath = Math.max(0, h.breath - swim.cost * (0.7 + bulk) * dt)
    if (h.breath < 24) g.hint('breath')
    if (!h.breath && g.tick % 24 === 0) {
      harmHero(g, { harm: 6, how: 'drown', by: 'water' })
      if (g.tick % 72 === 0) g.say('水を飲んだ')
    }
  } else if (h.running)
    h.breath = Math.max(0, h.breath - (6.6 + bulk * 3) * dt * (h.cls === 'hunter' ? 0.85 : 1))
  else if (!h.act)
    h.breath = clamp(
      h.breath + (h.speed < 0.3 ? 17 : 10.5) * dt * (h.guard ? 0.45 : 1) * (h.tired > 84 ? 0.6 : 1),
      0,
      breathMost(h),
    )
  steps(g, h, moved, foot, deep)
  if (h.act) {
    if (h.act.stay) h.act.stay--
    else h.act.t++
    const { act: a } = h
    if (a && a.name !== 'draw' && a.t >= a.beat[0] + a.beat[1] + a.beat[2]) {
      delete h.act
    }
  }
  h.gore = Math.max(0, h.gore - (deep > 0.5 ? 0.01 : 0.00001))
  // 腰まで浸かれば、血の匂いも落ちる。
  if (deep > 0.9 && h.soaked > g.state.time) h.soaked = g.state.time
}
// 倒れていた体が、息を吹き返して立ち上がる。立ちかけてからは、動かせばすぐに歩き出す。
const gasp = 40
function waking(g: Game, h: Hero, i: Input) {
  const a = h.act!
  h.vx = h.vy = h.speed = 0
  if (a.t === 8 || a.t === 26) g.sound('heartbeat', h, 0, { vary: 0.4, stuff: 'beat' })
  if (a.t === gasp) g.sound('gasp', h, 0, { by: 'hero', who: h.cls })
  a.t++
  const up = a.beat[0] + a.beat[1]
  if (a.t >= up + a.beat[2] || (a.t > up && Math.hypot(i.mx, i.my) > 0.2)) delete h.act
}
const breathMost = (h: Hero) =>
  100 - (h.tired > 70 ? (h.tired - 70) * 1.2 : 0) - (h.warm < 30 ? 12 : 0)
function attack(g: Game, h: Hero, i: Input) {
  const w = armOf(h)
  if (h.act) {
    const a = h.act
    if (a.name === 'draw') {
      const need = w.shot?.draw ?? 20
      a.power = clamp(a.t / need)
      a.pitch = i.height
      h.facing = turnTo(h.facing, i.aim, 0.3)
      a.aim = h.facing
      if (a.t > need) h.breath = Math.max(0, h.breath - 0.35)
      if (!i.draw || h.breath <= 0) {
        delete h.act
        if (a.t >= need * 0.45 && take(h.bag, w.shot!.ammo)) {
          shoot(g, h, h.facing, i.height, i.far, a.power)
          if (h.right) h.right.loaded = false
          if (count(h.bag, w.shot!.ammo) === 1) g.say(`${itemOf(w.shot!.ammo).name}は、あと1本`)
          h.act = {
            name: 'loose',
            t: 0,
            beat: [1, 2, 9],
            struck: [],
            pitch: i.height,
            item: h.right?.id ?? '',
          }
        }
      }
      return
    }
    if (a.name === 'slash' || a.name === 'heavy') {
      follow(g, h, a)
      // 続けて振る。
      if (i.attack && a.t > a.beat[0] + a.beat[1]) a.next = 'slash'
      if (a.next && a.t >= a.beat[0] + a.beat[1] + Math.round(a.beat[2] * 0.62)) {
        delete h.act
        begin(g, 'slash', i.aimed ? i.aim : h.facing, i.height)
      }
    } else if (a.name === 'shove') shove(g, h, a)
    else if (a.name === 'cast') haul(g, h)
    else if (a.name === 'quell' && a.t === a.beat[0]) throb(g)
    else if (a.name === 'reload' && a.t === a.beat[0] + a.beat[1] + a.beat[2] - 1 && h.right) {
      h.right.loaded = true
      g.sound('latch', h, 6, { by: 'hero' })
    }
    return
  }
  if (h.stagger > 0 || h.cart || h.boat) return
  const aim = i.aimed ? i.aim : h.facing
  if (i.dodge && h.breath > 8) {
    const way = Math.hypot(i.mx, i.my) > 0.2 ? Math.atan2(i.my, i.mx) : h.facing + Math.PI
    h.breath -= 13
    act(h, 'dodge', { aim: way })
    const k = 6.4 * vigor(h) * (load(h) > 0.8 ? 0.65 : 1)
    h.vx = Math.cos(way) * k
    h.vy = Math.sin(way) * k
    g.sound('cloth', h, 5, { by: 'hero' })
    return
  }
  // 抜けた後も続く連打では押さない。押すたびに息が減り、逃げられなくなる。
  if (i.shove && h.breath > 6 && h.loose - g.tick < 4 * rate) {
    h.breath -= 10
    h.facing = aim
    act(h, 'shove')
    return
  }
  if (w.shot) {
    const ready = w.shot.ammo === 'bolt' ? h.right?.loaded : true
    if (i.draw) {
      if (!count(h.bag, w.shot.ammo)) {
        if (i.attack) g.say(w.shot.ammo === 'bolt' ? '太矢がない' : '矢がない')
      } else if (!ready) {
        h.act = {
          name: 'reload',
          t: 0,
          beat: [10, w.shot.reload, 10],
          struck: [],
          item: h.right!.id,
        }
        g.sound('winch', h, 9, { by: 'hero' })
        delete h.task
        return
      } else {
        delete h.task
        delete h.hidden
        h.act = {
          name: 'draw',
          t: 0,
          beat: [w.shot.draw, 1, 1],
          struck: [],
          pitch: i.height,
          power: 0,
          aim,
          item: h.right!.id,
        }
        g.sound('draw', h, 2, { by: 'hero' })
        return
      }
    }
  }
  if (i.heavy) begin(g, 'heavy', aim, i.height)
  else if (i.attack && !w.shot) begin(g, 'slash', aim, i.height)
  else if (i.attack && w.shot && !i.draw) begin(g, 'slash', aim, i.height)
}
// 掴まれている間は、押すか動くかを繰り返して振りほどく。
function struggle(g: Game, h: Hero, i: Input) {
  const held = h.held!,
    f = g.foe(held.by)
  if (!f || f.dead !== undefined || f.stagger > 0 || Math.hypot(f.x - h.x, f.y - h.y) > 3) {
    delete h.held
    return
  }
  held.t++
  h.vx = h.vy = h.speed = 0
  h.facing = turnTo(h.facing, Math.atan2(f.y - h.y, f.x - h.x), 0.2)
  if (!h.act || h.act.name !== 'caught')
    h.act = { name: 'caught', t: 0, beat: [1, 9999, 1], struck: [] }
  h.act.t++
  const press = i.shove || i.attack || i.dodge || i.heavy
  if (press) {
    // 息が尽きても、弱い力でもがき続けられる。
    held.pull -=
      (h.cls === 'headsman' ? 30 : h.cls === 'knight' ? 27 : 23) *
      (h.breath > 15 ? 1 : h.breath > 1 ? 0.75 : 0.55)
    h.breath = Math.max(0, h.breath - 3)
    g.sound('cloth', h, 5, { by: 'hero' })
  }
  if (held.pull <= 0) {
    burst(g, h, f)
  }
}
// 振りほどいて、離れる間を作る。
const second = { breath: 45, clear: 2.3 } as const
function burst(g: Game, h: Hero, f: Foe) {
  delete h.held
  h.loose = g.tick + 5 * rate
  // 息が尽きたままだと走り出せず、その場でまた掴まれる。
  h.breath = Math.max(h.breath, second.breath)
  g.sound('shove', h, 8, { by: 'hero', stuff: 'cloth' })
  g.sound('gasp', h, 0, { by: 'hero', who: h.cls, far: 4 })
  h.act = { name: 'shove', t: 5, beat: [5, 2, 2], struck: [] }
  f.cool['grab'] = g.tick + 6 * rate
  const near = g.active.filter(
    (o) =>
      o !== f &&
      o.dead === undefined &&
      o.layer === h.layer &&
      foeOf(o.kind).size === 'human' &&
      Math.abs(o.z - h.z) < 1.2 &&
      dist(o, h) < second.clear,
  )
  for (const o of near) {
    const a = toward(h, o)
    o.vx += Math.cos(a) * 3.8
    o.vy += Math.sin(a) * 3.8
    o.stagger = Math.max(o.stagger, 26)
    if (o.act && o.act.t < o.act.beat[0]) delete o.act
  }
  if (foeOf(f.kind).size !== 'human') {
    // 小さな者は、床でもがいている間に見つけて叩けるようにする。
    f.stagger = foeOf(f.kind).size === 'small' ? 66 : 34
    f.vx += Math.cos(toward(h, f)) * 4
    f.vy += Math.sin(toward(h, f)) * 4
    delete f.act
    return
  }
  // 掴んでいた相手は、いちばん近い仲間へ投げ、まとめて倒す。
  const mate = least(near, (o) => dist(o, h)),
    way = toward(h, mate ?? f)
  tumble(g, f, 62)
  f.vx = Math.cos(way) * 4.6
  f.vy = Math.sin(way) * 4.6
  if (mate) tumble(g, mate, 50)
}
function rung(g: Game, h: Hero, i: Input) {
  const c = h.climbing!
  const drive = Math.hypot(i.mx, i.my) > 0.2 ? 1 : 0
  const along = drive * (c.up ? 1 : -1)
  if (i.dodge) {
    delete h.climbing
    delete h.act
    return
  }
  h.act ??= { name: 'climb', t: 0, beat: [1, 99999, 1], struck: [] }
  h.act.t += drive
  h.z += along * 1.6 * vigor(h) * dt * (h.wounds.some((w) => w.kind === 'break') ? 0.6 : 1)
  c.t++
  h.x = c.x - Math.cos(c.turn) * 0.36
  h.y = c.y - Math.sin(c.turn) * 0.36
  h.facing = c.turn
  if (drive && c.t % 12 === 0) g.sound('step', h, 3, { by: 'hero', stuff: 'wood' })
  if (h.z >= c.z1 - 0.02) {
    Object.assign(h, summit(g.space, { ...c, layer: h.layer }))
    delete h.climbing
    delete h.act
  } else if (h.z <= c.z0 && !c.up) {
    h.z = g.space.stand(h.layer, h.x, h.y, c.z0 + 0.1)
    delete h.climbing
    delete h.act
  }
}
// 窓を乗り越える。
function over(h: Hero, to: Record<string, number>) {
  const a = h.act!,
    left = a.beat[0] + a.beat[1] - a.t
  a.t++
  h.vx = h.vy = h.speed = 0
  if (a.t > a.beat[0] && left > 0) {
    h.x += (to['x']! - h.x) / left
    h.y += (to['y']! - h.y) / left
    h.z += (to['z']! - h.z) / left
  }
  if (a.t >= a.beat[0] + a.beat[1] + a.beat[2]) delete h.act
}
// 鉤の届いた相手か物を引き寄せる。
function haul(g: Game, h: Hero) {
  const a = h.act!,
    aim = a.aim ?? h.facing,
    far = 7.5
  if (a.t < a.beat[0]) return
  if (a.t > a.beat[0]) {
    a.form = { line: Math.max(0, (a.form?.['line'] ?? 0) * 0.82) }
    return
  }
  const line = (p: { x: number; y: number }, r: number) => {
    const d = Math.hypot(p.x - h.x, p.y - h.y)
    return d < far &&
      Math.abs(wrap(Math.atan2(p.y - h.y, p.x - h.x) - aim)) < Math.atan2(r, d) + 0.05
      ? d
      : 99
  }
  const foes = g.active
    .filter(
      (o) =>
        o.dead === undefined &&
        o.layer === h.layer &&
        Math.abs(o.z - h.z) < 2.5 &&
        !o.form['hidden'],
    )
    .map((o) => ({ o, d: line(o, foeOf(o.kind).r + 0.15) }))
  const drops = g.state.drops
    .filter((o) => o.layer === h.layer && Math.abs(o.z - h.z) < 2.5)
    .map((o) => ({ o, d: line(o, 0.35) }))
  const f = least(foes, (p) => p.d),
    it = least(drops, (p) => p.d)
  a.form = { line: Math.min(f?.d ?? 99, it?.d ?? 99, far) }
  if (f && f.d <= far && f.d <= (it?.d ?? 99)) {
    if (
      g.space.ray(h.layer, { ...h, z: h.z + 1.2 }, { x: f.o.x, y: f.o.y, z: f.o.z + 0.8 }, 'fly') <
      0.96
    )
      return
    const light = ['small', 'human', 'air'].includes(foeOf(f.o.kind).size)
    hurtFoe(g, f.o, { harm: 9, how: 'pierce', weight: light ? 46 : 12, from: aim, by: 'hero' })
    if (light && f.o.dead === undefined) {
      const k = Math.min(9, (f.d - 1) * 3.4)
      f.o.vx = -Math.cos(aim) * k
      f.o.vy = -Math.sin(aim) * k
      f.o.stagger = Math.max(f.o.stagger, 24)
      delete f.o.act
      if ((f.o.aloft ?? 0) > 0) f.o.aloft = Math.max(0, f.o.aloft! - 3)
    }
  } else if (it && it.d <= far) {
    it.o.x = h.x + Math.cos(aim) * 0.7
    it.o.y = h.y + Math.sin(aim) * 0.7
    it.o.z = h.z
    g.sound('chain', h, 5, { by: 'hero' })
  } else
    g.sound(
      'hit',
      { layer: h.layer, x: h.x + Math.cos(aim) * far, y: h.y + Math.sin(aim) * far, z: h.z },
      9,
      { by: 'hero', stuff: 'metal' },
    )
}
// 立っている敵の体は押しのけにくい。盾を構えた者の間は通れない。
function bump(g: Game, h: Hero) {
  if (h.held || h.dead !== undefined) return false
  let hit = false
  for (const f of g.active) {
    if (f.dead !== undefined || f.aloft || f.layer !== h.layer || Math.abs(f.z - h.z) > 1) continue
    const d = foeOf(f.kind)
    if (d.size === 'small' || f.form['hidden']) continue
    const dx = h.x - f.x,
      dy = h.y - f.y,
      r = d.r + heroR * 0.8,
      s = Math.hypot(dx, dy)
    if (s >= r || s < 1e-6) continue
    const k = ((r - s) * (f.guard ? 1 : 0.4)) / s
    h.x += dx * k
    h.y += dy * k
    hit = true
  }
  return hit
}
// 足のつかない水に落ちた時は浮き、息の続く間に岸か桟橋へ這い上がる。自分からは入れない。
// 歩いている時に踏み越えない高さ。これより低い段からは、歩いて下りられる。
// 桟橋や床の縁は、足を踏み外したように見えるので、地面の段より低くても止まる。
const brink = { ground: 1.5, deck: 0.9 } as const
const swim = { float: 1.3, from: 1.2, reach: 0.55, pace: 1.6, cost: 5.5 } as const
// 戸口や通路の角に少し掛かって止まった時は、空いている側へ寄せて通す。
function round(g: Game, h: Hero, old: { x: number; y: number }, tall: number, span: number) {
  if ((h.act && h.act.name !== 'draw') || h.stagger > 0 || h.held) return
  const speed = Math.hypot(h.vx, h.vy),
    step = speed * span
  if (speed < 0.3) return
  const ex = h.vx / speed,
    ey = h.vy / speed
  if ((h.x - old.x) * ex + (h.y - old.y) * ey > step * 0.3) return
  const aim = Math.atan2(ey, ex)
  const clear = (x: number, y: number) => g.space.free(h.layer, x, y, h.z, heroR - 0.02, tall)
  // 斜めに進む時は、口が斜め後ろにある。
  for (let far = 0.1; far < 0.95; far += 0.1)
    for (const turn of [1.57, -1.57, 2.1, -2.1]) {
      const c = Math.cos(aim + turn),
        s = Math.sin(aim + turn),
        x = old.x + c * far,
        y = old.y + s * far
      if (!clear(x + ex * 0.3, y + ey * 0.3) || !clear(x + ex * 0.6, y + ey * 0.6)) continue
      if (!clear(x, y) || !clear(old.x + (c * far) / 2, old.y + (s * far) / 2)) continue
      h.x = old.x + c * Math.min(far, step)
      h.y = old.y + s * Math.min(far, step)
      return
    }
}
const roomy = (g: Game, h: Hero) => g.space.free(h.layer, h.x, h.y, h.z, heroR - 0.02, 1.7)
// 壁に沿って動かし、足場の高さへ合わせる。段差が大きければ落ちる。
export function slide(g: Game, h: Hero) {
  const { space } = g
  if (h.boat) return
  const parts = Math.max(1, Math.ceil((Math.hypot(h.vx, h.vy) * dt) / 0.2))
  // 坂や段で頭がつかえた時は、身をかがめて抜け出せる。
  const tall = h.crouch || !roomy(g, h) ? 1.1 : 1.7
  for (let k = 0; k < parts; k++) {
    const old = { x: h.x, y: h.y }
    h.x += (h.vx * dt) / parts
    h.y += (h.vy * dt) / parts
    const crowded = bump(g, h)
    if (crowded) space.push(h, heroR, tall)
    if (space.push(h, heroR, tall) && !crowded) round(g, h, old, tall, dt / parts)
    // 深すぎる水と、海へは進めない。
    const was = space.depth({ ...h, ...old }),
      afloat = was > swim.from
    const wet = (x: number, y: number) =>
      space.water(h.layer, x, y) - space.stand(h.layer, x, y, h.z) > 1.2
    // 桟橋の上を歩いている間は、脇の水へ踏み外さない。
    const dunk = (x: number, y: number) => {
      const stand = space.stand(h.layer, x, y, h.z)
      return h.z - stand > 0.45 && space.water(h.layer, x, y) - stand > 0.4
    }
    const deep = (x: number, y: number) => {
      const water = space.water(h.layer, x, y),
        d = water - space.stand(h.layer, x, y, h.z)
      return water !== dry && d > 1.45 && d > was
    }
    // 歩いている間は、落ちれば傷つく高さの縁で止まる。走る時と避ける時は、そのまま落ちる。
    // 弱い攻撃でよろめいても踏みとどまり、大きな敵に弾き飛ばされた時は落ちる。
    const flung = h.stagger > 0 && Math.hypot(h.vx, h.vy) > 4.2
    const careful = h.vz === 0 && !h.running && h.act?.name !== 'dodge' && !flung && !h.held
    // 階段の途中では、低い所からも横へ踏み外さない。
    const deck = space.deck(h.layer, old.x, old.y, h.z),
      edge = !deck ? brink.ground : Math.abs(deck.rise ?? 0) > 1 ? 0.6 : brink.deck
    // 崖は登れない。上から歩いて踏み込むこともない。
    const onCliff = space.sheer({ ...h, ...old })
    const face = (x: number, y: number) => {
      const p = { layer: h.layer, x, y, z: h.z }
      if (h.vz !== 0 || !space.sheer(p)) return false
      const rise = space.pitch(p, Math.atan2(y - old.y, x - old.x))
      return rise > 0.25 || (careful && !onCliff && rise < -0.25)
    }
    const steep = (x: number, y: number) =>
      face(x, y) ||
      (careful &&
        !afloat &&
        ((h.z - space.stand(h.layer, x, y, h.z) > edge && !wet(x, y)) || (!!deck && dunk(x, y))))
    // 坂で高さが変わり、岩などの中に入った時は、押し出された先が急でも戻さない。戻すと、どちらへも動けなくなる。
    const inside = (p: { x: number; y: number }) =>
      !space.free(h.layer, p.x, p.y, h.z, heroR - 0.02, tall)
    const freed = () => inside(old) && !inside(h)
    if ((!afloat && deep(h.x, h.y)) || (steep(h.x, h.y) && !freed())) {
      const sx = h.x - old.x,
        sy = h.y - old.y
      const ok = (p: { x: number; y: number }) =>
        !deep(p.x, p.y) &&
        !steep(p.x, p.y) &&
        space.free(h.layer, p.x, p.y, h.z, heroR - 0.02, tall)
      const step = Math.hypot(sx, sy) || 1,
        ex = sx / step,
        ey = sy / step
      // 縁に沿って滑らせる。少し横に続きのある角では、そちらへ寄せる。
      const veer = (a: number, far: number) => {
        const c = Math.cos(a) * far,
          q = Math.sin(a) * far
        return { x: old.x + ex * c - ey * q, y: old.y + ex * q + ey * c }
      }
      const along = (a: number) => veer(a, step * Math.max(0.2, Math.cos(a)))
      const slope = [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.5, -1.5].find(
        (a) => ok(along(a)) && ok(veer(a, 0.2)),
      )
      const way = slope
        ? along(slope)
        : [0.12, -0.12, 0.24, -0.24]
            .filter((e) => ok({ x: old.x - ey * e + ex * 0.08, y: old.y + ex * e + ey * 0.08 }))
            .map((e) => Math.sign(e) * step * 0.6)
            .map((e) => ({ x: old.x - ey * e - sx * 0.3, y: old.y + ex * e - sy * 0.3 }))
            .find(ok)
      Object.assign(h, way ?? old)
      if (!way) {
        h.vx *= 0.3
        h.vy *= 0.3
      }
      if (was > 0.4) g.hint('deep')
      else if (!way) g.hint(deep(h.x + sx, h.y + sy) ? 'brink' : 'ledge')
    }
  }
  const water = space.water(h.layer, h.x, h.y),
    wading = h.vz === 0 && water - h.z > 0.1,
    bed = space.stand(h.layer, h.x, h.y, h.z, climbStep)
  let floor = bed
  if (water !== dry && water - bed > 1.45) {
    // 縁に手が届けば、体を引き上げる。
    const edge = wading ? space.stand(h.layer, h.x, h.y, water + swim.reach, 0) : bed
    floor = edge > bed && edge > water - 0.2 ? edge : water - swim.float
    if (wading && floor > h.z) {
      h.z += Math.min(floor - h.z, 0.07)
      return
    }
  }
  if (h.vz === 0 && floor > h.z - 0.62) {
    h.z += clamp(floor - h.z, -0.22, 0.26)
    return
  }
  // 落下。
  h.vz -= 9.8 * dt
  h.z += h.vz * dt
  const land = Math.max(
    space.stand(h.layer, h.x, h.y, h.z - h.vz * dt, 0.1),
    water !== dry && water - bed > 1.45 ? water - swim.float : -99,
  )
  if (h.z <= land) {
    const drop = (h.vz * h.vz) / 19.6
    h.z = land
    h.vz = 0
    const soft = space.depth(h) > 0.6
    if (drop > 0.8)
      g.sound(soft ? 'splash' : 'land', h, soft ? 14 : 7 + drop * 3.4, {
        by: 'hero',
        stuff: space.footing(h).stuff,
      })
    if (drop > 2.6 && !soft) {
      harmHero(g, { harm: (drop - 2.2) * 14, how: 'fall', by: 'fall' })
      h.stagger = Math.max(h.stagger, Math.min(34, drop * 6))
    }
  }
}
const shards = (g: Game, h: Hero) => {
  for (const it of g.site.itemsNear(h.layer, h.x - 1, h.y - 1, h.x + 1, h.y + 1, new Set()))
    if (
      it.part === 'potShards' &&
      g.space.alive({ item: it.id, when: it.when }) &&
      Math.hypot(it.x - h.x, it.y - h.y) < 0.7 &&
      Math.abs(it.z - h.z) < 0.5
    )
      return true
  return false
}
function steps(
  g: Game,
  h: Hero,
  moved: number,
  foot: ReturnType<Game['space']['footing']>,
  deep: number,
) {
  const s = h.stride
  s.d += moved
  const long = h.crouch ? 0.52 : h.running ? 1.16 : 0.74
  if (s.d < long || moved < 0.001) return
  s.d = 0
  const worn = Object.values(h.wear).reduce(
    (n, w) => n * (w ? (itemOf(w.id).wear?.noise ?? 1) : 1),
    1,
  )
  const how = h.crouch ? 1.6 : h.running ? 10.5 : 4.9
  const loud =
    how *
    foot.noise *
    worn *
    (h.cls === 'knight' ? 1.18 : h.cls === 'hunter' ? 0.72 : 1) *
    (deep > 0.15 ? 1.5 : 1) *
    (load(h) > 0.8 ? 1.2 : 1)
  g.sound(deep > 0.15 ? 'splash' : 'step', h, loud, { by: 'hero', stuff: foot.stuff, who: h.cls })
  // 割れた陶器は、急いで踏むと響く。
  if (!h.crouch && shards(g, h)) g.sound('pot', h, h.running ? 17 : 9, { by: 'hero' })
  if (worn > 1.2) g.sound('mail', h, 0, { by: 'hero' })
  // 足は進む向きへ向ける。後ずさりの時だけ、体の向きに残す。
  const way = Math.atan2(h.vy, h.vx),
    turn = Math.abs(wrap(way - h.facing)) < 1.9 ? way : wrap(way + Math.PI),
    left = s.print++ % 2 > 0,
    side = left ? -0.11 : 0.11
  print(
    g,
    { ...h, x: h.x - Math.sin(turn) * side, y: h.y + Math.cos(turn) * side },
    'boot',
    turn,
    left,
  )
}
export { stageOf, wrap }
