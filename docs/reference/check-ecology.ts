import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {choose, schedule, condition, wisp, gaze} from './ecology.ts'
const read=(name:string)=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const e=read('ecology.json'), d=read('design.json')
assert.equal(d.version,e.version)
assert.equal(e.species.length,12)
assert.equal(e.actors.length,16)
assert.equal(new Set(e.actors.map((a:{id:number})=>a.id)).size,16)
const names=new Set<string>()
for(const m of e.species) {
 assert.ok(!names.has(m.id));names.add(m.id)
 assert.equal(e.actors.filter((a:{type:string})=>a.type===m.id).length,m.count)
 const home=d.regions.find((area:{id:string})=>area.id===m.homeArea)
 assert.equal(home.monsters[m.name],m.count)
}
const positive={distance:5,night:true,visible:true,heard:true,grounded:true,gate:true,warning:true,hit:true,atBank:true,surface:true,feed:true}
for(const [from,to,key,response] of e.rules) {
 assert.ok(names.has(from) && (names.has(to) || to==='undead') && response)
 assert.ok(condition(key,positive))
 assert.ok(!condition(key,{distance:35}))
}
assert.equal(e.rules.length,12)
assert.equal(e.ambient[0].points,3)
assert.ok(!condition('landedInsideGate',{...positive,grounded:false}))
assert.ok(!condition('insideGate',{...positive,gate:false}))
assert.ok(condition('splashWithin8m',{distance:8,heard:true}))
assert.ok(!condition('splashWithin8m',{distance:8.01,heard:true}))
const same=[8,4,5].map(id=>({id,distance2:9,eligible:true,priority:2}))
assert.equal(choose(same),4);assert.equal(choose(same.reverse()),4);assert.equal(choose(same,8),8)
assert.equal(choose([...same,{id:10,distance2:16,eligible:true,priority:1}],8),10)
assert.equal(choose([{...same[0],eligible:false}]),undefined)
const a={id:1,distance:24,asleep:false,outsideTicks:0,committed:false,fighting:false,heard:false}
const t=e.timing
function calls(distance:number) {
 return Array.from({length:30},(_,i)=>schedule(t,{...a,distance},i)).filter(s=>s.think).length
}
assert.equal(calls(24),10);assert.equal(calls(24.01),2);assert.equal(calls(64),2)
const far={...a,distance:73,outsideTicks:90}
assert.equal(schedule(t,far,0).asleep,true)
assert.equal(schedule(t,{...far,distance:72},0).asleep,false)
assert.equal(schedule(t,{...far,outsideTicks:89},0).asleep,false)
assert.equal(schedule(t,{...far,heard:true},0).think,true)
assert.equal(schedule(t,{...far,committed:true},0).resolve,true)
assert.equal(schedule(t,{...far,committed:true},0).asleep,false)
assert.equal(schedule(t,{...far,distance:64.01},0).newEncounter,false)
assert.equal(schedule(t,{...far,distance:64,asleep:true},0).newEncounter,true)
assert.ok(!gaze(17,0,false,true) && gaze(18,0,false,true) && !gaze(18,0,false,false))
assert.ok(gaze(0,29,true,true) && !gaze(0,30,true,true))
assert.ok(wisp(true,true,2) && !wisp(true,true,3) && !wisp(false,true,0))
console.log('OK: 12 species / 16 individuals, 12 directional rule examples, target selection, 30-tick scheduling and sleep thresholds, gaze and wisp conditions.')
