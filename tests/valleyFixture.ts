import { generate } from '../src/world/land'

// 同じ地形で遊び方を比べる検査だけに使う。生成検査は毎回生成する。
// 複製前の地図は外に渡さず、戸、持ち物、個体、通行格子を試験ごとに分ける。
const initial = generate(518)
export const valley518 = () => structuredClone(initial)
