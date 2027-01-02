import { afterEach, expect, it, vi } from 'vitest'
import { Quarry } from '../src/render/quarry.ts'
import type { Answer, Ask } from '../src/render/quarry.worker.ts'
import { floored } from '../src/world/build.ts'
import { flood } from '../src/world/regions/marsh/land.ts'
import { Site } from '../src/world/site.ts'
import { survey } from '../src/world/survey.ts'
import { turf } from '../src/world/turf.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('部品の担当には地面を頼まず、前の世界から遅れて届いた区画を捨てる', () => {
  const hands: Hand[] = []
  class Hand {
    jobs: Ask[] = []
    onmessage!: (e: { data: Answer }) => void
    constructor() {
      hands.push(this)
    }
    postMessage(ask: Ask) {
      this.jobs.push(structuredClone(ask))
    }
  }
  vi.stubGlobal('Worker', Hand)
  const quarry = new Quarry('/', 3)
  const site = new Site(7, survey(7, ['ferry-village']))
  quarry.world(site)
  quarry.state({ marsh: 2 }, ['marshDry'])
  quarry.pack('a')
  const first = vi.fn()
  quarry.turf(0, 8, 16, first)
  quarry.turf(0, 16, 16, vi.fn())
  const [parts, ...ground] = hands
  expect(parts!.jobs).toEqual([{ kind: 'pack', pack: 'a', url: '/packs/a.bin' }])
  for (const hand of ground) {
    expect(hand.jobs).toEqual([
      { kind: 'world', seed: 7, closed: ['ferry-village'], decks: site.decks },
      { kind: 'state', levels: { marsh: 2 }, flags: ['marshDry'] },
      expect.objectContaining({ kind: 'turf' }),
    ])
  }
  const jobs = () => hands.flatMap((h) => h.jobs.filter((j) => j.kind === 'turf'))
  const old = jobs().map((j) => j.id)
  quarry.world(new Site(1, survey(1)))
  const next = vi.fn()
  quarry.turf(0, 8, 16, next)
  const current = jobs().find((j) => !old.includes(j.id))!
  const answer = (id: number) =>
    ground[0]!.onmessage({ data: { kind: 'turf', id, data: new Uint8Array(), tall: 1 } })
  answer(old[0]!)
  expect(first).not.toHaveBeenCalled()
  expect(next).not.toHaveBeenCalled()
  expect(quarry.room).toBe(3)
  answer(current.id)
  expect(next).toHaveBeenCalledOnce()
  expect(quarry.room).toBe(4)
})
it('束を受け取った割合は、大きさがすべて分かるまで進めず、届くまで後戻りしない', () => {
  let give!: (a: Answer) => void
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = vi.fn()
      set onmessage(f: (e: { data: Answer }) => void) {
        give ??= (data) => f({ data })
      }
    },
  )
  const quarry = new Quarry('/', 2)
  const names = ['a', 'b']
  for (const n of names) quarry.pack(n)
  expect(quarry.received(names)).toBe(0)
  give({ kind: 'got', pack: 'a', got: 50, all: 100 })
  expect(quarry.received(names)).toBe(0)
  give({ kind: 'got', pack: 'b', got: 0, all: 300 })
  expect(quarry.received(names)).toBe(0.125)
  give({ kind: 'got', pack: 'b', got: 900, all: 300 })
  expect(quarry.received(names)).toBe(0.875)
  for (const pack of names) give({ kind: 'pack', pack, names: [] })
  expect(quarry.received(names)).toBe(1)
})
it('床を渡した後も、旗で隠れる草と水門を開けた岸を本編と同じ色と高さで描く', async () => {
  // 実際のスレッドと同じようにメッセージを複製する。
  const receive = vi.fn<(data: Answer) => void>()
  const worker = {
    onmessage: (_e: { data: Ask }) => Promise.resolve(),
    postMessage: receive,
  }
  vi.stubGlobal('self', worker)
  await import('../src/render/quarry.worker.ts')
  const ask = (data: Ask) => worker.onmessage({ data: structuredClone(data) })
  const site = new Site(1, survey(1))
  site.put('boat', 91, 316, { when: 'ashore' })
  await ask({ kind: 'world', seed: site.seed, closed: [], decks: site.decks })
  const { land, lookAt } = site.survey
  let next = 0
  const plot = async (x: number, y: number) => {
    const id = next++
    await ask({ kind: 'turf', id, layer: 0, x, y })
    const ans = receive.mock.lastCall![0]
    if (ans.kind !== 'turf') throw Error('地面が届いていない')
    const expected = turf(land, x, y, lookAt, undefined, floored(site, 0))
    expect(ans.id).toBe(id)
    expect(ans.tall).toBe(expected.tall)
    expect(Buffer.compare(ans.data, expected.data)).toBe(0)
    return ans.data
  }
  const grass = await plot(88, 312)
  const bank = await plot(744, 560)
  const levels = { [flood.name]: flood.low }
  site.on = (name) => name === 'ashore'
  land.levels = levels
  land.refill()
  await ask({ kind: 'state', levels, flags: ['ashore'] })
  expect(Buffer.compare(grass, await plot(88, 312))).not.toBe(0)
  expect(Buffer.compare(bank, await plot(744, 560))).not.toBe(0)
})
