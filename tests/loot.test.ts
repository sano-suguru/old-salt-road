import assert from 'node:assert/strict'
import { expect, test } from 'vitest'
import { pickSpareBandage, type StorageSlot } from '../src/world/loot.ts'
import { unit } from '../src/world/random.ts'

// 抽選方法の差だけを比較するため、収納までの歩行距離を固定する。
function storages(raidedBank: 'W' | 'E'): StorageSlot[] {
  return [
    { id: 'W01', place: 'ward', metres: 180, open: true, raided: raidedBank === 'W' },
    { id: 'W02', place: 'guard', metres: 120, open: true, raided: raidedBank === 'W' },
    { id: 'W03', place: 'house', metres: 60, open: true, raided: raidedBank === 'W' },
    { id: 'W04', place: 'shed', metres: 70, open: true, raided: raidedBank === 'W' },
    { id: 'E01', place: 'ward', metres: 240, open: true, raided: raidedBank === 'E' },
    { id: 'E02', place: 'guard', metres: 190, open: true, raided: raidedBank === 'E' },
    { id: 'E03', place: 'house', metres: 110, open: true, raided: raidedBank === 'E' },
    { id: 'E04', place: 'shed', metres: 130, open: true, raided: raidedBank === 'E' },
    { id: 'E05', place: 'ward', metres: 180, open: false, raided: raidedBank === 'E' },
    { id: 'W05', place: 'house', metres: Infinity, open: true, raided: raidedBank === 'W' },
  ]
}

test('同じシードと用途キーの抽選は、別の抽選を挟んでも再現できる', () => {
  const roll = unit(42, 'v1/spareBandage')
  expect(unit(42, 'v1/raid')).not.toBe(roll)
  expect(unit(43, 'v1/spareBandage')).not.toBe(roll)
  expect(unit(42, 'v1/spareBandage')).toBe(roll)
})

test('予備包帯は鍵のかかった棚と到達不能な棚を除き、抽選区間の両端を扱う', () => {
  const slots = storages('W')
  expect(pickSpareBandage([], 0)).toBeUndefined()
  expect(pickSpareBandage(slots.slice(-2), 0.5)).toBeUndefined()
  expect(pickSpareBandage(slots, 0)?.id).toBe('E01')
  expect(pickSpareBandage(slots, 1 - Number.EPSILON)?.id).toBe('W04')
  expect(() => pickSpareBandage(slots, 1)).toThrow(RangeError)
  expect(() => pickSpareBandage([...slots, ...slots], 0)).toThrow('duplicate slot')
})

const emptyTotals = { ward: 0, guard: 0, house: 0, shed: 0, raided: 0, far: 0 }

function record(counts: typeof emptyTotals, slot: StorageSlot) {
  counts[slot.place]++
  if (slot.raided) counts.raided++
  if (slot.metres > 150) counts.far++
}

test('予備包帯の配置が候補順に依存しないことと、1万シードでの一様抽選と重み付き抽選の分布を確認する', () => {
  const banks = { W: storages('W'), E: storages('E') }
  // 比較群は各岸の01〜04の8か所をID順に並べ、同じ乱数で等確率に選ぶ。
  const baseline = ['E01', 'E02', 'E03', 'E04', 'W01', 'W02', 'W03', 'W04']
  const uniform = { ...emptyTotals }
  const weighted = { ...emptyTotals }
  for (let seed = 0; seed < 10_000; seed++) {
    const slots = banks[unit(seed, 'v1/raid') < 0.5 ? 'W' : 'E']
    const roll = unit(seed, 'v1/spareBandage')
    const selected = pickSpareBandage(slots, roll)
    assert.ok(selected?.open && Number.isFinite(selected.metres))
    assert.equal(pickSpareBandage(slots.toReversed(), roll)?.id, selected.id)
    record(weighted, selected)
    const id = baseline[Math.floor(roll * baseline.length)]
    const comparison = slots.find((slot) => slot.id === id)
    assert.ok(comparison)
    record(uniform, comparison)
  }
  expect(uniform).toEqual({
    ward: 2523,
    guard: 2469,
    house: 2523,
    shed: 2485,
    raided: 4986,
    far: 3761,
  })
  expect(weighted).toEqual({
    ward: 5378,
    guard: 2624,
    house: 1373,
    shed: 625,
    raided: 1968,
    far: 6702,
  })
})
