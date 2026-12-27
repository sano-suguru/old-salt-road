import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { topics } from '../src/sim/data/talk.ts'
import { notes } from '../src/sim/data/notes.ts'
import { aimWord } from '../src/ui/words.ts'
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
    const late = /^(world\/regions\/heart|sim\/scenes\/heart|sim\/bosses\/warden|app\/app)/
    const rest = hits(/心臓/, (f) => late.test(f.replaceAll('\\', '/')))
    expect(new Set(rest.map((l) => l.split(': ')[1]))).toEqual(
      new Set(['あとは心臓だけだ', '心臓に手を伸ばす', '心臓を守るもの']),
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

describe('地図に出る今の目的', () => {
  it('楔を打ち終えた後は、正面のほかの道を示し、書き置きを読むと詳しくなる', () => {
    const g = village()
    g.set('stakesKnown')
    expect(aimWord(g.state)).toContain('残り4本')
    g.set('heartOpen')
    expect(aimWord(g.state)).toContain('町の下の水路')
    const paper = g.site.posts.find((p) => p.name === '握られた紙')!
    g.set(`read/${paper.id}`)
    expect(aimWord(g.state)).toContain('酒場の厨房')
  })
})
