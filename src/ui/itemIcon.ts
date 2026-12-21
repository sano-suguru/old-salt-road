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
    [red, 'M7 7L9 3 14 1 15 6 12 9 9 9Z'],
    [gold, 'M8 7L12 3V7L10 8Z'],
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
}
const related: Record<string, string> = {
  crudeKnife: 'knife',
  poleaxe: 'axe',
  greatsword: 'sword',
  bill: 'spear',
  club: 'staff',
  hammer: 'mallet',
  crudeStaff: 'staff',
  longbow: 'bow',
  crossbow: 'bow',
  bolt: 'arrow',
  sling: 'rope',
  javelin: 'spear',
  buckler: 'shield',
  leather: 'coat',
  rough: 'linen',
  pack: 'bag',
  crudeMallet: 'mallet',
  sledge: 'mallet',
  log: 'wood',
  panel: 'plank',
  branch: 'staff',
  stone: 'whetstone',
  straw: 'grain',
  wheel: 'rope',
  iron: 'whetstone',
  flour: 'bag',
  raw: 'meat',
  roast: 'meat',
  cooked: 'fish',
}
export function itemIcon(item: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const id = Object.hasOwn(related, item) ? related[item]! : item
  if (!Object.hasOwn(drawings, id)) return svg
  for (const [fill, d] of drawings[id]!) {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('fill', fill)
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}
