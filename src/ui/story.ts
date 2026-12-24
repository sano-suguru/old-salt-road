import { epilogue } from '../game/ending'
import type { Game, Job } from '../game/model'
import { button, element, menu } from './dom'

// 旅の始まりと、次の弔い人が着いた時に重ねる短い文章。操作は止めない。
const origins: Record<Job, string> = {
  従士: '主の葬列には、間に合わなかった。',
  弓兵: '森で射た獣が、三日続けて起き上がった。',
  工兵: '最後に組んだのは橋ではなく、棺だった。',
  修道騎士: '修道院の門は、外から釘で打たれていた。',
}
const errand =
  'アルブルックの司祭へ、最後の蜜蝋を届ける。煙は、三日前から見えている。何を燃やしているのか、確かめて来い。'
const successor = '前の弔い人は戻らなかった。煙は、まだ上がっている。鐘の鳴る方へ、街道を下る。'
export const foreword = (g: Game) =>
  g.actors.some((a) => a.name === '弔い人') ? [successor] : [origins[g.player.job], errand]

export function showEnding(g: Game, resume: () => void) {
  const page = element('div', '', 'epilogue')
  epilogue(g.ending!).forEach((line, i) => {
    const p = element('p', line)
    p.style.animationDelay = i * 1.6 + 0.4 + 's'
    page.append(p)
  })
  const next = button('目を開ける', () => {
    if (g.ending) g.ending.seen = true
    resume()
  })
  next.style.animationDelay = epilogue(g.ending!).length * 1.6 + 0.4 + 's'
  page.append(next)
  menu.replaceChildren(page)
  menu.className = 'ending'
}
