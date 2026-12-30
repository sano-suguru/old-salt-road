import { describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, folkIds, rate, type ClassId } from '../src/sim/state.ts'
import { stakeOrder, type Ending } from '../src/sim/story.ts'
import { beside as heartside } from '../src/world/regions/heart/mains.ts'
import { calm, order, reload, run, use, village } from './sim-arena.ts'
import { strokes } from '../src/world/lay/outside.ts'

// 住民を失い、道具も神の血も持たない主人公が、誰も倒さずに結末まで進む。
// 歩いて行ける事は地域ごとの試験で確かめているので、目的の場所の間は位置を移す。敵はすべて配置どおりに残す。
const bosses = ['oswald', 'congregation', 'golm', 'caller', 'eye'] as const
const layerOf = (g: Game, id: string) => g.site.survey.caves.findIndex((c) => c.plan.id === id) + 1
const post = (g: Game, id: string) => g.site.posts.find((p) => p.id === id)!
const stand = (g: Game, layer: number, x: number, y: number, z = g.space.ground(layer, x, y)) => {
  Object.assign(g.state.hero, { layer, x, y, vx: 0, vy: 0, hp: 100, wounds: [], breath: 100 })
  g.state.hero.z = g.space.stand(layer, x, y, z + 0.3)
  delete g.state.hero.held
  calm(g)
  g.active = []
  run(g, 3, { crouch: true })
}
const beside = (g: Game, id: string, dx = -0.8, dy = 0) => {
  const p = post(g, id)
  stand(g, p.layer, p.x + dx, p.y + dy, p.z)
  return p.id
}
// 楔を打つ。敵が来たら離れ、傷を治してから戻る。打った回数は残る。dx, dy は打つ時の立ち位置。
const drive = (g: Game, id: string, away: () => void, dx = -0.8, dy = 0) => {
  const target = g.site.posts.find((p) => p.use === 'stake' && p.data?.['id'] === id)!.id
  let trips = 0
  while (!g.state.stakes.includes(id) && trips++ < 12) {
    beside(g, target, dx, dy)
    for (let i = 0; i < strokes && g.state.hero.hp > 72; i++) {
      use(g, 'drive', target)
      // 掴まれたら振りほどく。
      run(
        g,
        120,
        (t) => ({ shove: t % 6 === 0 }),
        () => !g.state.hero.held,
      )
    }
    expect(g.state.hero.dead, `${id}の楔で倒れた`).toBeUndefined()
    if (g.state.stakes.includes(id)) break
    // 傷を治しながら、追ってきた者が諦めて持ち場へ戻るまで待つ。
    away()
    run(g, 45 * rate, () => ((g.state.hero.hp = 100), { crouch: true }))
  }
  expect(g.state.stakes, `${id}の楔`).toContain(id)
}
// 楔までの道のり。どの順でも打てる。
const ways: Record<(typeof stakeOrder)[number], (g: Game) => void> = {
  field(g) {
    // 納骨所を抜けて、丘の裏から登る。
    const ossuary = layerOf(g, 'field-ossuary')
    drive(g, 'field', () => stand(g, ossuary, 575, 815))
  },
  marsh(g) {
    // 塔で名簿を読み上げ、水を抜いて礼拝堂の底へ下りる。
    order(g, { do: 'use', act: 'read', target: beside(g, 'note/marsh/roll', 0.6) })
    use(g, 'deed', beside(g, 'act/marsh/read', 0, 0.3))
    expect(g.flag('marshNamed')).toBe(1)
    use(g, 'deed', beside(g, 'act/marsh/winch/open', 0, 0.1))
    run(g, 900, { crouch: true }, () => g.flag('marshDry') > 0)
    expect(g.flag('marshDry')).toBe(1)
    drive(g, 'marsh', () => stand(g, 0, 762.6, 546.3, 8.2))
  },
  mine(g) {
    // 坑夫の歌で、巨人を壁へ呼ぶ。
    const deep = layerOf(g, 'mine-deep')
    use(g, 'deed', beside(g, 'act/mine/wall', 0, -1))
    stand(g, deep, 1070, 496)
    run(g, 20 * rate, { crouch: true })
    drive(g, 'mine', () => stand(g, deep, 1070, 496))
  },
  fortress(g) {
    // 地下から、眼の死角にある裂け目へ出る。
    drive(g, 'fortress', () => stand(g, layerOf(g, 'fortress-below'), 1212.4, 158.8), 1.1, -2.1)
  },
}
// 森。三つの結び目をほどく。
const untie = (g: Game) => {
  for (const k of ['Hunter', 'Feller', 'Burner'])
    use(g, 'deed', beside(g, `act/forest/knot${k}`, 1.4, 0.2))
  run(g, 330, { crouch: true })
  expect(g.flag('forestCalm')).toBe(1)
}
function journey(cls: ClassId, from: number) {
  let g = village(cls)
  g.state.time = 36
  g.state.night.day = 99
  g.state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  g.state.hero.bag = []
  for (const id of folkIds) Object.assign(g.state.folk[id], { alive: false })
  untie(g)
  for (const i of stakeOrder.keys()) {
    ways[stakeOrder[(from + i) % stakeOrder.length]!](g)
    g = reload(g)
  }
  expect(g.state.stakes).toHaveLength(stakeOrder.length)
  expect(g.flag('heartOpen')).toBe(1)
  // 心臓。墓守の裏へ回り、両手を当てる。
  stand(g, layerOf(g, 'heart'), heartside(7.6).x, heartside(7.6).y)
  const o = offers(g).find((v) => v.text === '両手を心臓に当てる')!
  use(g, o.act, o.target)
  run(g, 60)
  expect(g.flag('sextonDown')).toBe(1)
  return g
}

describe('誰も倒さずに結末まで進む', () => {
  it.each(classes.map((cls, i) => [cls, stakeOrder[i]!, i] as const))(
    '%s が %s の楔から始める',
    (cls, _, from) => {
      const g = journey(cls, from)
      expect(g.state.used).toEqual({ blood: 0, kills: 0, deaths: 0 })
      // 鼓動も使わず、体は舟で飲まされた時より変わっていない。
      expect(g.state.quell).toBeUndefined()
      expect(g.state.hero.vein).toBeLessThanOrEqual(village(cls).state.hero.vein)
      for (const kind of bosses) {
        const f = g.state.foes.find((v) => v.kind === kind)
        if (f) expect(f.dead, kind).toBeUndefined()
      }
      for (const id of ['stop', 'wake', 'guard'] satisfies Ending[]) {
        const last = reload(g)
        order(last, { do: 'choose', id })
        expect(last.state.ending).toBe(id)
      }
    },
    180_000,
  )
})
