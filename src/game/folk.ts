import type { Actor, Game } from './model'

// 住民の名前。保存にも表示にも同じ名前を使う。
export const folk = ['リーゼ', 'ティル', 'ヨースト', 'ベルタ', 'マティス'] as const
export type Folk = (typeof folk)[number]
export const isFolk = (name: string): name is Folk => (folk as readonly string[]).includes(name)
export type Resident = Actor & { name: Folk }
export const isResident = (a: Actor): a is Resident => isFolk(a.name)
export const dwellings: Record<Folk, string> = {
  リーゼ: 'D-h2',
  ティル: 'D-h1',
  ヨースト: 'A-h1',
  ベルタ: 'E-h0',
  マティス: 'F-h0',
}
export const dwelling = (house: string) => Object.values(dwellings).includes(house)
export const boyId = 'D-boy'
export const motherId = 'D-mother'
export const husbandId = 'E-husband'

// 起き上がった後も、同じ人として探す。
export const person = (g: Game, name: Folk) =>
  g.actors.find((a) => a.name === name || (a.was === name && !!a.risen))
export const alive = (g: Game, name: Folk) =>
  g.actors.some((a) => a.name === name && a.hp > 0 && !a.risen)

export const knows = (g: Game, id: string) => !!g.happened?.includes(id)
export function learn(g: Game, id: string) {
  if (!knows(g, id)) (g.happened ??= []).push(id)
}
// 調べた痕跡のうち、住民の話を変えるもの。
const evidence: Record<string, string> = {
  'under-D-n0': 'furnace',
  'under-D-n1': 'cloth',
  'under-D-n2': 'cloth',
  'under-D-x1': 'cloth',
  'under-A-n1': 'cloth',
}
export function witness(g: Game, id: string) {
  const fact = evidence[id]
  if (fact) learn(g, fact)
  if (id.startsWith('else-')) learn(g, id)
}
