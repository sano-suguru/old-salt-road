import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
type Road={ends:[string,string]; targetM:number; cart:boolean}
type Area={id:string; name:string; centerM:[number,number]; buildings:number; underground:string; undead:number; monsters:Record<string,number>}
type Weapon={id:string;kind:'melee'|'ranged';source:string;damage:number;stamina:number;massG:number;durability:number;rangeM:number;phasesS?:number[];noiseM?:number[];ammo?:string}
type Design={regions:Area[];roads:Road[];weapons:Weapon[];widthM:number;heightM:number}
const d:Design=JSON.parse(readFileSync(new URL('design.json',import.meta.url),'utf8'))
const {regions,roads,weapons}=d
const byId=new Map(regions.map(a=>[a.id,a]))
assert.equal(byId.size,6)
assert.equal(d.widthM*d.heightM,6291456)
assert.equal(regions.reduce((sum,a)=>sum+a.buildings,0),144)
assert.equal(regions.reduce((sum,a)=>sum+a.undead,0),296)
assert.equal(new Set(regions.map(a=>a.underground)).size,6)
assert.equal(new Set(regions.flatMap(a=>Object.keys(a.monsters))).size,12)
assert.equal(regions.reduce((sum,a)=>sum+Object.values(a.monsters).reduce((u,v)=>u+v,0),0),16)
assert.equal(roads.length,7)
assert.equal(new Set(roads.map(r=>[...r.ends].sort().join(''))).size,7)
for(const r of roads){
 const [a,b]=r.ends.map(k=>byId.get(k)!.centerM)
 assert.ok(r.targetM>=Math.hypot(a[0]-b[0],a[1]-b[1]))
}
function visit(edges:Road[]){
 const seen=new Set(['D'])
 for(let k=0;k<regions.length;k++) for(const {ends:[a,b]} of edges){
  if(seen.has(a))seen.add(b)
  if(seen.has(b))seen.add(a)
 }
 return seen.size
}
for(const removed of roads) assert.equal(visit(roads.filter(r=>r!==removed)),6)
assert.equal(visit(roads.filter(r=>r.cart)),6)
assert.equal(weapons.length,16)
assert.equal(new Set(weapons.map(w=>w.id)).size,16)
assert.equal(weapons.filter(w=>w.kind==='melee').length,11)
assert.equal(weapons.filter(w=>w.kind==='ranged').length,5)
for(const w of weapons){
 assert.ok(byId.has(w.source[0]))
 assert.ok([w.damage,w.stamina,w.massG,w.durability,w.rangeM].every(v=>Number.isFinite(v)&&v>0))
 if(w.kind==='melee')assert.equal(w.phasesS?.length,3)
 else {assert.equal(w.noiseM?.length,2);assert.ok(w.ammo)}
}
console.log('OK: 6 regions, 144 buildings, 6 underground locations, 296 human undead, 12 monster types / 16 individuals, 16 weapons. All 7 single-road removals retain foot connectivity. Cart network connected after repairs.')
