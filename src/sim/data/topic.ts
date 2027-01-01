import type { SpeakerId } from '../state.ts'

// 住民の会話。if は全部を満たした時だけ出す条件で、story.ts の holds が読む。
// 一度聞いた話は、again がない限り一覧から消える。
export type Topic = {
  id: string
  who: SpeakerId
  ask: string
  lines: readonly string[]
  if?: readonly string[]
  again?: boolean
  // 話した後に立てる旗、受け取る物、渡す物、信頼の増え方。
  sets?: readonly string[]
  gives?: readonly string[]
  needs?: readonly (readonly [string, number])[]
  trust?: number
  // 住民が、主人公の後ろを歩く。
  follow?: boolean
  heal?: boolean
  first?: boolean
  // 島が静まった後も話す。付いていない話は、結末の後には出さない。
  late?: boolean
  // 旅をする人が、その何番目の場所にいる間に話すか。
  legs?: readonly number[]
  // 朝と昼に会った時の、最初の一行。
  day?: string
}
export const t = (
  who: SpeakerId,
  id: string,
  ask: string,
  lines: readonly string[],
  o: Partial<Topic> = {},
): Topic => ({ who, id: `${who}/${id}`, ask, lines, ...o })
