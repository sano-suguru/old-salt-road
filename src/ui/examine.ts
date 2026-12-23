import type { Option } from '../game/life'
import { notify, type Actor, type Game, type Prop } from '../game/model'
import { canTrade } from '../game/village'
import { button, element, panel } from './dom'
import { choices, reach, subjects, waterOption } from './interact'

type Target = Prop | Actor
type Controls = {
  close: () => void
  open: (box: Prop) => void
  choose: (t: Target, a: Option) => void
  highlight: (parts: Prop[] | undefined) => void
  traders: Actor[]
}

function same(a: Option, b?: Option) {
  return (
    b &&
    a.name === b.name &&
    a.detail === b.detail &&
    a.disabled === b.disabled &&
    a.move === b.move &&
    a.risk?.length === b.risk?.length &&
    !a.risk?.some((r, i) => r !== b.risk?.[i])
  )
}

// 最初に調べた対象を保つ。歩いて近づいた別の荷や戸は、もう一度調べて選ぶ。
export function examine(
  g: Game,
  near: Target[],
  river: Option | null,
  angle: number,
  ui: Controls,
) {
  const d = panel('調べる', ui.close, 'examine')
  let preview: Option | undefined
  function hide(a: Option) {
    if (preview === a) {
      preview = undefined
      ui.highlight(undefined)
    }
  }
  function control(a: Option, select: () => void) {
    const item = button(a.name, () => {
      if (item.isConnected) select()
    })
    if (a.detail) {
      item.append(element('small', a.detail, 'water-note'))
      item.ariaDescription = a.detail
    }
    item.disabled = !!a.disabled
    if (a.risk) {
      item.classList.add('red')
      const show = () => {
        preview = a
        ui.highlight(a.risk)
      }
      item.addEventListener('pointerenter', show)
      item.addEventListener('focus', show)
      item.addEventListener('pointerleave', () => hide(a))
      item.addEventListener('blur', () => hide(a))
    }
    return item
  }
  const groups = near.map((t) => {
    const title = element('h3')
    const group = element('div', '', 'choices')
    group.role = 'group'
    d.append(title, group)
    const previous: Option[] = []
    return { t, title, group, previous }
  })
  let water: { action: Option; item: HTMLButtonElement } | undefined
  function change() {
    notify(g, '様子が変わった。操作を選び直そう')
    refresh()
  }
  function refresh(current = reach(g), supply = river && waterOption(g)) {
    const names = subjects(g, near, angle)
    let any = false
    let warning = false
    ui.traders.length = 0
    for (const [i, { t, title, group, previous }] of groups.entries()) {
      const list = current.includes(t) ? choices(g, t, ui.open) : []
      if (list.length) {
        any = true
        if (!('kind' in t) && canTrade(g, t)) ui.traders.push(t)
        if (title.textContent !== names[i]) title.textContent = group.ariaLabel = names[i]!
      }
      if (title.hidden !== !list.length) title.hidden = group.hidden = !list.length
      // 同じ操作は押下・フォーカスと引き渡す現物を保つ。差し替えたボタンに押下を渡さない。
      for (const [j, a] of list.entries()) {
        if (a.risk) warning = true
        const old = previous[j]
        if (old && same(old, a)) continue
        const item = control(a, () => {
          // 最後の表示から次の更新まで（最大9 tick）にも火は消え、戸は動く。
          if (!reach(g).includes(t)) {
            ui.close()
            notify(g, '手が届かない')
          } else if (!same(a, choices(g, t, ui.open)[j])) change()
          else ui.choose(t, a)
        })
        if (old) {
          hide(old)
          group.children[j]!.replaceWith(item)
        } else group.append(item)
        previous[j] = a
      }
      while (previous.length > list.length) {
        hide(previous.pop()!)
        group.lastElementChild!.remove()
      }
    }
    d.classList.toggle('dismantle', warning)
    if (water && !same(water.action, supply ?? undefined)) {
      water.item.remove()
      water = undefined
    }
    if (!water && supply) {
      const item = control(supply, () => {
        if (!same(supply, waterOption(g) ?? undefined)) change()
        else {
          ui.close()
          supply.start()
        }
      })
      d.append(item)
      water = { action: supply, item }
    }
    if (!any && !water) {
      ui.close()
      notify(g, 'もう少し近づく')
    }
  }
  refresh(near, river)
  return d.isConnected ? refresh : undefined
}
