import type { Built, FolkId, SpeakerId, State } from './state.ts'

// 1 tick 分の操作。画面側は、この形に直して渡すだけにする。
export type Command =
  | { do: 'use'; act: string; target: string; data?: string }
  | { do: 'stop' }
  | { do: 'take'; store: string; index: number; n: number }
  | { do: 'put'; store: string; index: number; n: number }
  | { do: 'equip'; index: number; hand?: 'right' | 'left' | 'back' }
  | { do: 'unequip'; slot: 'right' | 'left' | 'back' | 'body' | 'head' | 'feet' | 'cloak' }
  | { do: 'swap' }
  | { do: 'consume'; index: number }
  | { do: 'coat'; index: number }
  | { do: 'treat'; index: number; wound: number }
  | { do: 'press' }
  | { do: 'drop'; index: number; n: number }
  | { do: 'quick'; slot: number }
  | { do: 'assign'; slot: number; id: string | null }
  | { do: 'make'; recipe: string }
  | { do: 'fix'; slot: 'right' | 'left' | 'back' | 'body' }
  | { do: 'light' }
  | { do: 'ground' }
  | { do: 'throw'; index: number }
  | { do: 'build'; kind: Built['kind']; x: number; y: number; turn: number }
  | { do: 'talk'; who: SpeakerId; topic: string }
  | { do: 'trade'; who: FolkId; give: [number, number][]; get: [string, number][] }
  | { do: 'guard'; who: FolkId }
  | { do: 'sleep'; hours: number; bed?: string }
  | { do: 'choose'; id: NonNullable<State['ending']> }
  | { do: 'cast' }
  | { do: 'quell' }
export type Input = {
  // 世界の向きで表した歩く向き。長さは最大1。
  mx: number
  my: number
  // 狙う向きと、狙う高さ（-1 脚、0 胴、1 頭）。
  aim: number
  aimed: boolean
  height: number
  // 照準の先までの距離。投げる物の落ちる所に使う。
  far: number
  run: boolean
  crouch: boolean
  guard: boolean
  attack: boolean
  heavy: boolean
  shove: boolean
  dodge: boolean
  // 弓を引いて構えている。
  draw: boolean
  commands: Command[]
}
export const still = (): Input => ({
  mx: 0,
  my: 0,
  aim: 0,
  aimed: false,
  height: 0,
  far: 6,
  run: false,
  crouch: false,
  guard: false,
  attack: false,
  heavy: false,
  shove: false,
  dodge: false,
  draw: false,
  commands: [],
})
