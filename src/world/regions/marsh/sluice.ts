import type { Pulse } from '../../pulse.ts'

// 水門の位置と高さ。弁と綱は、同じ原点から毎コマ置く。
export const gate = { x: 790.5, y: 566, z: 4.9, turn: -Math.PI / 2 } as const
const three = (name: string) => [0, 1, 2].map((i) => name + i)
export const sluicePulse: readonly Pulse[] = [
  { ...gate, parts: three('sluiceShut'), when: '!marshLow' },
  { ...gate, parts: three('sluiceDrawn'), when: 'marshLow' },
  // 閉じている間は鼓動で張り直し、開けた後は引いたまま震える。
  { ...gate, parts: ['sluiceLine0', 'sluiceLine1', 'sluiceLine2'], when: '!marshLow' },
  { ...gate, parts: ['sluiceLine2', 'sluiceLine3'], when: 'marshLow' },
]
