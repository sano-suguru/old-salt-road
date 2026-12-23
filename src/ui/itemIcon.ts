import type { Stack } from '../game/model'
import { torchState } from './torch'

// 16×16。刃先、革紐、布の折り目を品ごとに描き分ける。装備欄と手仕事で共用。
const iron = '#a0b6ba',
  bright = '#eff0d9',
  gold = '#e9b858',
  oak = '#ae6f39',
  leather = '#81442d',
  linen = '#cbb88c',
  red = '#bc4d36',
  green = '#8d9956',
  shade = '#4d392f'
type Drawing = [string, string][]
const tunic = 'M5 2H7V4H9V2H11L15 6 13 9 11 7V14H5V7L3 9 1 6Z'
const blade = 'M5 10L12 2 15 1 14 4 6 11Z'
const grip = 'M1 13L5 9 7 11 3 15H1Z'
const axe = 'M7 2L12 4 14 7 10 10 9 6 5 5Z'
const shaft = 'M1 14L12 3 13 4 2 15Z'
const rope =
  'M4 12L2 10V6L6 2H10L14 6V10L10 14H6V12H9L12 9V7L9 4H7L4 7V9L6 11V8L8 6H10V8L8 9V10L12 14H10Z'
const drawings: Record<string, Drawing> = {
  sword: [
    [oak, grip],
    [iron, blade],
    [bright, 'M5 10L12 2 15 1 6 10Z'],
    [gold, 'M2 8L3 7 9 13 8 14Z M1 13H3V15H1Z'],
  ],
  knife: [
    [oak, grip],
    [iron, 'M5 9L9 5 13 4 12 7 7 11Z'],
    [bright, 'M5 9L9 5 13 4 6 10Z'],
    [gold, 'M4 9L5 8 8 11 7 12Z'],
  ],
  axe: [
    [oak, shaft],
    [iron, axe],
    [bright, 'M7 2L12 4 14 7 12 9 10 5Z'],
  ],
  mace: [
    [oak, shaft],
    [iron, 'M6 4L10 1 14 3 15 7 12 10 8 8Z'],
    [bright, 'M8 3L10 2 14 6 13 8Z'],
  ],
  staff: [
    [oak, 'M2 15L1 13 10 3V1H14V4H12L4 15Z'],
    [linen, 'M1 13L10 3V1H13L10 5 2 14Z'],
  ],
  spear: [
    [oak, shaft],
    [bright, 'M8 5L15 1 11 8 8 8Z'],
  ],
  bow: [
    [linen, 'M1 14L14 1 14 2 2 14Z'],
    [oak, 'M1 14V8L4 3 9 1H15V3H10L6 5 3 9V14Z'],
    [gold, 'M2 8L4 3 9 1V2L5 4 3 8Z'],
  ],
  arrow: [
    [linen, shaft],
    [iron, 'M9 3L15 1 13 7Z'],
    [bright, 'M1 11L5 8 4 12 6 11 5 14H1Z'],
  ],
  shield: [
    [gold, 'M2 2H14V10L8 15 2 10Z'],
    [leather, 'M3 3H13V9L8 14 3 9Z'],
    [oak, 'M4 3H8V13L4 9Z'],
    [gold, 'M7 3H9V12H7Z M3 6H13V8H3Z'],
  ],
  helmet: [
    [iron, 'M2 10V6L6 2H10L14 6V10H9V14H7V10Z'],
    [bright, 'M3 8V6L6 3H8L5 6V8Z'],
    [gold, 'M2 8H14V10H2Z'],
  ],
  linen: [
    [linen, tunic],
    [bright, 'M1 6L5 2H7L5 6 3 8Z M5 4H7V13H5Z'],
    [oak, 'M5 9H11V10H5Z'],
  ],
  coat: [
    [leather, tunic],
    [oak, 'M1 6L5 2H7V9H5V7L3 9Z M5 11H7V13H5Z'],
    [linen, 'M5 2H7V4H9V2H11V4L8 6 5 4Z'],
    [gold, 'M5 9H11V10H5Z'],
  ],
  mail: [
    [iron, tunic],
    [bright, 'M3 5H12V6H3Z M5 8H11V9H5Z M5 11H11V12H5Z'],
  ],
  shoes: [
    [leather, 'M2 2H7V12H1V9L3 7Z M9 4H14V14H7V11L10 9Z'],
    [oak, 'M2 2H7V5H2Z M9 4H14V7H9Z'],
    [linen, 'M1 11H7V12H1Z M7 13H14V14H7Z'],
  ],
  bag: [
    [leather, 'M2 6L8 1 14 6V14H2Z'],
    [oak, 'M3 7L8 2 13 7H11L8 4 5 7Z M2 6H14V9L8 11 2 9Z'],
    [gold, 'M7 8H9V12H7Z'],
  ],
  flask: [
    [leather, 'M6 2H10V5L13 8V13L10 15H5L2 12V8L6 5Z'],
    [oak, 'M6 5L10 7 8 13H4L3 9Z'],
    [gold, 'M6 1H10V4H6Z'],
    [linen, 'M5 4H11V5H5Z M4 8H6V10H4Z'],
  ],
  bread: [
    [oak, 'M1 10L4 6 9 3H13L15 6V9L10 13 5 14 1 13Z'],
    [gold, 'M1 10L4 6 9 3H13L14 7 9 11 5 12 1 12Z'],
    [linen, 'M4 7L6 6 8 10 6 10Z M8 5L10 4 12 8 10 8Z'],
  ],
  cloth: [
    [linen, 'M1 7L6 3 15 6V11L10 14 1 11Z'],
    [bright, 'M1 7L6 3 15 6 10 10Z'],
    [oak, 'M2 8L10 11 14 8V9L10 12 2 9Z'],
  ],
  clean: [
    [iron, 'M1 7L6 3 15 6V11L10 14 1 11Z'],
    [bright, 'M1 7L6 3 15 6 10 10Z'],
    [green, 'M4 8L9 4 11 5 6 9V12H4Z'],
  ],
  bandage: [
    [linen, 'M1 9L8 3H12L15 6V9L8 14H4L1 11Z'],
    [bright, 'M1 9L8 3H12L15 6 8 11H4Z'],
    [shade, 'M5 11H7V13H5Z'],
    [red, 'M6 5L8 3 13 8 11 10Z'],
  ],
  key: [
    [gold, 'M8 2H14V8H10L4 14H1V11H3V9H5L8 6Z'],
    [shade, 'M10 4H12V6H10Z'],
    [bright, 'M8 2H14V3H9V5H8Z'],
  ],
  flint: [
    [iron, 'M1 10L4 4H9L12 11H9L7 6H5L4 10Z'],
    [linen, 'M5 12L9 9H13L15 13H6Z'],
    [gold, 'M12 1H13V4H12Z M13 5L15 3V5L13 6Z'],
  ],
  whetstone: [
    [iron, 'M1 10L10 3 15 5V9L6 15 1 13Z'],
    [bright, 'M1 10L10 3 15 5 6 12Z'],
  ],
  mallet: [
    [oak, shaft],
    [iron, 'M6 2L8 1 15 8 12 10 5 4Z'],
    [bright, 'M6 2L8 1 15 8 14 9Z'],
  ],
  nail: [
    [iron, shaft],
    [bright, 'M7 2L8 1 14 7 13 8Z'],
  ],
  plank: [
    [oak, 'M1 10L10 1 15 5 6 15H4L1 12Z'],
    [linen, 'M1 10L10 1 14 4 5 13Z'],
    [leather, 'M5 10L11 4 10 6Z'],
  ],
  wood: [
    [oak, 'M1 10L10 1 14 5 5 14H1Z'],
    [linen, 'M1 10H5V14H1Z M2 9L10 1 11 2 3 10Z'],
  ],
  rope: [
    [linen, rope],
    [gold, 'M2 6L6 2H10V3H7L3 7Z'],
  ],
  torch: [
    [oak, shaft],
    [red, 'M7 6L12 1 15 4 10 9Z'],
    [gold, 'M8 5L10 3 13 6 11 8Z'],
    [linen, 'M6 7L7 6 10 9 9 10Z M11 2L12 1 15 4 14 5Z'],
  ],
  candle: [
    [linen, 'M5 5H10V14H5Z'],
    [bright, 'M5 5H7V14H5Z'],
    [shade, 'M7 2H8V5H7Z'],
    [oak, 'M3 13H12V15H3Z'],
  ],
  wax: [
    ['#7d5f2c', 'M2 6L11 3 14 6V12L5 15 2 12Z'],
    ['#b58d45', 'M2 6L11 3 14 6 5 9Z'],
    ['#94733a', 'M3 8L5 9V14L3 12Z'],
    [shade, 'M7 9H9V11H7Z M10 8H12V10H10Z'],
  ],
  tallow: [
    ['#a08a58', 'M5 7H11V14H5Z'],
    ['#c4ad74', 'M5 7H7V12H5Z M10 9H12V12H10Z'],
    [shade, 'M8 4H9V7H8Z'],
    [oak, 'M3 13H13V15H3Z'],
  ],
  salve: [
    [oak, 'M3 6H13V14H3Z'],
    [linen, 'M4 7H12V9H4Z'],
    [green, 'M5 6H11V8H5Z'],
    [shade, 'M3 13H13V14H3Z'],
  ],
  splint: [
    [oak, 'M3 1H6V15H3Z M10 1H13V15H10Z'],
    [linen, 'M2 4H14V6H2Z M2 10H14V12H2Z'],
  ],
  apple: [
    [red, 'M2 8L5 5H11L14 8V11L11 15H5L2 11Z'],
    [green, 'M8 5V2L13 1 11 4Z'],
    [linen, 'M4 7H6V9H4Z'],
  ],
  meat: [
    [bright, 'M1 11H6V15H1Z'],
    [red, 'M4 8L9 2H13L15 5V8L9 13H5Z'],
    [linen, 'M7 7L10 4H12L8 8Z'],
  ],
  fish: [
    [iron, 'M1 10L4 11 7 5 12 2H15V6L10 10 5 12 7 15H1Z'],
    [bright, 'M4 11L7 5 12 2H15L8 7Z'],
    [shade, 'M11 4H13V6H11Z'],
  ],
  pot: [
    [iron, 'M1 5H15V8H13V12L10 14H6L3 12V8H1Z'],
    [bright, 'M1 5H15V6H1Z M4 8H6V12H4Z'],
  ],
  grain: [
    [gold, 'M3 13L9 7V4L12 1V5L15 4 13 7H10L8 9H12L8 11H6L3 15Z'],
    [linen, 'M6 8V3L8 6V8Z M3 10V6L5 9V10Z'],
  ],
  // かさばる資材の木口、蝶番、八本の輻は床置き・運搬中と共通。
  log: [
    [leather, 'M1 9L9 1H13L15 3V7L7 15H3L1 13Z'],
    [oak, 'M1 9L9 1H12L3 10Z M7 13L14 6V8L7 15Z'],
    [linen, 'M1 10L3 8H6L8 10V13L6 15H3L1 13Z'],
    [oak, 'M3 10H6V13H3Z'],
  ],
  panel: [
    [oak, 'M3 1H13V15H3Z'],
    [leather, 'M6 1H7V15H6Z M9 1H10V15H9Z'],
    [iron, 'M2 3H10V5H2Z M2 11H10V13H2Z'],
    [gold, 'M10 7H12V9H10Z'],
  ],
  wheel: [
    [iron, 'M5 1H11L15 5V11L11 15H5L1 11V5ZM6 3L3 6V10L6 13H10L13 10V6L10 3Z'],
    [oak, 'M7 2H9V14H7Z M2 7H14V9H2Z M3 4L4 3 13 12 12 13Z M12 3L13 4 4 13 3 12Z'],
    [gold, 'M6 6H10V10H6Z'],
    [shade, 'M7 7H9V9H7Z'],
  ],
  branch: [[oak, shaft + ' M6 10V5L8 3V9Z M8 8H14L12 10H6Z']],
  stone: [
    [iron, 'M1 9L5 3H10L15 8 14 12 10 14H4Z'],
    [shade, 'M1 9L6 11H11L15 8 14 12 10 14H4Z'],
  ],
  iron: [
    [iron, 'M1 9L8 3H14V8L9 13H2Z'],
    [bright, 'M1 9L8 3H14L8 9Z'],
    [shade, 'M8 10L14 4V8L9 13Z'],
  ],
  straw: [
    [gold, 'M1 9L9 1 15 7 7 15Z'],
    [linen, 'M2 10L10 2 11 3 3 11Z M5 13L13 5 14 6 6 14Z'],
    [leather, 'M4 6L6 4 12 10 10 12Z'],
  ],
  flour: [
    [linen, 'M2 13V8L5 4 4 1H12L11 4 14 8V13L12 15H4Z'],
    [bright, 'M3 12V9L7 5H9L7 8V12Z'],
    [oak, 'M4 4H12V6H4Z'],
  ],
  raw: [
    [red, 'M1 8L8 2H13L15 4V9L9 14H4L1 12Z'],
    [linen, 'M1 8L8 2H13L7 5 5 8 1 10Z M6 13L10 8 11 4 13 5 12 9 8 13Z'],
  ],
  roast: [
    [linen, 'M1 11H6V15H1Z'],
    [leather, 'M4 8L9 2H13L15 5V8L9 13H5Z'],
    [gold, 'M6 6L7 5 12 10 11 11Z M9 3L10 2 14 6 13 7Z'],
  ],
  cooked: [
    [oak, 'M1 10L4 11 7 5 12 2H15V6L10 10 5 12 7 15H1Z'],
    [leather, 'M11 4H13V6H11Z M8 4L11 7 10 8 7 5Z M6 7L9 10 8 11 5 8Z'],
  ],
  crudeKnife: [
    [oak, grip],
    [iron, 'M4 9L10 3V5H13L10 9H8V11H6Z'],
    [linen, 'M3 11L5 9 7 11 5 13Z'],
  ],
  poleaxe: [
    [oak, shaft],
    [iron, axe + ' M9 6L15 1 14 4 12 7Z'],
    [bright, 'M7 2L12 4 14 7 12 9 10 5Z'],
  ],
  greatsword: [
    [oak, grip],
    [iron, 'M4 9L12 1H15V4L7 12Z'],
    [bright, blade],
    [gold, 'M1 6L2 5 11 14 10 15Z M1 13H3V15H1Z'],
  ],
  bill: [
    [oak, shaft],
    [bright, 'M8 5L15 1 11 8 8 8Z M10 6L7 3 4 6V2H8L12 6Z'],
  ],
  club: [
    [leather, shaft],
    [oak, 'M5 8L10 2H14V6L8 11Z'],
    [shade, 'M8 5L10 3 13 6 11 8Z'],
  ],
  hammer: [
    [oak, shaft],
    [iron, 'M5 3L8 1 12 5 15 6 14 9 10 7Z'],
    [bright, 'M4 3L7 1 9 3 6 5Z'],
  ],
  crudeStaff: [
    [oak, 'M1 13L6 7 9 6 11 1H14L11 7 8 8 3 15Z'],
    [linen, 'M5 8L7 6 10 9 8 11Z'],
  ],
  longbow: [
    [linen, shaft],
    [oak, 'M1 15V9L3 5 7 2 15 1 14 3 8 4 5 6 3 10 2 15Z'],
    [leather, 'M2 6L5 3 7 5 4 8Z'],
  ],
  crossbow: [
    [oak, 'M1 12L12 2 14 4 4 15H1Z'],
    [linen, 'M2 6L10 14 9 15 1 7Z'],
    [iron, 'M1 6L7 1 15 9 10 15 9 14 12 9 7 4 2 7Z'],
  ],
  bolt: [
    [oak, 'M3 12L10 5 11 6 4 13Z'],
    [iron, 'M8 4L14 2 12 8Z'],
    [red, 'M2 10L5 8 8 11 5 14H2Z'],
  ],
  sling: [
    [linen, 'M1 14L7 5 8 6 4 12 11 9 12 10 2 15Z'],
    [leather, 'M6 5L11 2 15 6 12 11Z'],
    [iron, 'M9 5H12V8H9Z'],
  ],
  javelin: [
    [oak, shaft],
    [bright, 'M10 4L15 1 12 6 10 6Z'],
    [red, 'M1 13L4 10 6 12 3 15H1Z'],
  ],
  buckler: [
    [iron, 'M5 2H11L14 5V11L11 14H5L2 11V5Z'],
    [oak, 'M5 4H11L12 5V11L11 12H5L4 11V5Z'],
    [bright, 'M6 6H10V10H6Z'],
  ],
  leather: [
    [leather, 'M4 1H6V4H10V1H12V6H14V14H2V6H4Z'],
    [gold, 'M9 6H11V8H9Z M9 10H11V12H9Z'],
  ],
  rough: [
    [oak, tunic],
    [leather, 'M8 8H11V11H8Z M4 12H7V15H4Z'],
  ],
  pack: [
    [leather, 'M1 3H15V15H1Z'],
    [oak, 'M1 5H15V9H1Z'],
    [linen, 'M3 2H5V14H3Z M11 2H13V14H11Z'],
    [gold, 'M2 7H6V10H2Z M10 7H14V10H10Z'],
  ],
  crudeMallet: [
    [oak, shaft],
    [leather, 'M5 4L8 1 15 8 12 11Z'],
    [linen, 'M6 3L8 1 10 3 8 5Z'],
  ],
  sledge: [
    [oak, shaft],
    [iron, 'M4 4L8 1 15 8 12 12Z'],
    [bright, 'M4 4L8 1 10 3 6 6Z'],
    [shade, 'M11 9L13 6 15 8 12 12Z'],
  ],
}
const lit: Drawing = [
  [oak, shaft],
  [red, 'M7 6L9 1 10 4 13 0 13 5 16 4 13 9 10 9Z'],
  [gold, 'M8 6L11 3 11 6 14 5 11 9H10Z'],
  [bright, 'M9 7L11 6 10 8Z'],
]
const spent: Drawing = [
  [oak, 'M1 14L9 6 10 7 2 15Z'],
  [shade, 'M7 6L10 3 13 6 10 9Z'],
  [iron, 'M8 5L10 3 11 4 10 5 12 5 13 6 11 8Z'],
  [linen, 'M6 7L7 6 10 9 9 10Z'],
]
const burnsUntil = (item: string | Stack) => (typeof item === 'string' ? 0 : (item.litUntil ?? 0))
export function itemIcon(item: string | Stack, time = 0) {
  const id = typeof item === 'string' ? item : item.item
  const state = typeof item === 'string' ? undefined : torchState(item, time)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  if (!Object.hasOwn(drawings, id)) return svg
  const paths =
    id === 'torch' && state === '燃えさし'
      ? spent
      : id === 'torch' && time < burnsUntil(item)
        ? lit
        : drawings[id]!
  for (const [fill, d] of paths) {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('fill', fill)
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}
