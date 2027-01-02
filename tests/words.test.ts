import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { wrap } from '../src/core/math.ts'
import { aims } from '../src/sim/data/aims.ts'
import { topics } from '../src/sim/data/talk.ts'
import { notes } from '../src/sim/data/notes.ts'
import { remember } from '../src/sim/map.ts'
import { perform } from '../src/sim/offers.ts'
import { apart, belowView, type Label } from '../src/ui/panels/map.ts'
import { aimWord } from '../src/ui/words.ts'
import { places } from '../src/world/chart.ts'
import { village } from './sim-arena.ts'

// 画面に出る文章を、ソースの文字列から集める。
const root = join(import.meta.dirname, '../src')
const said = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.ts'))
  .flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8').replaceAll(/(^|\s)\/\/.*$/gm, '')
    return [...text.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)]
      .map((m) => ({ file, text: m[1] ?? m[2] ?? '' }))
      .filter((l) => /[ぁ-んァ-ヶ一-龥]/.test(l.text))
  })
const hits = (what: RegExp, but: (file: string) => boolean = () => false) =>
  said.filter((l) => what.test(l.text) && !but(l.file)).map((l) => `${l.file}: ${l.text}`)

describe('画面の言葉', () => {
  it('文章を集められている', () => {
    expect(said.length).toBeGreaterThan(3000)
  })
  it('以前の設計の地名と用語が残っていない', () => {
    expect(
      hits(/炭焼き林|石橋村|葦原|銅山|市壁の町|峠の砦|死亡袋|戦闘職|恐怖度|作中|施療|検分|所在/),
    ).toEqual([])
  })
  it('大地が神の体だとは、文章で先に明かさない', () => {
    expect(hits(/神の(体|指|手|頭|胸|腹|目|肺|髪|心臓)|大地(が|は)(神|体)/)).toEqual([])
  })
  it('心臓の話は、4本目の楔の後に行ける所か、その条件のある会話だけに出る', () => {
    const late = /^(world\/regions\/heart|sim\/scenes\/heart|sim\/bosses\/sexton|app\/app)/
    const rest = hits(/心臓/, (f) => late.test(f.replaceAll('\\', '/')))
    expect(new Set(rest.map((l) => l.split(': ')[1]))).toEqual(
      new Set([
        'あとは心臓だけだ',
        '心臓に手を伸ばす',
        '墓守は、もう動かない。広間の心臓に手を伸ばし、鼓動を止める',
      ]),
    )
    const after = topics.filter((t) => [t.ask, ...t.lines].some((l) => l.includes('心臓')))
    for (const t of after) expect(t.if, t.id).toContain('heartOpen')
    for (const [id, n] of Object.entries(notes)) expect(n.text.join(), id).not.toMatch('心臓')
  })
  it('建物と地域の名に、体の部位が入らない', () => {
    const names = [...new Set(village().site.houses.map((h) => h.name))]
    expect(names.length).toBeGreaterThan(80)
    // 骨で組んだ門と礼拝堂は、材料の名なので除く。
    const part = /[指掌腕肩胸腹腰脚足頭顔目耳口鼻舌髪肺背]/
    expect(names.filter((n) => part.test(n.replace('船頭', '')))).toEqual([])
  })
})

it('用意した書き置きは、すべて世界のどこかで読める', () => {
  const placed = new Set(village().site.posts.map((p) => p.data?.['note'] ?? p.id))
  expect(Object.keys(notes).filter((id) => !placed.has(id))).toEqual([])
})

describe('地図に出る今の目的', () => {
  it('降りた時は、村へ行く道の方角を示す', () => {
    expect(aimWord(village().state)).toContain('道を東へ')
  })
  it('夜が明ければ、最初の夜の目的を残さない', () => {
    const { state } = village()
    state.folk.liese.met = true
    expect(aimWord(state)).toContain('最初の夜')
    state.time = 24 + 7
    expect(aimWord(state)).not.toContain('最初の夜')
    expect(aimWord(state)).toContain('リーゼ')
  })
  it('リーゼに会った後は、死者が歩き出すわけを知ることから、鼓動を止めることへ目的がつながる', () => {
    const { state } = village()
    state.folk.liese.met = true
    for (const time of [20, 24 + 7]) {
      state.time = time
      expect(aimWord(state), `${time}`).toMatch(/死者が歩き出すわけ.*聞く/)
    }
    state.flags['lost/liese'] = 1
    expect(aimWord(state)).toMatch(/死者が歩き出すわけ.*空き家/)
    state.flags['stakesKnown'] = 1
    expect(aimWord(state)).toMatch(/死者を起き上がらせる.*鼓動を止めるため.*楔を打ち直す/)
  })
  it('楔を打つ目的を知らせる話と書き置きは、どれも地鳴りで死者が歩くことを伝える', () => {
    const told = [
      ...topics.filter((t) => t.sets?.includes('stakesKnown')).map((t) => t.lines.join('')),
      ...Object.values(notes)
        .filter((n) => n.sets?.includes('stakesKnown'))
        .map((n) => n.text.join('')),
    ]
    expect(told).toHaveLength(2)
    for (const text of told) {
      expect(text).toMatch(/(死んだ人|死者)[^。]*歩/)
      expect(text).toContain('地鳴り')
      expect(text).toContain('楔')
    }
  })
  it('リーゼに会わないまま夜を越しても、居る村の名を出し、過ぎた刻限を残さない', () => {
    const { state } = village()
    for (const been of [0, 1]) {
      state.flags['been/village'] = been
      for (const [time, due] of [
        [17, true],
        [24 + 7, false],
        [24 * 4 + 12, false],
      ] as const) {
        state.time = time
        expect(aimWord(state)).toContain('五つ岩の村')
        expect(/日が落ちる前|最初の夜/.test(aimWord(state)), `${been} ${time}`).toBe(due)
      }
    }
  })
  it('目的の文に書いた方角は、実際の地形と合う', () => {
    const at = new Map([
      ['五つ岩の村', 'village'],
      ['沼', 'marsh'],
      ['都', 'city'],
    ] as const)
    // 図の上は北で、y は南へ増える。
    const ways = ['東', '南東', '南', '南西', '西', '北西', '北', '北東']
    const from = (a: keyof typeof places, b: keyof typeof places, way: string) =>
      Math.abs(
        wrap(
          Math.atan2(places[b].y - places[a].y, places[b].x - places[a].x) -
            (ways.indexOf(way) * Math.PI) / 4,
        ),
      )
    expect(from('ferry', 'village', '東')).toBeLessThan(0.6)
    let told = 0
    for (const id of keysOf(aims))
      for (const { text } of aims[id].steps) {
        const m = /^(五つ岩の村|沼|都)(?:から|の)([東西南北]{1,2})/.exec(text)
        if (!m) continue
        told++
        const a = [...at].find(([name]) => name === m[1])![1]
        expect(from(a, id, m[2]!), text).toBeLessThan(0.6)
      }
    expect(told).toBe(4)
  })
  it('都の門の札を読むと大聖堂の聞き書きを示し、読み終えると消える', () => {
    const g = village()
    g.set('stakesKnown')
    expect(aimWord(g.state)).not.toContain('大聖堂')
    const sign = g.site.posts.find((p) => p.name === '西の門の札')!
    g.set(`read/${sign.id}`)
    expect(aimWord(g.state)).toContain('大聖堂')
    const paper = g.site.posts.find((p) => p.data?.['note'] === 'refuge')!
    perform(g, 'read', paper.id)
    expect(aimWord(g.state)).not.toContain('大聖堂')
  })
  it('墓守が動かなくなった後は、心臓に手を伸ばすことを示す', () => {
    const g = village()
    for (const v of ['heartOpen', 'been/heart', 'sextonDown']) g.set(v)
    expect(aimWord(g.state)).toContain('心臓に手を伸ば')
  })
  it('地下では見た所を大きく描き、別の層で歩いた分は縮尺に含めない', () => {
    const g = village(),
      { state } = g,
      { hero } = state
    const ladder = g.site.passages.find((o) => o.place === '床下の梯子')!.b
    const steps = g.site.passages.find((o) => o.name === '地下への段')!.b
    state.tick = 40
    Object.assign(hero, ladder)
    remember(g)
    const first = belowView(state)
    expect(Math.hypot(ladder.x - steps.x, ladder.y - steps.y) * first.scale).toBeGreaterThan(24)
    Object.assign(hero, { layer: 0, x: 950, y: 350 })
    remember(g)
    Object.assign(hero, ladder)
    expect(belowView(state)).toEqual(first)
    state.sacks.push({ ...ladder, id: 10, y: ladder.y + 90, load: [] })
    const wide = belowView(state)
    expect(wide.scale).toBeLessThan(first.scale)
    expect(Math.abs(ladder.y - wide.y) * wide.scale).toBeLessThan(256)
    expect(Math.abs(ladder.y + 90 - wide.y) * wide.scale).toBeLessThan(256)
  })
  it('地下のどの階でも、見つけた出口が収まり、名前が互いにも印にも重ならない', () => {
    const g = village(),
      { site, state } = g
    state.tick = 40
    for (const { plan, layer } of site.survey.caves) {
      const points = site.passages.flatMap((o) =>
        [o.a, o.b]
          .filter((e) => e.layer === layer)
          .map((e) => ({ x: e.x, y: e.y, name: o.place ?? o.name })),
      )
      for (const { x, y } of [...plan.chambers, ...points]) {
        Object.assign(state.hero, { x, y, layer })
        remember(g)
      }
      const { x, y, scale } = belowView(state)
      const pins = points.map((e) => ({
        x: (e.x - x) * scale + 384,
        y: (e.y - y) * scale + 256,
        w: 14,
        h: 14,
        name: e.name,
      }))
      const taken: Label[] = [...pins, { x: 719, y: 50, w: 38, h: 46 }]
      for (const pin of pins) {
        expect(Math.abs(pin.x - 384), plan.id).toBeLessThan(384)
        expect(Math.abs(pin.y - 256), plan.id).toBeLessThan(256)
        const next = apart(taken, pin.x, pin.y, pin.name.length * 7.5 + 5, () => true)
        expect(next, plan.id + ' ' + pin.name).toBeDefined()
        expect(next!.x - next!.w).toBeGreaterThan(0)
        expect(next!.x + next!.w).toBeLessThan(768)
        expect(next!.y - next!.h).toBeGreaterThan(0)
        expect(next!.y + next!.h).toBeLessThan(512)
      }
      for (const [i, a] of taken.entries()) {
        if (i <= pins.length) continue
        for (const b of taken.slice(0, i))
          expect(
            Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.y - b.y) >= a.h + b.h,
            plan.id,
          ).toBe(true)
      }
    }
  })
  it('4本目の後は、裂けた床だけを地図に出し、別の道は現地の紙に任せる', () => {
    const g = village()
    g.set('stakesKnown')
    expect(aimWord(g.state)).toContain('残り4本')
    g.set('heartOpen')
    const text = aimWord(g.state)
    expect(text).toContain('大聖堂の床が裂け')
    const paper = g.site.posts.find((p) => p.name === '握られた紙')!
    expect(paper.text).toMatch(/厨房の床下.*水路/)
    g.set(`read/${paper.id}`)
    expect(aimWord(g.state)).toBe(text)
  })
})
