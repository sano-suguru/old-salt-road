import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { wrap } from '../src/core/math.ts'
import { aims } from '../src/sim/data/aims.ts'
import { topics } from '../src/sim/data/talk.ts'
import { notes } from '../src/sim/data/notes.ts'
import { perform } from '../src/sim/offers.ts'
import { aimWord, gripWords } from '../src/ui/words.ts'
import { places } from '../src/world/chart.ts'
import { arena, put, village } from './sim-arena.ts'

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
      new Set(['あとは心臓だけだ', '心臓に手を伸ばす']),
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

describe('掴まれている時の言葉', () => {
  it('相手の名と、主人公から見た向きを出す', () => {
    const g = arena(),
      { hero } = g.state
    hero.facing = 0
    const f = put(g, 'walker', 0, 1)
    expect(gripWords(g)).toBe('')
    hero.held = { by: f.id, t: 0, pull: 100, full: 100 }
    for (const [x, y, side] of [
      [1, 0, '前'],
      [0, 1, '右'],
      [0, -1, '左'],
      [-1, 0, '背後'],
    ] as const) {
      Object.assign(f, { x: hero.x + x, y: hero.y + y })
      expect(gripWords(g)).toBe(`${side}から、歩く死者に掴まれている`)
    }
  })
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
  it('楔を打ち終えた後は、正面のほかの道を示し、書き置きを読むと詳しくなる', () => {
    const g = village()
    g.set('stakesKnown')
    expect(aimWord(g.state)).toContain('残り4本')
    g.set('heartOpen')
    expect(aimWord(g.state)).toContain('町の下の水路')
    const paper = g.site.posts.find((p) => p.name === '握られた紙')!
    g.set(`read/${paper.id}`)
    expect(aimWord(g.state)).toContain('酒場の厨房の床下')
  })
})
