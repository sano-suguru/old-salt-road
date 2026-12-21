/**
 * 包帯の予備一組を、用途と荒らされた区画から選ぶ小さな比較実験。
 * README.md の推奨環境で node loot-check.ts を実行。依存パッケージなし。
 * ゲーム本体とは分けた検証用。距離は手入力した歩行距離で、地形探索は行わない。
 */
type Bank = "west" | "east";
type Place = "ward" | "guard" | "house" | "shed";
type Slot = {id:string; bank:Bank; place:Place; metres:number; open:boolean};
const slots: Slot[] = [
  {id:"W01", bank:"west", place:"ward",  metres:180, open:true},
  {id:"W02", bank:"west", place:"guard", metres:120, open:true},
  {id:"W03", bank:"west", place:"house", metres: 60, open:true},
  {id:"W04", bank:"west", place:"shed",  metres: 70, open:true},
  {id:"E01", bank:"east", place:"ward",  metres:240, open:true},
  {id:"E02", bank:"east", place:"guard", metres:190, open:true},
  {id:"E03", bank:"east", place:"house", metres:110, open:true},
  {id:"E04", bank:"east", place:"shed",  metres:130, open:true},
  {id:"E05", bank:"east", place:"ward", metres:180, open:false},
  {id:"W05", bank:"west", place:"house",metres:Infinity, open:true}
];
function unit(seed:number, key:string):number {
  // 安定した ASCII のキー。ゲーム抽選用。順序や他用途の呼び出し数に依存させない。
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i=0; i<key.length; ++i) h=Math.imul(h ^ key.charCodeAt(i), 16777619);
  h=Math.imul(h ^ (h>>>16),0x7feb352d);
  h=Math.imul(h ^ (h>>>15),0x846ca68b);
  return ((h ^ (h>>>16))>>>0) / 4294967296;
}
const base:Record<Place,number> = {ward:8,guard:4,house:2,shed:1};
function pick(rows:Slot[], raided:Bank, u:number, weighted:boolean): Slot|undefined {
  if (!(u>=0 && u<1)) throw Error("u must be in [0,1)");
  const a=rows.filter(r=>r.open && Number.isFinite(r.metres) && r.metres>=0)
    .sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);
  if (new Set(a.map(s=>s.id)).size!==a.length) throw Error("duplicate slot");
  const w=a.map(s=>weighted ? base[s.place]*(s.bank===raided ? 1 : 4) : 1);
  let n=Math.floor(u*w.reduce((x,y)=>x+y,0));
  for(let i=0;i<a.length;i++){n-=w[i];if(n<0)return a[i];}
  return undefined; // 候補なし。必須品なら呼び出し元で修復を行う。
}
function check(ok:boolean){if(!ok)throw Error("配置条件違反");}
check(!pick([], "west", 0, true));
check(!pick(slots.slice(-2), "east", 0.5, true));
check(pick(slots,"west",0,true)?.id==="E01");
check(pick(slots,"west",1-Number.EPSILON,true)?.id==="W04");
const N=10000;
for(const weighted of [false,true]){
  const counts:Record<Place,number>={ward:0,guard:0,house:0,shed:0};
  let hit=0,far=0;
  for(let seed=0; seed<N; ++seed){
    const raided=unit(seed,"v1/raid")<0.5?"west":"east";
    const u=unit(seed,"v1/spareBandage");
    const s=pick(slots,raided,u,weighted);
    if(!s)throw Error("no candidate");
    check(s.open && Number.isFinite(s.metres));
    check(s.id===pick([...slots].reverse(),raided,u,weighted)?.id);
    counts[s.place]++; if(s.bank===raided)hit++; if(s.metres>150)far++;
  }
  check(Object.values(counts).reduce((a,b)=>a+b,0)===N);
  console.log({weighted,N,counts,raided:hit,over150m:far});
}
