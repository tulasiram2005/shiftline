import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {validate,stats} from './docs/metrics.mjs'
const data=validate(JSON.parse(readFileSync('docs/outlook.json')))
const {ledger,replay,radius,sources}=data
assert.equal(Object.keys(replay).length, (Date.parse(data.through)-Date.parse('2026-05-10'))/86400000+1)
assert(Object.keys(ledger).length>=45)
const key=Object.keys(ledger)[0]
assert.throws(()=>validate({...data,ledger:{[key]:{...ledger[key],issued:key}}}))
assert.throws(()=>validate({...data,radius:[1]}))
assert.equal(stats({},radius),null)
const sample={p:[10,10,10,...Array(13).fill(0)],base:[...Array(13).fill(0),10,10,10]}
assert.equal(stats({a:{...sample,actual:sample.p}},radius).weekday,30)
console.log('Included rides', Object.values(sources).reduce((n,x)=>n+x.rides,0),
  'excluded', Object.values(sources).reduce((n,x)=>n+x.excluded,0))
console.log(stats(replay,radius),stats(ledger,radius))
