import { wrap } from './math.ts'

// 打たれた向きと正面との差から、倒れた体を回す角度を出す。背中から倒れる時は、頭が後ろになる。
export const lieTurn = (way: number) => 0.8 * (Math.abs(way) > 1.9 ? wrap(way + Math.PI) : way)
