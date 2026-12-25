import type { Body } from '../index.ts'
import { armored } from './armored.ts'
import { bannerman } from './bannerman.ts'
import { blackKnight } from './blackKnight.ts'
import { blind } from './blind.ts'
import { bloated } from './bloated.ts'
import { drowned } from './drowned.ts'
import { ghoul } from './ghoul.ts'
import { hand } from './hand.ts'
import { headless, severed } from './headless.ts'

// 人型の敵とボス。
export const people: Record<string, Body> = {
  bloated: { draw: bloated },
  armored: { draw: armored },
  headless: { draw: headless },
  severed: { draw: severed },
  ghoul: { draw: ghoul },
  drowned: { draw: drowned },
  hand: { draw: hand },
  bannerman: { draw: bannerman },
  blackKnight: { draw: blackKnight },
  blind: { draw: blind },
}
