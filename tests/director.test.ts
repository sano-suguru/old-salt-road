import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect } from 'vitest'
import { cached, keyFor, save } from '../tools/director/cache.ts'
import { level } from '../tools/director/movie.ts'
import { start } from '../tools/director/play.ts'
import { readStory, stride, ticks } from '../tools/director/story.ts'

const preset = readFileSync('tools/director/trailer.json', 'utf8')
const shot = { id: 'lane', seconds: 2, x: 425, y: 235, hour: 11 }

it('全編の長さとカットの境界が本番と試写で一致する', () => {
  const cuts = readStory(preset)
  expect(cuts).toHaveLength(19)
  const total = cuts.reduce((n, c) => n + ticks(c), 0)
  expect(total / stride(false)).toBe(2250)
  expect(total / stride(true)).toBe(375)
  for (const c of cuts) expect(ticks(c) % stride(true)).toBe(0)
})

it('単独で撮影しても夕方の村で同じ時刻に最初の鼓動が鳴る', () => {
  const [cut] = readStory(preset, 'even')
  if (!cut || !('x' in cut)) throw Error('夕方の村がありません')
  const { game, advance } = start(cut)
  const beats: number[] = []
  for (let i = 0; i < ticks(cut); i++)
    if (advance(i) && game.cues.some((c) => c.name === 'heartbeat' && c.stuff === 'first'))
      beats.push(i)
  expect(beats).toEqual([70])
})

it('撮影前に誤った設定や範囲外の操作を拒否する', () => {
  for (const bad of [
    { id: '../bad' },
    { seconds: 0.1 },
    { hour: 24 },
    { hero: 'x' },
    { weather: 'hail' },
    { titel: 'open' },
    { foes: [['toString', 1, 2]] },
    { flags: [1] },
    { keys: [[0, 61, 'attack']] },
    { walk: [[-61, 0, 0]] },
    { walk: [[30, 30, 0]] },
  ]) {
    expect(() => readStory(JSON.stringify([{ ...shot, ...bad }]))).toThrow()
  }
  expect(() => readStory(JSON.stringify([shot, shot]))).toThrow(/重複/)
  expect(() => readStory(preset, 'absent')).toThrow(/場面/)
})

it('並び、名前、音量の変更では再撮影せず、画面や操作が変われば撮り直す', () => {
  const key = keyFor(shot, 'v1', 1, false)
  expect(keyFor({ db: -30, ...shot, id: 'other' }, 'v1', 1, false)).toBe(key)
  for (const k of [
    keyFor({ ...shot, weather: 'rain' }, 'v1', 1, false),
    keyFor({ ...shot, keys: [[0, 6, 'attack']] }, 'v1', 1, false),
    keyFor(shot, 'v2', 1, false),
    keyFor(shot, 'v1', 6, false),
    keyFor(shot, 'v1', 1, true),
  ])
    expect(k).not.toBe(key)
})

it('書きかけのカットや壊れた音を再利用しない', () => {
  const dir = mkdtempSync(join(tmpdir(), 'director-'))
  try {
    const base = join(dir, 'cut')
    writeFileSync(join(dir, 'video.mp4'), 'video')
    writeFileSync(join(dir, 'audio.raw'), 'audio')
    expect(cached(base)).toBe(false)
    save(dir, base)
    expect(cached(base)).toBe(true)
    writeFileSync(base + '.raw', 'wrong')
    expect(cached(base)).toBe(false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('音の左右を保ってピークと端を抑え、無音や壊れた値は拒否する', () => {
  const data = new Float32Array(4000).fill(0.001)
  data[2000] = 2
  data[2001] = -1
  level(data, -12)
  expect(data[0]).toBe(0)
  expect(data.at(-1)).toBe(0)
  expect(data[2000]).toBeCloseTo(0.84)
  expect(data[2001]).toBeCloseTo(-0.42)
  expect(() => level(new Float32Array(2), -21)).toThrow()
  expect(() => level(new Float32Array([NaN, 1]), -21)).toThrow()
})
