import { afterEach, expect, test, vi } from 'vitest'
import { make, type Proposal } from '../src/world/generation'
import { generatorVersion } from '../src/world/version'

const proposals: Proposal[] = []
const stop = vi.fn()
function mock(send: (w: EventTarget, q: Proposal) => void) {
  vi.stubGlobal(
    'Worker',
    class extends EventTarget {
      postMessage(q: Proposal) {
        proposals.push(q)
        send(this, q)
      }
      terminate = stop
    },
  )
}
afterEach(() => {
  proposals.length = 0
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
test('21A　同じ種と世界で再試行し、古い要求、別世界、別区画の地形を捨てる', async () => {
  mock((w, q) => {
    if (proposals.length === 1) {
      w.dispatchEvent(new Event('error'))
      return
    }
    for (const response of [
      proposals[0],
      { ...q, world: 'earlier' },
      { ...q, section: 'old' },
      { ...q, seed: 1 },
    ])
      w.dispatchEvent(new MessageEvent('message', { data: { ...response, land: { wrong: true } } }))
    w.dispatchEvent(new MessageEvent('message', { data: { ...q, land: { houses: [] } } }))
  })
  expect(await make(2, 518)).toEqual({ houses: [] })
  expect(proposals).toHaveLength(2)
  expect(proposals[0]).toMatchObject({ section: 'valley', version: generatorVersion, seed: 518 })
  expect(proposals[1]).toEqual({ ...proposals[0], request: proposals[0]!.request + 1 })
  expect(stop).toHaveBeenCalledTimes(2)
})
test('失敗は二度で打ち切り、生成版の違う地形で遊ばせない', async () => {
  mock((w, q) =>
    w.dispatchEvent(
      new MessageEvent('message', { data: { ...q, version: q.version - 1, land: {} } }),
    ),
  )
  await expect(make(1, 23)).rejects.toThrow('地形の検査')
  expect(stop).toHaveBeenCalledTimes(2)
})
test('Workerから届かなかった時も同じ種の再試行を一度だけ行う', async () => {
  vi.useFakeTimers()
  mock(() => {})
  const result = expect(make(2, 17)).rejects.toThrow('地形の検査')
  await vi.advanceTimersByTimeAsync(120000)
  await result
  expect(proposals.map((q) => q.seed)).toEqual([17, 17])
  expect(stop).toHaveBeenCalledTimes(2)
})
