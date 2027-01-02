import { expect, test } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import {
  batter,
  board,
  doorState,
  inDoorway,
  middle,
  setDoor,
  swing,
  touchDoor,
} from '../src/sim/doors.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { part as spread, pound } from '../src/sim/foes/move.ts'
import { jolt } from '../src/sim/foes/doorstep.ts'
import { stroll } from '../src/sim/foes/dead.ts'
import { offers } from '../src/sim/offers.ts'
import type { Input } from '../src/sim/input.ts'
import { Effects } from '../src/view/effects.ts'
import { describe as caption } from '../src/sound/captions.ts'
import { glintAt, objects } from '../src/view/objects.ts'
import { Scuffs } from '../src/render/scuffs.ts'
import type { Thing } from '../src/render/stage.ts'
import { arena, mid, put, run, wall } from './sim-arena.ts'

const shut = (far = 0.9) => {
  const g = arena({
    lay: (s) => {
      s.door('a', mid.x + far, mid.y, 0, { lock: 'nokey' })
    },
  })
  run(g, 1)
  return { g, d: g.site.doors[0]! }
}
test('戸がどちらを向いても、取っ手の光は戸板を追い、敷居は通れる間だけ戸口に残る', () => {
  for (const turn of [0, 0.75, Math.PI / 2, Math.PI]) {
    const g = arena({
      lay(s) {
        s.door('sill', mid.x + 0.85, mid.y, turn)
        s.door('window', mid.x - 0.85, mid.y, turn, { kind: 'window', part: 'shutter', open: true })
      },
    })
    const d = g.site.doors[0]!,
      m = middle(d)
    const chosen = offers(g).find((o) => o.act === 'door' && o.target === d.id)!
    const leech = put(g, 'leech', 0, 0, { form: { held: 1 } })
    expect(glintAt(g, chosen)).toBeUndefined()
    leech.dead = g.tick
    const out: Thing[] = [],
      scuffs = new Scuffs()
    for (const open of [true, false]) {
      setDoor(g, d, open)
      for (let i = 0; i < 21; i++) {
        swing(g)
        scuffs.clear()
        objects(g, out, () => true, 0, 0, undefined, scuffs)
        const leaf = out.find((t) => t.part === d.part)!,
          glint = glintAt(g, chosen)!
        expect(glint.x).toBeCloseTo(leaf.x + Math.cos(leaf.turn) * 0.86)
        expect(glint.y).toBeCloseTo(leaf.y + Math.sin(leaf.turn) * 0.86)
        expect(scuffs.count).toBe(g.space.free(m.layer, m.x, m.y, m.z, 0.27) ? 1 : 0)
        if (scuffs.count)
          expect(scuffs.data.slice(0, 4)).toEqual(new Float32Array([m.x, m.y, m.z, d.turn]))
      }
    }
    batter(g, d, 1000)
    expect(glintAt(g, chosen)).toBeUndefined()
    board(g, d)
    scuffs.clear()
    objects(g, out, () => true, 0, 0, undefined, scuffs)
    expect(scuffs.count).toBe(0)
  }
})
const says = (news: { kind: string }[]) =>
  news.flatMap((n) => (n.kind === 'say' && 'text' in n ? [String(n.text)] : []))
// 押しては離す。
const again = (o: Partial<Input>, every: number) => {
  let t = 0
  return () => (t++ % every === 0 ? { aim: 0, ...o } : { aim: 0 })
}

test('向きによらず、蝶番から戸の先まで体が重なっていれば閉めない', () => {
  const { d } = shut()
  for (const turn of [0, -Math.PI / 2, Math.PI / 4]) {
    const door = { ...d, turn }
    const at = (u: number, v: number) => ({
      x: door.x + u * Math.cos(turn) - v * Math.sin(turn),
      y: door.y + u * Math.sin(turn) + v * Math.cos(turn),
    })
    for (const u of [0, door.w / 2, door.w]) {
      for (const side of [-1, 1]) {
        expect(inDoorway(door, at(u, side * 0.3), 0.26)).toBe(true)
        expect(inDoorway(door, at(u, side * 0.35), 0.26)).toBe(false)
      }
    }
  }
})

test('道を歩く死者は升の境をまたいで、1.5 m 未満の閉じた門を配置順に開ける', () => {
  const g = arena({
    lay(s) {
      const add = (id: string, x: number, layer = 0) =>
        s.door(id, mid.x + x, mid.y, Math.PI / 2, { kind: 'gate', layer })
      add('below', 8, 1)
      add('edge', 9.25)
      s.door('house', mid.x + 8, mid.y, 0)
      add('first', 9)
      add('second', 8.5)
    },
  })
  const f = put(g, 'walker', 7.75, 0, { rounds: [{ x: mid.x + 15, y: mid.y }] })
  const walk = () => {
    stroll(g, f, foeOf(f.kind))
    return g.site.doors.map((d) => doorState(g, d).open)
  }
  expect(walk()).toEqual([false, false, false, true, false])
  expect(walk()).toEqual([false, false, false, true, true])
  f.form['shift'] = 1
  expect(walk()).toEqual([false, false, true, true, true])
})
test('押す音と叩く音は戸を揺らした敵のものだが、割れた板の音は鼓動で止まらない', () => {
  const { g, d } = shut()
  const f = put(g, 'walker', 2, 0)
  jolt(g, d, f.id)
  touchDoor(g, d).boards = 1
  g.set(`board/${d.id}`, 1)
  pound(g, f, foeOf(f.kind), d)
  expect(
    g.cues.filter((c) => c.name === 'creak' || c.name === 'pound').map((c) => c.source),
  ).toEqual([f.id, f.id])
  expect(g.cues.filter((c) => c.name === 'splinter').map((c) => c.source)).toEqual([undefined])
})

test('閉じた戸は蹴っても破れ、破れるまでの傷みが順に見える', () => {
  const { g, d } = shut()
  const looks = new Set<string>()
  run(g, 30 * 60, again({ shove: true }, 60), () => {
    looks.add(seen(g)[0]!)
    return doorState(g, d).hp <= 0
  })
  expect(doorState(g, d).hp).toBe(0)
  expect([...looks]).toEqual(['door', 'door1', 'door2', 'door3', 'door4'])
})
test('戸を叩いて足を止めた敵が、後ろの敵に押されても閉じた戸を抜けない', () => {
  for (const turn of [0, Math.PI / 4, -Math.PI / 2]) {
    const x = mid.x + 5,
      y = mid.y,
      c = Math.cos(turn),
      s = Math.sin(turn)
    const g = arena({ lay: (site) => site.door('a', x, y, turn) })
    const door = g.site.doors[0]!,
      front = put(g, 'walker', 5 + c * 0.3, s * 0.3),
      back = put(g, 'walker', 5 + c * 0.58, s * 0.58)
    const gap = () => (front.x - x) * c + (front.y - y) * s
    // 押す側が引き続き前へ出る。押し合いだけでは戸を叩かない。
    const crowd = () => {
      for (let i = 0; i < 24; i++) {
        back.x = front.x + c * 0.28
        back.y = front.y + s * 0.28
        spread(g)
      }
    }
    pound(g, front, foeOf(front.kind), door)
    const hp = doorState(g, door).hp
    crowd()
    expect(gap()).toBeGreaterThan(0.28)
    expect(doorState(g, door).hp).toBe(hp)
    expect(g.cues.filter((cue) => cue.name === 'pound')).toHaveLength(1)
    batter(g, door, hp)
    crowd()
    expect(gap()).toBeLessThan(-0.3)
  }
})

test('板だけ残った入口や薄い壁でも、押されて反対側へ出ない', () => {
  for (const kind of ['plank', 'wall']) {
    const g = arena({
      lay: (s) => {
        if (kind === 'wall') s.wall(wall(5, 0, 0.03, 2))
        else s.door('a', mid.x + 5, mid.y, 0)
      },
    })
    if (kind === 'plank') {
      const door = g.site.doors[0]!
      batter(g, door, door.hard)
      board(g, door)
    }
    // 後ろの大きな敵も壁や戸に重ならない所に置く。
    const front = put(g, 'walker', 5.33)
    put(g, 'troll', 5.95)
    spread(g)
    expect(front.x).toBeGreaterThan(mid.x + 5.26)
  }
})

test('大きな敵が一度に押す距離が小さな敵の半径を超えても、薄い壁を抜けない', () => {
  const g = arena({ lay: (s) => s.wall(wall(5, 0, 0.03, 2)) })
  const front = put(g, 'hand', 5.17, 0, { mind: 'chase' })
  put(g, 'knell', 7.24, 0, { mind: 'chase' })
  spread(g)
  expect(front.x - mid.x).toBeCloseTo(5.03 + foeOf('hand').r, 5)
})

test('追跡中の二人だけが、普段の間隔より離れていても互いに道を空ける', () => {
  const g = arena(),
    a = put(g, 'walker', 5, 0, { mind: 'chase' }),
    b = put(g, 'walker', 6.1)
  spread(g)
  expect(a.x).toBe(mid.x + 5)
  expect(b.x).toBe(mid.x + 6.1)
  b.mind = 'chase'
  spread(g)
  expect(a.x).toBeLessThan(mid.x + 5)
  expect(b.x).toBeGreaterThan(mid.x + 6.1)
})

test('押し合っても、固定された敵や座っている敵、窓を越えている敵は動かさない', () => {
  const g = arena()
  const seated = put(g, 'walker', 5, 0, { form: { sits: 1 } })
  const climbing = put(g, 'walker', 5.1, 0, {
    act: {
      name: 'climb',
      t: 3,
      beat: [2, 24, 6],
      struck: [],
      form: { x: mid.x + 6, y: mid.y, z: 1 },
    },
  })
  const eye = put(g, 'eye', 7)
  const positions = () => [seated, climbing, eye].map((f) => [f.x, f.y])
  g.state.hero.x = mid.x + 4.6
  const start = positions()
  spread(g)
  expect(positions()).toEqual(start)
})

test('敵を押し返す時は、後ろの戸を叩かない', () => {
  const { g, d } = shut()
  put(g, 'walker', 0.6, 0)
  run(g, 12, again({ shove: true }, 60))
  expect(doorState(g, d).hp).toBe(d.hard)
})
test('矢では戸が破れず、そのことが伝わる', () => {
  const { g, d } = shut(4)
  g.state.hero.right = stackOf('bow', 1)
  g.state.hero.bag = [stackOf('arrow', 5)]
  run(g, 27, { draw: true, aimed: true, aim: 0 })
  const { news } = run(g, 60, { aimed: true, aim: 0 })
  expect(says(news)).toContain('矢は刺さるだけで、戸は破れない')
  expect(doorState(g, d).hp).toBe(d.hard)
})
test('敵が戸を叩いた時は、言葉では伝えない', () => {
  const { g, d } = shut()
  g.news.length = 0
  batter(g, d, 1000, 'foe')
  expect(says(g.news)).toEqual([])
})

const seen = (g: ReturnType<typeof shut>['g']) => {
  const out: Thing[] = []
  objects(g, out, () => true, 0)
  return out.map((t) => t.part)
}
test('戸は、傷むほど見た目が変わり、破れた後も残りと木片が残る', () => {
  const { g, d } = shut()
  expect(seen(g)).toEqual(['door'])
  for (const [left, part, bits] of [
    [0.9, 'door1', 'splintersA'],
    [0.6, 'door2', 'splintersA'],
    [0.3, 'door3', 'splintersB'],
    [0, 'door4', 'splintersB'],
  ] as const) {
    touchDoor(g, d).hp = d.hard * left
    expect(seen(g)).toEqual([part, bits])
  }
})
test('打ち付けた板は、叩かれた物から順に割れる', () => {
  const { g, d } = shut()
  board(g, d)
  board(g, d)
  expect(seen(g).filter((p) => p.startsWith('plank'))).toEqual(['plank', 'plank'])
  batter(g, d, 10, 'foe')
  expect(seen(g).filter((p) => p.startsWith('plank'))).toEqual(['plank', 'plank1'])
  batter(g, d, 20, 'foe')
  expect(seen(g).filter((p) => p.startsWith('plank'))).toEqual(['plank', 'plank2'])
  batter(g, d, 15, 'foe')
  expect(seen(g).filter((p) => p.startsWith('plank'))).toEqual(['plank'])
  batter(g, d, 45, 'foe')
  expect(seen(g).filter((p) => p.startsWith('plank'))).toEqual([])
  batter(g, d, 1, 'foe')
  const breaks = g.cues.filter((c) => c.name === 'splinter')
  expect(breaks.map((c) => c.boards)).toEqual([1, 0])
  expect(caption(breaks[0]!)).not.toBe(caption(breaks[1]!))
  const hits = g.cues.filter((c) => c.name === 'pound')
  expect(hits.map((c) => c.stuff)).toEqual(['plank', 'plank', 'plank', 'plank', 'wood'])
})
test('板にひびがあっても、戸が震えるのは叩かれた直後だけ', () => {
  const { g, d } = shut()
  const fx = new Effects()
  const door = () => {
    const out: Thing[] = []
    objects(g, out, () => true, 0, 0, fx.knocks)
    return out[0]!.turn
  }
  board(g, d)
  batter(g, d, 10, 'foe')
  const rest = door()
  fx.react(g, g.cues)
  expect(door()).not.toBe(rest)
  run(g, 10)
  fx.react(g, [])
  expect(door()).toBe(rest)
  expect(fx.knocks.size).toBe(0)
})
test('板の抜けた戸からは、向こうで叩いている死者の腕だけが入る', () => {
  const { g, d } = shut()
  const f = put(g, 'walker', 1.5, 0),
    arms = () => seen(g).filter((p) => p.startsWith('deadArm')).length
  touchDoor(g, d).hp = d.hard * 0.3
  expect(arms()).toBe(0)
  f.cool['pound'] = g.tick + 10
  expect(arms()).toBe(1)
  // 板がまだ抜けていない戸からは入らない。
  touchDoor(g, d).hp = d.hard * 0.6
  expect(arms()).toBe(0)
  touchDoor(g, d).hp = d.hard * 0.3
  f.dead = g.tick
  expect(arms()).toBe(0)
})
test('閉じた窓は、斬り続けると板が割れて破れ、音が響く', () => {
  const g = arena({
      lay: (s) => {
        s.door('w', mid.x + 0.9, mid.y, 0, { kind: 'window', lock: 'nokey' })
      },
    }),
    d = g.site.doors[0]!
  g.state.hero.right = { id: 'hatchet', n: 1, wear: 1 }
  const { cues } = run(g, 30 * 60, again({ attack: true, aimed: true }, 40), () => {
    g.state.hero.breath = 100
    return doorState(g, d).hp <= 0
  })
  expect(doorState(g, d).hp).toBe(0)
  expect(cues.some((c) => c.name === 'crash' && c.loud > 14)).toBe(true)
})

test('板が最後の一枚になると、同じ戸の操作で分かる', () => {
  const { g, d } = shut(0.4)
  const take = () => offers(g).find((o) => o.act === 'unboard' && o.target === d.id)
  board(g, d)
  board(g, d)
  expect(take()?.text).toBe('板を一枚外す')
  batter(g, d, 45)
  expect(take()?.text).toBe('最後の板を外す')
  batter(g, d, 45)
  expect(take()).toBeUndefined()
})

const blows = (id: string) => {
  const { g, d } = shut()
  g.state.hero.right = stackOf(id)
  delete g.state.hero.left
  let n = 0,
    last = d.hard
  run(
    g,
    600,
    () => {
      g.state.hero.breath = 100
      return { attack: true, aimed: true, aim: 0 }
    },
    () => {
      const { hp } = doorState(g, d)
      if (hp < last) n++
      last = hp
      return hp <= 0
    },
  )
  return n
}
test('木の戸は、手斧ならつるはしや剣より少ない回数で破れる', () => {
  const axe = blows('hatchet')
  expect(axe).toBeGreaterThan(1)
  expect(axe).toBeLessThan(blows('pickaxe'))
  expect(blows('pickaxe')).toBeLessThan(blows('sword'))
})
