import type { Region } from '../region.ts'
import { ferry } from './ferry.ts'
import { road } from './road.ts'
import { village } from './village/index.ts'
import { wild } from './wild.ts'
import { field } from './field/index.ts'
import { marsh } from './marsh/index.ts'
import { mine } from './mine/index.ts'
import { city } from './city/index.ts'
import { forest } from './forest/index.ts'
import { fortress } from './fortress/index.ts'
import { flower } from './flower/index.ts'
import { heart } from './heart/index.ts'

// 地形と配置を重ねる順。後の地域が前の地形を上書きする。野原は、ほかの物を避けて最後に埋める。
export const regions: readonly Region[] = [
  ferry,
  village,
  field,
  marsh,
  mine,
  city,
  forest,
  fortress,
  flower,
  heart,
  road,
  wild,
]
