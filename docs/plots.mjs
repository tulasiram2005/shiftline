export function plot(id,height=128){
  const host=document.getElementById(id)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  host.replaceChildren(svg)
  const width=Math.max(host.clientWidth,200)
  svg.setAttribute('width','100%')
  svg.setAttribute('height',height)
  svg.setAttribute('aria-hidden','true')
  function add(tag,attrs,txt=''){
    const el=document.createElementNS(svg.namespaceURI,tag)
    for(const [key,val] of Object.entries(attrs))el.setAttribute(key,val)
    el.textContent=txt
    svg.append(el)
  }
  const line=(x1,y1,x2,y2,stroke='#87a89d',weight=1)=>add('line',{x1,y1,x2,y2,stroke,'stroke-width':weight})
  const label=(x,y,txt,anchor='middle')=>add('text',{x,y,'text-anchor':anchor,fill:'#254a43','font-size':13},txt)
  return {width,line,label,add}
}

export function intervalPlot(lo,hi,estimate){
  const {width,line,label,add}=plot('intervalPlot',112)
  const max=Math.max(1,Math.abs(lo),Math.abs(hi),Math.abs(estimate))
  const x=v=>width/2+v/max*(width/2-30)
  line(8,54,width-8,54)
  line(x(0),26,x(0),78,'#29463f',1.5)
  label(x(0),37,'0')
  label(x(estimate),15,estimate.toFixed(1))
  line(x(lo),54,x(hi),54,'#00705d',5)
  for(const v of [lo,hi]){
    line(x(v),44,x(v),64,'#00705d',2)
    label(x(v),82,v.toFixed(1))
  }
  add('circle',{cx:x(estimate),cy:54,r:7,fill:'#133d34',stroke:'white','stroke-width':2})
  label(0,107,width<330?'← Matching days':'← Favors matching days','start')
  label(width,107,width<330?'Forecast →':'Favors forecast →','end')
}
