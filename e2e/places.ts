export const places = {
  village: [510, 1510, 0],
  chapel: [588, 1511, 60],
  siege: [588, 1511, 150],
  woods: [444, 473, 0],
  fort: [1480, 397, 20],
  town: [1460, 1530, 60],
} as const
export type Place = keyof typeof places

export function known(name: string | null): name is Place {
  return name !== null && Object.hasOwn(places, name)
}
