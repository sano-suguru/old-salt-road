import { cartOverturned, fieldKitchen, gunPit, mantlet } from '../forms/field-gear.ts'
import { tentA, tentB, tentC, tentCommander, tentD } from '../forms/field-tents.ts'
import {
  winchPost,
  winchMast,
  winchPostFallen,
  winchStump,
  dugout,
  palisadeStakes,
  trenchLadder,
  trenchPlank,
  watchPost,
} from '../forms/field-works.ts'
import { ossuary, tollGate, tollHouse } from '../forms/field-toll.ts'
import {
  siegeBase,
  siegeFallen,
  siegePeg,
  siegePull,
  siegeSnapped,
  siegeStand,
} from '../forms/siege.ts'
import type { Parts } from '../part.ts'

export const field: Parts = {
  tentA,
  tentB,
  tentC,
  tentD,
  tentCommander,
  dugout,
  trenchPlank,
  trenchLadder,
  palisadeStakes,
  watchPost,
  winchPost,
  winchMast,
  winchPostFallen,
  winchStump,
  siegeBase,
  siegeFallen,
  siegeStand,
  siegePeg,
  siegeSnapped,
  siegePull0: siegePull(0),
  siegePull1: siegePull(0.35),
  siegePull2: siegePull(0.7),
  siegePull3: siegePull(1),
  fieldKitchen,
  gunPit,
  tollHouse,
  tollGate,
  ossuary,
  mantlet,
  cartOverturned,
}
