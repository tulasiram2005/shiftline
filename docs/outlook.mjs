import {intervalPlot} from './plots.mjs'
import {best,sums} from './model.mjs'
import {stats,validate} from './metrics.mjs'
const $=id=>document.getElementById(id)
const set=(id,value)=>$(id).textContent=value
const fmt=v=>v.toLocaleString('en-US',{maximumFractionDigits:1})
const hour=i=>String(6+i).padStart(2,'0')+':00'
const shift=i=>hour(i)+'–'+hour(i+3)
const tz='America/New_York'
const today=new Date().toLocaleDateString('sv-SE',{timeZone:tz})
const label=day=>new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:tz,month:'short',day:'numeric',year:'numeric'})
let data
function rows(id,list){
  $(id).replaceChildren()
  for(const values of list){
    const tr=$(id).insertRow()
    for(const value of values) tr.insertCell().textContent=value
  }
}
function chart(d,peak,other){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('aria-hidden','true')
  $('chart').replaceChildren(svg)
  const width=svg.clientWidth,height=svg.clientHeight
  const step=(width-46)/16,x=i=>42+(i+.5)*step
  const high=d.p.map((v,i)=>v+data.radius[i]),low=d.p.map((v,i)=>Math.max(0,v-data.radius[i]))
  const top=Math.ceil(Math.max(...high,...d.base)/400)*400
  const y=v=>height-48-(height-76)*v/top
  function add(tag,attrs,txt=''){
    const el=document.createElementNS(svg.namespaceURI,tag)
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v)
    el.textContent=txt
    svg.append(el)
  }
  const text=(x,y,s,anchor='middle')=>add('text',{x,y,'text-anchor':anchor,fill:'#395859','font-size':12},s)
  add('rect',{x:x(peak-.5),y:22,width:3*step,height:y(0)-22,fill:'#d9efe7'})
  for(let i=0;i<=4;i++){
    const v=top*i/4
    add('line',{x1:42,x2:width,y1:y(v),y2:y(v),stroke:'#dee7e4'})
    text(36,y(v)+4,fmt(v),'end')
  }
  text(x(peak+1),11,'Peak')
  add('path',{d:`M${x(peak-.4)} 20v-4h${step*2.8}v4`,stroke:'#00564a',fill:'none'})
  const points=a=>a.map((v,i)=>[x(i),y(v)])
  add('polygon',{points:points(high).concat(points(low).reverse()).join(' '),fill:'#8ac8b6','fill-opacity':.32})
  d.p.forEach((v,i)=>{
    const active=i>=peak&&i<peak+3
    add('rect',{x:x(i)-step*.32,y:y(v),width:step*.64,height:y(0)-y(v),rx:3,fill:active?'#00564a':'#4f9485'})
    if(i%(width<500?4:2)===0) text(x(i),height-8,hour(i))
  })
  add('polyline',{points:points(d.base).join(' '),fill:'none',stroke:'#223938','stroke-width':2,'stroke-dasharray':'5 4'})
  add('path',{d:`M${x(other-.45)} ${y(0)+5}v7h${step*2.9}v-7`,stroke:'#132e30','stroke-width':2,fill:'none'})
}
function render(reset=false){
  const day=$('day').value,d=data.ledger[day],a=sums(d.p),i=best(a)
  if(reset) $('alternative').selectedIndex=i===10?1:10
  const j=$('alternative').selectedIndex
  $('back').disabled=$('day').selectedIndex===0
  $('forward').disabled=$('day').selectedIndex===$('day').length-1
  set('pick',shift(i))
  set('count',fmt(a[i]))
  set('daytype',new Date(day+'T12:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:tz}))
  set('baseline','Last 8 '+$('daytype').textContent+'s')
  const matching=Object.entries(data.replay).filter(([key])=>
    key<=d.through&&new Date(key).getUTCDay()===new Date(day).getUTCDay()).slice(-8)
  const average=key=>matching.reduce((total,[,row])=>total+sums(row[key])[i],0)/matching.length
  $('bias').hidden=matching.length!==8
  if(matching.length===8){
    const error=Math.round(average('p')-average('actual'))
    const tag=document.createElement('b')
    tag.textContent='Recent forecast check'
    const history=document.createElement('span')
    history.textContent='For '+shift(i)+' on the last 8 '+$('daytype').textContent+'s through '+label(matching.at(-1)[0])+
      ', the model averaged '+fmt(Math.round(average('p')))+' starts against '+fmt(Math.round(average('actual')))+
      ' observed. '+(error?'It ran '+fmt(Math.abs(error))+(error<0?' low':' high')+' on average.':'The averages matched after rounding.')
    $('bias').replaceChildren(tag,history)
  }
  set('altTotal',fmt(a[j]))
  set('delta',a[j]===a[i]?'Matches the peak':fmt(a[i]-a[j])+' fewer starts')
  set('issued','Issued '+label(d.issued)+' using trips through '+label(d.through))
  chart(d,i,j)
  rows('numbers',d.p.map((v,k)=>[hour(k),fmt(v),fmt(Math.max(0,v-data.radius[k]))+'–'+fmt(v+data.radius[k]),fmt(d.base[k])]))
}
function evidence(){
  const records=Object.fromEntries(Object.entries(data.replay).filter(([day])=>day.startsWith($('slice').value)))
  const s=stats(records,data.radius),[lo,hi]=s.interval
  set('details',s.days+' days · '+label(Object.keys(records)[0])+' to '+label(Object.keys(records).at(-1)))
  rows('results',[['Forecast peak',fmt(s.peak)],['Matching days',fmt(s.weekday)]])
  const delta=s.weekday-s.peak
  set('verdict',s.days<28?'Short sample':lo<=0&&hi>=0?'No clear winner':delta>0?'Forecast led in this sample':'Matching days led in this sample')
  $('intervalPlot').hidden=s.days<28
  intervalPlot(lo,hi,delta)
  set('interval',s.days<28?'Short sample. Interpret as descriptive only.':
    `Matching-day gap minus forecast gap: ${fmt(s.weekday-s.peak)} starts. The approximate 95% block bootstrap interval runs from ${fmt(lo)} to ${fmt(hi)}.`+
    (lo<=0&&hi>=0?' It includes zero, so the comparison is inconclusive.':' This exploratory comparison may change in another period.'))
  const group=weekend=>stats(Object.fromEntries(Object.entries(records).filter(([day])=>
    [0,6].includes(new Date(day).getUTCDay())===weekend)),data.radius)
  const weekdays=group(false),weekends=group(true)
  set('groups',weekdays&&weekends?`Weekday coverage: ${fmt(weekdays.coverage)}% across ${weekdays.days} days. Weekend coverage: ${fmt(weekends.coverage)}% across ${weekends.days} days.`:'')
  set('accuracy',`Average absolute error: ${fmt(s.mae)} starts per hour. The 90% target range covered ${fmt(s.coverage)}% of observed hours.`)
}
async function live(){
  $('refresh').disabled=true
  try{
    const response=await fetch('https://gbfs.lyft.com/gbfs/1.1/dca-cabi/en/station_status.json',
      {credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(7500)})
    if(!response.ok) throw Error()
    const feed=await response.json(),now=Date.now()/1000
    const recent=t=>Number.isFinite(t)&&now-t>=-90&&now-t<900
    const open=feed.data.stations.filter(s=>s.is_installed&&s.is_renting&&s.is_returning&&recent(s.last_reported))
    if(!recent(feed.last_updated)||!open.length) throw Error()
    const timestamp=new Date(feed.last_updated*1000).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',timeZone:tz})
    set('feed',`${fmt(open.length)} reporting · ${open.filter(s=>s.num_bikes_available===0).length} empty · ${open.filter(s=>s.num_docks_available===0).length} full · ${timestamp} ET`)
  }catch{
    set('feed','Recent station reports unavailable. The trip forecast still works.')
  }finally{$('refresh').disabled=false}
}
async function start(){
  const response=await fetch('outlook.json',{cache:'no-cache'})
  if(!response.ok) throw Error()
  data=validate(await response.json())
  const entries=Object.entries(data.ledger),future=entries.filter(([date])=>date>today)
  const expired=!future.length
  if(expired||Date.parse(today)-Date.parse(data.updated)>35*86400000){
    $('stale').hidden=false
    set('stale',expired?'Forecast window expired. Showing archived estimates only.':'Release overdue. Check the issue date before using these estimates.')
  }
  for(const [date] of expired?entries:future) $('day').add(new Option(label(date),date))
  for(let i=0;i<14;i++) $('alternative').add(new Option(shift(i),i))
  set('vintage','Washington, DC · Eastern time · Updated '+label(data.updated))
  for(const value of ['',...new Set(Object.keys(data.replay).map(d=>d.slice(0,7)))])
    $('slice').add(new Option(value||'All months',value))
  $('slice').onchange=evidence
  $('day').onchange=()=>render(true)
  $('alternative').onchange=()=>render()
  for(const [id,delta] of [['back',-1],['forward',1]]) $(id).onclick=()=>{
    $('day').selectedIndex+=delta
    render(true)
  }
  const scored=stats(data.ledger,data.radius)
  set('prospective',entries.length+' first-issued forecasts. '+(scored?
    `${scored.days} scored days. Mean gap ${fmt(scored.peak)} vs ${fmt(scored.weekday)} for the matching-day strategy.`:
    'No results yet. We score these separately when the operator publishes the monthly trips.'))
  rows('ledger',entries.map(([day,d])=>{
    const peak=best(sums(d.p))
    return [day,d.issued,shift(peak),d.actual?fmt(Math.max(...sums(d.actual))-sums(d.actual)[peak]):'Pending']
  }))
  const sources=Object.values(data.sources)
  set('source',`${fmt(sources.reduce((s,x)=>s+x.rides,0))} trip records across ${sources.length} monthly files through ${label(data.through)}. Excluded ${fmt(sources.reduce((s,x)=>s+x.excluded,0))} starts outside their file month. Historical models use only files published before each monthly cutoff.`)
  $('loading').hidden=true
  $('outlook').hidden=false
  render(true)
  evidence()
  new ResizeObserver(()=>{render();evidence()}).observe($('chart'))
  $('refresh').onclick=live
  live()
  setInterval(()=>{if(!document.hidden)live()},300000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) live()})
}
start().catch(()=>{
  $('outlook').hidden=true
  $('loading').hidden=false
  set('loading','Forecast unavailable. Reload to retry or open the 2012 lab.')
})
