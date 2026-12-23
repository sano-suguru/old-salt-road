import { inject } from 'vitest'

// Vitest の起動時に一度だけ生成した地図。生成そのものの検査は毎回生成する。
// 配られた地図は外に渡さず、戸、持ち物、個体、通行格子を試験ごとに分ける。
const initial = inject('valley518')
export const valley518 = () => structuredClone(initial)
