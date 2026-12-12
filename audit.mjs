import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {choose,compare,mean,breakpoint,best,sums} from './docs/model.mjs'
const {days}=JSON.parse(readFileSync('docs/data.json'))
for(const d of days){
  assert.equal(choose(d,0),best(sums(d.p)))
  assert.equal(choose(d,100),best(d.tail.map(x=>-x)))
  for(let r=0;r<=100;r++){
    const i=choose(d,r)
    assert(i>=0 && i<14)
    assert.equal(i,choose({...d,actual:[]},r))
  }
}
for(const group of [days,days.filter(d=>d.work),days.filter(d=>!d.work)]){
  const errors=group.flatMap(d=>d.p.map((v,i)=>Math.abs(v-d.actual[i])))
  const coverage=group.flatMap(d=>d.p.map((v,i)=>Number(Math.abs(v-d.actual[i])<=d.radius[i])))
  console.log(group.length,mean(errors),mean(coverage))
  console.table(compare(group,50))
}
console.log('Changed at 50%',days.filter(d=>choose(d,50)!==choose(d,0)).map(d=>d.date))
const metrics=compare(days,50)
assert.deepEqual(metrics.map(s=>[s.avg.toFixed(2),s.worst.toFixed(1),s.hits]),[
  ['55.76','237.0',49],['52.97','225.5',49],['87.61','342.2',40],['210.80','693.1',33]
])
assert.equal(days.filter(d=>choose(d,50)!==choose(d,0)).length,19)
for(const d of days){
  const first=Array.from({length:101},(_,r)=>r).find(r=>choose(d,r)!==choose(d,0))
  assert.equal(breakpoint(d),first??null)
}
