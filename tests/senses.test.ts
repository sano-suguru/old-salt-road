import { describe, expect, it } from 'vitest'
import { foeOf } from '../src/sim/data/foes.ts'
import type { Game } from '../src/sim/game.ts'
import { sense } from '../src/sim/foes/sense.ts'
import { wound } from '../src/sim/hurt.ts'
import { gather } from '../src/sim/lamps.ts'
import type { Foe } from '../src/sim/state.ts'
import { arena, dummy, go, hunting, mid, put, run, wall, type Arena } from './sim-arena.ts'

// 敵が主人公に気づくまでと、見失った後。
const night = 47
const away = (f: Foe, g: Game) => Math.hypot(f.x - g.state.hero.x, f.y - g.state.hero.y)
// 気づくまでの tick。気づかなければ Infinity。
function noticed(
  o: Arena,
  kind: string,
  x: number,
  y = 0,
  set: (g: Game, f: Foe) => void = () => {},
  ticks = 240,
) {
  const g = arena({ time: night, ...o }),
    f = put(g, kind, x, y)
  set(g, f)
  run(g, ticks, {}, () => f.aware >= 1)
  return f.aware >= 1 ? g.tick : Infinity
}
const torch = (g: Game) => {
  g.state.hero.left = { id: 'torch', n: 1, wear: 1, loaded: true }
}
const back = (_: Game, f: Foe) => {
  f.facing = 0
  Object.assign(f.home, { turn: 0 })
}

const hits = (fire: boolean) => {
  const g = arena({ time: night }),
    { hero } = g.state
  put(g, 'wolf', 8, 0, hunting(g))
  if (fire) torch(g)
  let n = 0
  run(g, 1800, {}, () => {
    if (hero.hurt === g.tick) n++
    hero.hp = 100
    return false
  })
  return n
}

const reach = (closed: boolean) => {
  let far = 0
  for (let x = 3; x < 16; x++) {
    const g = arena({
        time: night,
        ...(closed ? { lay: (s) => s.wall(wall(2, 0, 0.1, 40)) } : {}),
      }),
      f = put(g, 'walker', x, 0)
    back(g, f)
    run(g, 40, go(Math.PI / 2, { run: true }))
    if (f.aware > 0) far = x
  }
  return far
}

const pass = (time: number) => {
  const g = arena({ time, cls: 'hunter' }),
    f = put(g, 'walker', 4, 5)
  f.facing = -Math.PI / 2
  Object.assign(f.home, { turn: -Math.PI / 2 })
  torch(g)
  run(g, 100, go(0))
  return f.mind === 'chase' || f.mind === 'notice'
}

const drawn = (vein: number) =>
  noticed(
    { time: 36, lay: (s) => s.wall(wall(4, 0, 0.1, 12)) },
    'ghoul',
    8,
    0,
    (g, f) => {
      back(g, f)
      Object.assign(g.state.hero, { vein, scar: vein })
    },
    1500,
  )

const trace = (blood: boolean) => {
  const g = arena({ time: 36 }),
    { hero } = g.state,
    f = put(g, 'hound', -26, 0)
  f.facing = Math.PI
  if (blood)
    for (let i = 0; i < 24; i++)
      g.state.marks.push({
        kind: 'blood',
        layer: 0,
        x: hero.x - 24 + i,
        y: hero.y,
        z: 0,
        r: 0.2,
        t: g.state.time + i * 0.001,
        turn: 0,
      })
  let least = 99
  run(g, 1500, {}, () => {
    least = Math.min(least, away(f, g))
    return false
  })
  return least
}

const noise = (o: { run: boolean; crouch: boolean }) => {
  const g = arena({ time: night }),
    f = put(g, 'walker', 9, 0, dummy())
  back(g, f)
  run(g, 260, go(0, o), () => away(f, g) < 1.9 || f.aware >= 1)
  return f.aware >= 1
}

const spotted = (crouch: boolean) => {
  const g = arena({ time: 36, soil: 'reeds' }),
    f = put(g, 'hound', 7)
  f.facing = Math.PI
  run(g, 60, { crouch }, () => f.aware >= 1)
  return f.aware
}

describe('近くの灯り', () => {
  it('同じ升でも距離と消灯を確かめ、範囲や層が変われば候補を入れ替える', () => {
    const g = arena({
      lay: (s) => {
        for (const [item, layer, x] of [
          [1, 0, 234],
          [2, 0, 240],
          [3, 1, 234],
        ] as const)
          s.glows.push({
            item,
            layer,
            x,
            y: mid.y,
            z: 1,
            kind: 'sky',
            power: 1,
            reach: 4,
            when: undefined,
          })
      },
    })
    const lit = (x: number, layer = 0) => {
      Object.assign(g.state.hero, { x, layer })
      gather(g)
      return g.lamps.map((l) => l.item)
    }
    expect(lit(200)).toEqual([1])
    expect(lit(199.99)).toEqual([])
    expect(lit(206)).toEqual([1, 2])
    g.state.fires[1] = 0
    expect(lit(206)).toEqual([2])
    expect(lit(206, 1)).toEqual([3])
    expect(g.glowsNear(g.state.hero, 1.6)).toEqual([])
  })
})

describe('敵の知覚', () => {
  it('視野の外でも触れる距離では気づき、離れた相手の血の匂いは決まった時にだけ嗅ぐ', () => {
    const g = arena({ time: night }),
      f = put(g, 'walker', 1),
      d = foeOf(f.kind)
    back(g, f)
    g.shown = 0
    expect(sense(g, f, d).sees).toBe(true)
    g.state.hero.crouch = true
    expect(sense(g, f, d).sees).toBe(false)
    f.x = mid.x + 6
    f.aware = 0
    g.state.hero.soaked = night + 1
    g.state.tick = (f.seed % 15) + 14
    sense(g, f, d)
    expect(f.aware).toBe(0)
    g.state.tick++
    sense(g, f, d)
    expect(f.aware).toBe(0.1)
  })

  it('夜に灯りを持つと、持たない時より遠くから見つかる', () => {
    expect(noticed({}, 'walker', 9)).toBe(Infinity)
    expect(noticed({}, 'walker', 9, 0, torch)).toBeLessThan(200)
  })
  it('しゃがんで茂みにいると、同じ明るさでも見つかりにくい', () => {
    expect(spotted(true)).toBeLessThan(spotted(false))
  })
  it('壁の向こうは、近くても見えない', () => {
    expect(noticed({}, 'walker', 5, 0, torch)).toBeLessThan(120)
    expect(noticed({ lay: (s) => s.wall(wall(2.5, 0, 0.1, 9)) }, 'walker', 5, 0, torch)).toBe(
      Infinity,
    )
  })
  it('背を向けた敵には、後ろから静かに近づける。走ると気づかれる', () => {
    expect(noise({ run: false, crouch: true })).toBe(false)
    expect(noise({ run: true, crouch: false })).toBe(true)
  })
  it('昼の死者は、少し離れて歩く間は襲わない。同じ道でも夜は襲う', () => {
    expect(pass(36)).toBe(false)
    expect(pass(night)).toBe(true)
  })
  it('壁で隔てた所の足音は、開けた所より近くでしか聞こえない', () => {
    expect(reach(true)).toBeLessThan(reach(false))
    expect(reach(true)).toBeGreaterThan(0)
  })
  it('血を流していると、匂いを追う敵が、見えない所からでも気づく', () => {
    const o: Arena = { time: 36, lay: (s) => s.wall(wall(4, 0, 0.1, 12)) }
    const smelled = (bleed: boolean) =>
      noticed(
        o,
        'hound',
        11,
        0,
        (g, f) => {
          back(g, f)
          if (bleed) wound(g, 'cut', 'arm', 1)
        },
        1500,
      )
    expect(smelled(false)).toBe(Infinity)
    expect(smelled(true)).toBeLessThan(Infinity)
  })
  it('猟犬は、地面に残った血の跡をたどってくる', () => {
    expect(trace(true)).toBeLessThan(6)
    expect(trace(false)).toBeGreaterThan(12)
  })
  it('神の血を多く使うほど、壁の向こうからでも気づかれる', () => {
    expect(drawn(0)).toBe(Infinity)
    expect(drawn(90)).toBeLessThan(Infinity)
  })
  it('壁の陰に隠れると、敵は最後に見た所まで来て調べ、見つからなければ諦める', () => {
    const g = arena({ time: night, lay: (s) => s.wall(wall(0, 3, 5, 0.1)) }),
      { hero } = g.state,
      f = put(g, 'walker', 6, -1, hunting(g))
    const last = { x: hero.x, y: hero.y }
    run(g, 20)
    // 音を立てずに、壁の裏へ離れた事にする。
    Object.assign(hero, { x: mid.x - 2, y: mid.y + 16 })
    let near = 99
    run(g, 2400, { crouch: true }, () => {
      near = Math.min(near, Math.hypot(f.x - last.x, f.y - last.y))
      return f.mind !== 'chase' && f.mind !== 'wary'
    })
    expect(near).toBeLessThan(2)
    expect(['idle', 'wander', 'work']).toContain(f.mind)
  })
  it.each(['runner', 'ghoul', 'hound', 'wolf', 'troll'])(
    '見失った%sも、1分のうちに追うのをやめる',
    (kind) => {
      const g = arena({ time: 36 }),
        f = put(g, kind, 6, 0, hunting(g))
      // 目で見え、匂いの届く所の外へ離れた事にする。
      Object.assign(g.state.hero, { x: mid.x - 45 })
      run(g, 1800, { crouch: true }, () => f.mind !== 'chase')
      expect(f.mind).not.toBe('chase')
    },
  )
  it('走って離れただけでは、追ってきた死者はすぐには諦めない', () => {
    const g = arena({ time: night }),
      f = put(g, 'runner', 6, 0, hunting(g))
    run(g, 150, go(Math.PI, { run: true }))
    expect(f.mind).toBe('chase')
  })
  it('追ってくる人狼は、途中で出会った死者と争う', () => {
    const g = arena({ time: night }),
      dead = put(g, 'walker', 6, 2, hunting(g))
    put(g, 'wolf', 9, 0, hunting(g))
    run(g, 300, {}, () => dead.hp < foeOf('walker').hp)
    expect(dead.hp).toBeLessThan(foeOf('walker').hp)
    expect(g.state.hero.hp).toBe(100)
  })
  it('人面鳥が叫ぶと、離れた死者が主人公の居場所を知る', () => {
    const g = arena({ time: 36 }),
      f = put(g, 'walker', 20, 6)
    back(g, f)
    put(g, 'harpy', 5, 0, { ...hunting(g), aloft: 4 })
    run(g, 300, {}, () => f.target === 'hero')
    expect(f.target).toBe('hero')
  })
  it('松明を持っていると、火を避ける人狼に襲われる回数が減る', () => {
    expect(hits(true)).toBeLessThan(hits(false))
  })
})
