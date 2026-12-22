import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import { choices, subject } from '../src/ui/interact'
import { signPrompt } from '../src/ui/clues'
import { roadPost } from '../src/view/direction'

const world = () => start(valley518(), 518, '従士')
test('01B・06　同じ鋸屑でも、街道の位置や枝道で違うことが分かる', () => {
  const g = world()
  const landmarks = g.props.filter((b) => b.kind === 'sign' && b.id.startsWith('road-'))
  const traces = landmarks.filter((b) => !roadPost(b))
  const notes = traces.map((b) => {
    expect(subject(b)).toBe(b.name)
    const [first] = choices(g, b, () => {})
    expect(first?.name).toBe('調べる')
    first!.start()
    expect(g.notice).not.toBe(subject(b))
    return g.notice
  })
  expect(new Set(traces.map((b) => b.id.split('-')[1])).size).toBe(7)
  expect(traces.filter((b) => b.id.endsWith('-cut-trace'))).toHaveLength(7)
  expect(new Set(notes).size).toBe(notes.length)
  expect(notes.join()).toContain('獣道の方には靴跡だけ')
  for (const b of landmarks.filter(roadPost)) {
    expect(subject(b)).toBe('石の道標')
    expect(signPrompt(b)).toBe('石の道標を読む')
    const [first] = choices(g, b, () => {})
    expect(first?.name).toBe('読む')
    first!.start()
    expect(g.notice).toBe(b.name)
  }
})
test('03・06　地下の暮らし、足跡、立て札には操作してから気付くことがある', () => {
  const g = world()
  const marks = g.props.filter((b) => b.kind === 'sign')
  const before = JSON.stringify(marks)
  for (const b of marks) {
    expect(subject(b).length, b.id).toBeLessThanOrEqual(10)
    const [first] = choices(g, b, () => {})
    first!.start()
    expect(g.notice, b.id).not.toBe(subject(b))
    expect(g.notice, b.id).not.toBe(signPrompt(b))
    expect(g.until).toBe(g.tick + 90)
    if (b.id.endsWith('-note') || b.id.startsWith('cellar-')) {
      expect(g.notice).toBe(b.name)
      expect(signPrompt(b)).not.toContain(b.name)
    }
  }
  expect(JSON.stringify(marks)).toBe(before)
})
