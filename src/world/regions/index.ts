import type { Region } from '../region.ts'
import { ferry } from './ferry.ts'
import { road } from './road.ts'
import { village } from './village/index.ts'
import { wild } from './wild.ts'

// 地形と配置を重ねる順。後の地域が前の地形を上書きする。野原は、ほかの物を避けて最後に埋める。
export const regions: readonly Region[] = [ferry, village, road, wild]
