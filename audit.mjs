import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {choose,compare,mean,best,sums} from './docs/model.mjs'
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
