// 仕様書15節。開けられる収納までの歩行距離は呼び出し側で求める。
const weights = { ward: 8, guard: 4, house: 2, shed: 1 }

export type StorageSlot = {
  id: string
  place: keyof typeof weights
  raided: boolean
  metres: number
  open: boolean
}

export function pickSpareBandage(
  slots: readonly StorageSlot[],
  roll: number,
): StorageSlot | undefined {
  if (!(roll >= 0 && roll < 1)) throw new RangeError('roll must be in [0,1)')
  const candidates = slots
    .filter((slot) => slot.open && Number.isFinite(slot.metres) && slot.metres >= 0)
    .toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  if (new Set(candidates.map((slot) => slot.id)).size !== candidates.length) {
    throw new Error('duplicate slot')
  }

  const chances = candidates.map((slot) => weights[slot.place] * (slot.raided ? 1 : 4))
  let ticket = Math.floor(roll * chances.reduce((sum, weight) => sum + weight, 0))
  for (const [index, weight] of chances.entries()) {
    ticket -= weight
    if (ticket < 0) return candidates[index]
  }
  return undefined
}
