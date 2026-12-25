import type { Region } from '../region.ts'
import { village } from './village.ts'

// 地形と配置を重ねる順。後の地域が前の地形を上書きする。
export const regions: readonly Region[] = [village]
