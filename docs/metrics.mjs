import {best,sums,mean} from './model.mjs'

export function validate(data){
  if(data.version!==2 || !Object.keys(data.ledger).length || !Object.keys(data.replay).length)
    throw Error('Invalid release')
  function check(a){
    if(!Array.isArray(a)||a.length!==16||!a.every(v=>Number.isSafeInteger(v)&&v>=0&&v<100000))
      throw Error('Invalid hour')
  }
  check(data.radius)
  for(const records of [data.ledger,data.replay]){
    for(const [date,d] of Object.entries(records)){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Invalid date')
      if(records===data.ledger && !(d.through<d.issued && d.issued<date)) throw Error('Late issue')
      check(d.p)
      check(d.base)
      if(records===data.replay||date<=data.through||d.actual) check(d.actual)
    }
  }
  return data
}

export function stats(records,radius){
  const rows=Object.values(records).filter(d=>d.actual)
  if(!rows.length) return null
  const errors=rows.flatMap(d=>d.p.map((v,i)=>Math.abs(v-d.actual[i])))
  const gaps=rows.map(d=>{
    const a=sums(d.actual)
    return ['p','base'].map(k=>Math.max(...a)-a[best(sums(d[k]))])
  })
  const diff=gaps.map(([a,b])=>b-a)
  let seed=17
  const draws=Array.from({length:3000},()=>{
    let total=0
    for(let i=0;i<rows.length;i+=7){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const start=Math.floor(seed*rows.length/4294967296)
      for(let j=0;j<7&&i+j<rows.length;j++) total+=diff[(start+j)%rows.length]
    }
    return total/rows.length
  }).sort((a,b)=>a-b)
  return {days:rows.length,peak:mean(gaps.map(r=>r[0])),weekday:mean(gaps.map(r=>r[1])),
    interval:[draws[75],draws[2924]],mae:mean(errors),
    coverage:mean(errors.map((e,i)=>Number(e<=radius[i%16])))*100}
}
