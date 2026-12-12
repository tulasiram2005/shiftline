import {plot} from './plots.mjs'
const curveCache=new Map()
import {sums,best,choose,breakpoint,compare,mean} from './model.mjs'
const $=id=>document.getElementById(id)
const time=i=>String(i+6).padStart(2,'0')+':00'
const shift=i=>time(i)+'–'+time(i+3)
const fmt=n=>n.toLocaleString('en-US')
let days, revealed=false
const svgNS='http://www.w3.org/2000/svg'
function draw(d,i){
  const svg=document.createElementNS(svgNS,'svg')
  $('chart').replaceChildren(svg)
  svg.setAttribute('aria-hidden','true')
  const width=svg.clientWidth, height=svg.clientHeight
  const step=(width-40)/16, x=j=>36+(j+.5)*step
  const high=d.p.map((v,j)=>v+d.radius[j])
  const low=d.p.map((v,j)=>Math.max(0,v-d.radius[j]))
  const top=Math.ceil(Math.max(...high,...(revealed?d.actual:[]))/400)*400
  const y=v=>height-48-(height-80)*v/top
  function add(tag,attrs,txt=''){
    const el=document.createElementNS(svgNS,tag)
    for(const [key,val] of Object.entries(attrs)) el.setAttribute(key,val)
    el.textContent=txt
    svg.append(el)
  }
  function text(x,y,s,anchor='middle'){
    add('text',{x,y,fill:'#395859','text-anchor':anchor,'font-size':12},s)
  }
  for(let v=0;v<=top;v+=top/4){
    add('line',{x1:36,x2:width,y1:y(v),y2:y(v),stroke:'#dce7e4'})
    text(30,y(v)+4,v,'end')
  }
  const points=a=>a.map((v,j)=>[x(j),y(v)])
  add('polygon',{points:points(high).concat(points(low).reverse()).join(' '),fill:'#cbe7de'})
  add('rect',{x:x(i-.5),y:24,width:3*step,height:height-72,fill:'#00775b','fill-opacity':.15,stroke:'#00775b'})
  text(x(i+1),16,'Shift')
  add('polyline',{points:points(d.p).join(' '),stroke:'#00695c','stroke-width':3,fill:'none'})
  d.p.forEach((v,j)=>{
    if(j%(width<480?4:2)===0) text(x(j),height-8,time(j))
    add('circle',{cx:x(j),cy:y(v),r:3,fill:'#00695c'})
  })
  if(revealed){
    const oracle=best(sums(d.actual))
    add('polyline',{points:points(d.actual).join(' '),stroke:'#243739','stroke-width':2,'stroke-dasharray':'5 4',fill:'none'})
    add('line',{x1:x(oracle-.5),x2:x(oracle+2.5),y1:y(0)+12,y2:y(0)+12,stroke:'#243739','stroke-width':5})
  }
}
function rows(id,values){
  $(id).replaceChildren()
  for(const row of values){
    const tr=$(id).insertRow()
    for(const v of row) tr.insertCell().textContent=v
  }
}
function render(){
  const n=$('date').selectedIndex,d=days[n],r=Number($('risk').value),i=choose(d,r)
  $('prev').disabled=n===0
  $('next').disabled=n===days.length-1
  $('shift').textContent=shift(i)
  $('type').textContent=d.work?'Workday':'Day off'
  $('volume').textContent=fmt(sums(d.p)[i])
  const threshold=breakpoint(d)
  const jump=$('switch')
  jump.disabled=threshold===null
  jump.textContent=threshold===null?'Same shift at every weight':
    r>=threshold?'Return to forecast peak':'First change at '+threshold+'% →'
  jump.onclick=()=>{
    $('risk').value=r>=threshold?0:threshold
    render()
  }
  $('weight').textContent=r+'%'
  $('actual').hidden=!revealed
  $('reveal').textContent=revealed?'Hide actuals':'Reveal actuals'
  $('reveal').setAttribute('aria-pressed',String(revealed))
  const a=sums(d.actual),j=best(a)
  $('result').textContent=revealed?
    `Observed ${fmt(a[i])} · Best ${shift(j)} · Gap ${fmt(a[j]-a[i])} rentals`:
    `Forecast peak ${shift(choose(d,0))} · 14 possible three-hour shifts`
  $('capture').hidden=!revealed
  $('share').textContent=revealed?(100*a[i]/a[j]).toFixed(1)+'% of the busiest shift’s rentals':''
  $('capture').max=a[j]
  $('capture').value=a[i]
  draw(d,i)
  rows('hours',d.p.map((v,k)=>[time(k),v,Math.max(0,v-d.radius[k])+'–'+(v+d.radius[k]),revealed?d.actual[k]:'—']))
  const f=$('filter').value,group=days.filter(day=>f==='all'||String(day.work)===f)
  const changed=days.filter(day=>choose(day,r)!==choose(day,0)).length
  $('changed').textContent=`${changed} of ${days.length} days differ from the forecast peak`
  $('summary').textContent=`${group.length} days · Gap to the busiest observed shift, in rentals. Smaller gaps are better.`
  rows('scores',compare(group,r).map(s=>[s.name,s.avg.toFixed(1),s.worst.toFixed(1),s.hits]))
  riskCurve(group,r)
  const errs=group.flatMap(day=>day.p.map((v,k)=>Math.abs(v-day.actual[k])))
  const hits=group.flatMap(day=>day.p.map((v,k)=>Number(Math.abs(v-day.actual[k])<=day.radius[k])))
  $('coverage').textContent=`Mean absolute error was ${mean(errs).toFixed(1)} rentals per hour. The prediction range contained ${(100*mean(hits)).toFixed(1)}% of observed hourly counts.`
}
function changeDay(delta){
  $('date').selectedIndex+=delta
  revealed=false
  render()
}
async function start(){
  const response=await fetch('data.json')
  if(!response.ok) throw Error('Archive unavailable')
  days=(await response.json()).days
  for(const d of days){
    const title=new Date(d.date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'})
    $('date').add(new Option(title,d.date))
  }
  $('date').value='2012-11-02'
  $('prev').onclick=()=>changeDay(-1)
  $('next').onclick=()=>changeDay(1)
  $('date').onchange=()=>changeDay(0)
  $('risk').oninput=$('filter').onchange=render
  $('reveal').onclick=()=>{revealed=!revealed;render()}
  $('status').hidden=true
  $('content').hidden=false
  render()
  new ResizeObserver(render).observe($('chart'))
}
start().catch(()=>{
  $('status').hidden=false
  $('content').hidden=true
  $('status').textContent='Could not load the replay. Check your connection and reload.'
})

function riskCurve(group,r){
  const key=$('filter').value
  if(!curveCache.has(key)){
    const values=Array.from({length:101},(_,weight)=>mean(group.map(d=>{
      const a=sums(d.actual)
      return Math.max(...a)-a[choose(d,weight)]
    })))
    curveCache.set(key,values)
  }
  const values=curveCache.get(key)
  const {width,line,label,add}=plot('curve',152)
  const lo=Math.floor(Math.min(...values)),hi=Math.ceil(Math.max(...values))+1
  const x=i=>44+i*(width-68)/100,y=v=>116-(v-lo)*96/(hi-lo)
  for(const n of [lo,hi]){
    label(36,y(n)+4,n,'end')
    line(44,y(n),width-20,y(n))
  }
  for(const n of [0,50,100]) label(x(n),142,n+'%')
  add('polyline',{points:values.map((v,i)=>[x(i),y(v)]).join(' '),stroke:'#00695c','stroke-width':2.5,fill:'none'})
  line(x(r),12,x(r),120,'#132e30')
  add('circle',{cx:x(r),cy:y(values[r]),r:6,fill:'#00695c',stroke:'white','stroke-width':2})
  $('sensitivity').textContent='At '+r+'% the gap averages '+values[r].toFixed(1)+' rentals. Across all weights it ranges from '+Math.min(...values).toFixed(1)+' to '+Math.max(...values).toFixed(1)+'.'
}
