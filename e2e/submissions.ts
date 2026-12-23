import type { crowd } from './crowds'
import { meter } from './meter'

type Scene = ReturnType<typeof crowd>

function begin() {
  meter.seen.clear()
  meter.rain = 0
}

// 初回と予熱を除き、描画したフレームごとに集計する。見えない個体を他の個体で補わない。
export function submissions(scene: Scene) {
  const { visitors, beasts, flames, gate, roof, cart } = scene
  const missing = new Set<string>()
  const frames = { rain: 0, cart: 0, fire: 0, closed: 0, open: 0, switches: 0, broken: 0 }
  let drawn = visitors.length
  let previous: boolean | undefined
  let before = 0
  let leastRain = Infinity
  meter.props.clear()
  meter.gate = undefined
  if (cart) meter.props.add(cart)
  if (roof) {
    meter.props.add(gate)
    meter.props.add(roof)
  }
  for (const b of flames) meter.props.add(b)
  function found(a: { id: string }) {
    if (meter.seen.has(a.id)) return true
    missing.add(a.id)
    return false
  }
  function record() {
    let actors = 0
    for (const a of visitors) if (found(a)) actors++
    drawn = Math.min(drawn, actors)
    for (const a of beasts) found(a)
    if (cart) {
      if (found(cart)) frames.cart++
      if (meter.rain > 0) frames.rain++
      leastRain = Math.min(leastRain, meter.rain)
    }
    if (flames.length) {
      let lit = 0
      for (const b of flames) if (found(b)) lit++
      if (lit === flames.length) frames.fire++
    }
    if (roof) {
      const open = !!gate.open
      if (meter.gate !== open || gate.barred || !scene.latch?.open) missing.add(gate.id)
      if (meter.seen.has(roof.id) !== open || !!roof.hp !== open || roof.falls) missing.add(roof.id)
      if (open) frames.open++
      else frames.closed++
      if (previous !== undefined && previous !== open) frames.switches++
      previous = open
    }
    frames.broken = scene.broken - before
  }
  return {
    begin,
    ready: () => {
      before = scene.broken
    },
    record,
    result: () => ({
      drawn,
      missing: [...missing],
      shown: { ...frames, leastRain: cart ? leastRain : 0 },
    }),
  }
}
