import { type Game, type Prop, type Slot, type Stack } from '../game/model'
import { capacity, equip, label, mass, recipes, slots, transfer, use } from '../game/items'
import { button, element, kg, panel, row } from './dom'

const where: Record<Slot, string> = {
  head: '頭',
  body: '肌着',
  armor: '胴',
  feet: '足',
  bag: '袋',
  hand: '主手',
  off: '副手',
  back: '背',
}
export function bags(g: Game, box: Prop | null, close: () => void) {
  const p = g.player
  const d = panel('持ち物', close, 'bags')
  const summary = element('p'),
    lists = element('div', '', 'lists'),
    bar = element('div', '', 'details')
  const tools = element('div', '', 'choices')
  d.append(
    summary,
    lists,
    bar,
    button(
      '手仕事',
      () => {
        tools.hidden = !tools.hidden
        if (!tools.hidden) tools.scrollIntoView({ block: 'nearest' })
      },
      'minor',
    ),
    tools,
  )
  tools.hidden = true
  for (const option of recipes(g))
    tools.append(
      button(option.name, () => {
        option.start()
        close()
      }),
    )
  function pack(s: Stack, mine: boolean) {
    const take = (count?: number) => {
      transfer(g, s.id, box, count)
      refresh()
    }
    const title =
      label(s.item) +
      (s.count > 1 ? ' ×' + s.count : '') +
      (s.water !== undefined ? '　' + (s.dirty ? '汚水' : '水') + s.water + '口' : '')
    const b = button(title, (e) => {
      if (e.shiftKey && box) {
        take()
        return
      }
      lists.querySelector('.chosen')?.classList.remove('chosen')
      b.classList.add('chosen')
      const buttons = []
      if (mine)
        buttons.push(
          button('使う', () => {
            use(g, s.id)
            close()
          }),
          button('着脱', () => {
            equip(g, s.id)
            refresh()
          }),
        )
      if (!mine || box) buttons.push(button(mine ? '預ける' : '取る', () => take(), 'gold'))
      if (mine)
        buttons.push(
          button('置く', () => {
            transfer(g, s.id, null)
            refresh()
          }),
        )
      if (s.count > 1)
        buttons.push(button(mine ? (box ? '1個預ける' : '1個置く') : '1個取る', () => take(1)))
      const info = [title, kg(mass([s]))]
      if (box) {
        const replaced =
          !mine && ['bag', 'pack'].includes(s.item)
            ? mass(p.items.filter((i) => i.slot === 'bag'))
            : 0
        info.push('移動後 ' + kg(mass(p.items) + (mine ? -1 : 1) * mass([s]) - replaced))
      }
      if (s.wear >= 0) info.push('残り' + s.wear + '回')
      if (s.expires?.length) {
        const edible = s.expires.filter((t) => t > g.time)
        if (edible.length < s.count) info.push('傷み ' + (s.count - edible.length))
        if (edible[0]) info.push('期限 ' + clockText(edible[0] - g.time))
      }
      if (s.loaded) info.push('装填済み')
      bar.replaceChildren(element('p', info.join('　')), row(...buttons))
      if (mine)
        bar.append(
          row(
            element('small', '登録'),
            ...[1, 2, 3, 4].map((n) =>
              button(
                n + ' ' + label(g.quick[n - 1] ?? ''),
                () => {
                  g.quick[n - 1] = s.item
                  refresh()
                },
                'minor',
              ),
            ),
          ),
        )
    })
    if (s.slot) b.prepend(element('small', where[s.slot]))
    if (s.wear >= 0 && s.wear <= 5) b.append(element('small', '残' + s.wear, 'red'))
    return b
  }

  function refresh() {
    summary.textContent =
      '体力 ' +
      Math.ceil(p.hp) +
      '　持久 ' +
      Math.floor(p.stamina) +
      '　水分 ' +
      Math.ceil(p.water) +
      '　満腹 ' +
      Math.ceil(p.food) +
      '　濡れ ' +
      Math.floor(p.wet)
    lists.replaceChildren()
    bar.replaceChildren(
      element(
        'p',
        box ? '品を選択　／　Shift＋クリックで移す' : '品を選ぶと、使用・装備・登録ができる',
      ),
    )
    function group(name: string, items: Stack[], mine: boolean) {
      const list = element('div', '', 'list')
      list.append(element('h3', name), ...items.map((s) => pack(s, mine)))
      if (!items.length) list.append(element('p', '空'))
      lists.append(list)
    }
    group(
      '身に付けた物',
      p.items.filter((s) => s.slot),
      true,
    )
    group(
      '荷物　' + slots(p.items) + ' / ' + capacity(p.items) + '　' + kg(mass(p.items)),
      p.items.filter((s) => !s.slot),
      true,
    )
    if (box) group(box.name + '　' + kg(mass(box.items)), box.items, false)
  }
  refresh()
}

function clockText(n: number) {
  return 'あと' + Math.ceil(n / 3600) + '時間'
}
