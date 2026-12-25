import { keysOf } from '../../core/keys.ts'
import type { Parts } from '../part.ts'
import { city } from './city.ts'
import { common } from './common.ts'
import { field } from './field.ts'
import { flower } from './flower.ts'
import { forest } from './forest.ts'
import { fortress } from './fortress.ts'
import { furniture } from './furniture.ts'
import { goods } from './goods.ts'
import { heart } from './heart.ts'
import { marsh } from './marsh.ts'
import { mine } from './mine.ts'
import { nature } from './nature.ts'
import { relics } from './relics.ts'
import { village } from './village.ts'

// 地域ごとに一つのファイルへ焼き、近づいた時に読み込む。
export const packs = {
  common,
  furniture,
  goods,
  nature,
  relics,
  village,
  field,
  marsh,
  mine,
  city,
  forest,
  fortress,
  flower,
  heart,
} satisfies Record<string, Parts>
export type Pack = keyof typeof packs
export const packNames = keysOf(packs)
