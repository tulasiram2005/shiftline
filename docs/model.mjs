export const sums = a => a.slice(2).map((n,i)=>a[i]+a[i+1]+n)
export const best = a => a.indexOf(Math.max(...a))
export const mean = a => a.reduce((s,v)=>s+v,0)/a.length
export function choose({p,tail},risk){
  const volume=sums(p)
  return best(volume.map((v,i)=>(100-risk)*v-risk*tail[i]))
}
export function compare(days,risk){
  return Object.entries({
    'Selected policy':d=>choose(d,risk),
    'Forecast peak':d=>choose(d,0),
    'Same day last week':d=>d.weekly,
    'Fixed shift':d=>d.fixed
  }).map(([name,policy])=>{
    const gaps=days.map(d=>{
      const a=sums(d.actual)
      return Math.max(...a)-a[policy(d)]
    }).sort((a,b)=>b-a)
    return {name,avg:mean(gaps),worst:mean(gaps.slice(0,Math.ceil(days.length/5))),hits:gaps.filter(n=>!n).length}
  })
}

// Earliest whole percentage where the forecast peak loses to another window.
export function breakpoint(d){
  const start=choose(d,0)
  if(choose(d,100)===start) return null
  let lo=0,hi=100
  while(hi-lo>1){
    const mid=Math.floor((lo+hi)/2)
    if(choose(d,mid)===start) lo=mid
    else hi=mid
  }
  return hi
}
