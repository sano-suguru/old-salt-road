import type { Pulse } from '../../pulse.ts'

// 昇降櫓。後ろの腱が縮むたびに、輪が少し回り、釣り合いの石が下がる。
export const lift = { x: 1022, y: 495.2 } as const
export const liftPulse: readonly Pulse[] = [
  { parts: [0, 1, 2, 3].map((i) => `liftPull${i}`), ...lift, turn: 0 },
  { parts: ['liftWheel'], ...lift, up: 8.25, turn: 0, roll: 0.45 },
  {
    parts: [0, 1, 2].map((i) => `liftWeight${i}`),
    x: lift.x + 1.05,
    y: lift.y - 2.92,
    base: lift,
    up: 3.72,
    hang: 2.5,
    turn: 0,
    sway: [0.04, 0.03],
  },
]
