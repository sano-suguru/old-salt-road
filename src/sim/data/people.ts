// 会って話せる人の名と肩書き。
export const residents = ['liese', 'till', 'jost', 'berta', 'mathis'] as const
export const travellers = ['surveyor', 'monk', 'buyer', 'clerk'] as const
// 話はできるが、敵としても動く人。
export const strangers = ['sergeant'] as const
export type Resident = (typeof residents)[number]
export type Traveller = (typeof travellers)[number]
export type Stranger = (typeof strangers)[number]
export const people: Record<
  Resident | Traveller | Stranger | 'elsa',
  { name: string; role: string }
> = {
  liese: { name: 'リーゼ', role: '薬師' },
  till: { name: 'ティル', role: '少年' },
  jost: { name: 'ヨースト', role: '坑夫' },
  berta: { name: 'ベルタ', role: '鐘を作る人' },
  mathis: { name: 'マティス', role: '渡し守' },
  surveyor: { name: 'ユッタ', role: '測量士' },
  monk: { name: 'クレメンス', role: '修道士' },
  buyer: { name: 'ハーゲン', role: '血の買い付け人' },
  clerk: { name: 'エッカート', role: '役人' },
  sergeant: { name: 'ロルフ', role: '脱走兵' },
  elsa: { name: 'エルゼ', role: '先に島へ来た人' },
}
// 夜に起き上がった住民を倒し、遺体を調べた時に見つかる物。ティルは起き上がらない。
export const remains: Partial<Record<string, string>> = {
  liese: '首の布の下に、光る筋がある。前掛けの隠しに、小さな靴下が片方だけ入っている。',
  jost: '背の管は、もう温かくない。右手は、まだ釘を握る形をしている。',
  berta: '耳に綿が詰めてある。指の煤は、洗っても落ちなかったらしい。',
  mathis: '帳面が懐にある。最後の行に、自分の名が書いてある。',
}
// 旅をする人が、次の場所へ移る条件。lost を満たすと、そこで命を落とす。
export type Leg = {
  if?: readonly string[]
  // if の代わりに満たしてもよい条件。
  or?: readonly string[]
  lost?: readonly string[]
  // 主人公が隣にいても、すぐに移る。
  now?: boolean
}
export const journeys: Record<Traveller, readonly Leg[]> = {
  surveyor: [
    { lost: ['stakes>=3', '!surveyorLeg'] },
    { if: ['stakes>=1'], lost: ['stakes>=3', '!surveyorLeg'] },
    { if: ['stakes>=2', 'surveyorLeg'] },
    { if: ['stakes>=3'] },
  ],
  monk: [{}, { if: ['stakes>=1'] }, { if: ['stakes>=2'] }, { if: ['heartOpen'] }],
  buyer: [
    {},
    { if: ['stakes>=1'] },
    { if: ['stakes>=2'], or: ['buyerFed>=3'] },
    { if: ['stakes>=3'], or: ['buyerFed>=6'], lost: ['buyerEnd'] },
  ],
  clerk: [{}, { if: ['clerkCarry'], now: true }],
}
// 旅の途中で会った時の、最初のひと言。会うたびに替わる。
export const arrivals: Record<
  Traveller | Stranger,
  readonly (readonly [text: string, when?: string])[][]
> = {
  surveyor: [
    [['布の付いた杭は、踏まないでくれ。']],
    [['足は、ついてる。歩けるかは、別の話だ。', 'surveyorLeg'], ['……あんたか。足をやられた。']],
    [['地図？　……ああ。もう描いてない。']],
    [['帰りの舟を待ってる。来ないのは、知ってる。']],
  ],
  monk: [
    [['おはようございます。……朝の挨拶は、いつしてもいいものです。']],
    [['聞きました。一本、打ったのですね。']],
    [['大きな声は出さないで。この人たちが驚きます。']],
    [['ここから先は、私の足では下りられません。']],
  ],
  buyer: [
    [['値は落とさんよ。落ちるのは、物のほうだ。']],
    [
      ['よう。……手を見るか。まだ少し光るが、昨日よりはいい。', 'buyerCured'],
      ['よう。……この手か。手袋だよ、手袋。'],
    ],
    [
      ['あんたの薬は効いた。腹が減るんだ。ありがたいことに。', 'buyerCured'],
      ['足音で分かった。目は、もう、まぶしくてな。'],
    ],
    [['舟を待ってる。積み荷は、俺だけだ。', 'buyerCured'], ['値は……いくらだったかな。']],
  ],
  sergeant: [
    [
      ['……行くなら行け。もう、何も持ってない。', 'bandYield'],
      ['袖を下ろせ。光ってるのが、ここから見える。', 'bandEye>=3'],
      ['火に当たっていけ。背中は、こっちで見る。', 'bandPaid'],
      ['あんたか。……通れ。', 'bandAwe'],
      ['素手で来たのか。値切れると思うな。', 'bandEye>=2'],
      ['ひどい血だな。座り込むなよ。夜に困る。', 'bandEye>=1'],
      ['また来たか。払う物は。'],
    ],
  ],
  clerk: [
    [['踏むなと言った。覚えておけ。']],
    [
      ['大聖堂の床が開いたそうだな。帳面に、書く欄がない。', 'heartOpen'],
      ['机が、下へ傾いとる。床の下で、何かが開きかけているな。', 'stakes>=3'],
      ['用件を言え。……仕事をしている気になれる。'],
    ],
  ],
}
// 結末の後に会った時の言葉。初めて会う人は、先に名乗る。
export const afterwards: Record<Resident | Traveller | Stranger, { name: string; stop: string }> = {
  liese: {
    name: 'リーゼ。薬師よ。',
    stop: '灯りが、ただの火になった。それでいいのよね。',
  },
  till: {
    name: 'ティル。……ここの、村の。',
    stop: '誰も歩いてない。……静かだ。',
  },
  jost: {
    name: 'ヨーストだ。見ての通り、動けん。',
    stop: '管が冷えた。……まだ、息はしてる。',
  },
  berta: {
    name: 'ベルタよ。鐘を作ってる。',
    stop: '鐘が、ひとつの音に聞こえる。',
  },
  mathis: {
    name: 'マティスだ。',
    stop: '昨夜は、数えなかった。',
  },
  surveyor: {
    name: 'ユッタ。測量士だ。',
    stop: '地面が動かない。杭が、昨日の場所にある。',
  },
  monk: {
    name: '修道士のクレメンスです。',
    stop: '一晩、床に手を当てていました。……もう、冷たい。',
  },
  buyer: {
    name: 'ハーゲンだ。海の向こうから来た。',
    stop: '瓶の中身が、ただの黒い水になった。値の付けようがない。',
  },
  sergeant: {
    name: 'ロルフ。城塞で見張りをしてた。',
    stop: '塔の灯りが消えた。……降りてもいいのか、もう。',
  },
  clerk: {
    name: '第二書記のエッカートだ。踏むなよ。',
    stop: '今朝は、誰も出勤せん。死んだ数が、初めて合った。',
  },
}
// 倒れた後に、また会った時の言葉。一度目と、それより後。
export const returned: Record<
  Resident | Traveller | Stranger,
  readonly [first: string, again: string]
> = {
  liese: [
    '……道で冷たくなってたって、聞いたのに。手を貸して。……脈がある。',
    'また、冷たくなってたのね。何も聞かない。座って。',
  ],
  till: [
    'おまえ、死んだって聞いた。……まねしてるんじゃ、ないよな。',
    'また、起きたのか。あいつらと、同じだ。……でも、しゃべる。',
  ],
  jost: [
    'あんたは死んだと、壁越しに聞いた。……あんたも、死なせてもらえんのか。',
    'またか。……俺よりは、歩けるだけいい。',
  ],
  berta: [
    'あなたの分の釘を、数えておいたの。……要らなくなったのね。',
    '釘は、しまわずに置いてある。悪く取らないで。',
  ],
  mathis: [
    '昨日、あんたを死んだ方に数えた。……今日は、数が合わん。',
    'あんたの名は、消したり書いたりで、紙が薄くなった。',
  ],
  surveyor: [
    'おい。……道端で、手を組ませてやったはずだぞ。',
    '線を引き直すのは慣れてる。あんたの分も、また引き直すさ。',
  ],
  monk: [
    'あなたのために、もう祈ってしまいました。……取り消した方が、よいのでしょうか。',
    'もう、驚きません。……驚かない自分に、驚いています。',
  ],
  buyer: [
    '死んだと聞いて、荷を値踏みに行くところだった。気を悪くするなよ。',
    'あんたに掛けた金は、いつも外れる。',
  ],
  sergeant: [
    '塔から見てた。倒れて、動かなくなった。……なんで、歩いてくるんだ。',
    '交代の者に、あんたは撃つなと言ってある。起きるから、と。',
  ],
  clerk: [
    '死亡の届けは、もう受け取った。取り下げの用紙はない。',
    '生きているなら、先に言え。書類が二重になる。',
  ],
}
// 始めにいる所。村に住むのは二人だけで、旅の人は野営地を移る。
export const firstPlace: Readonly<Record<Resident | Traveller | Stranger | 'elsa', string>> = {
  liese: 'home',
  till: 'home',
  jost: 'mine',
  berta: 'city',
  mathis: 'marsh',
  surveyor: 'road',
  monk: 'road',
  buyer: 'road',
  clerk: 'road',
  sergeant: 'away',
  elsa: 'away',
}
