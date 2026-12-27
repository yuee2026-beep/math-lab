const green='#216451', orange='#ce5623'
const samples=(n,f)=>Array.from({length:n},(_,k)=>f(k))
const dot=(x,y,c=orange,r=6)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="2"/>`
const text=(x,y,t,c=green)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="15" stroke="#f7faef" stroke-width="4" paint-order="stroke">${t}</text>`
const line=(points,c=green,w=3)=>`<polyline fill="none" stroke="${c}" stroke-width="${w}" points="${points.join(' ')}" stroke-linejoin="round"/>`
const trail=pts=>line(pts,orange)+pts.map(([x,y])=>dot(x,y,orange,4)).join('')+dot(...pts.at(-1),orange,8)
function rings(x,y,s,a){
 return samples(18,j=>{
  const r=Math.sqrt((18-j)*2)*s
  return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r/Math.sqrt(a)}" fill="hsl(${66+j*4} 37% ${97-j*1.65}%)" stroke="#56856a" stroke-opacity=".4"/>`
 }).join('')
}
export function plot(i,p,rows,title){
 let g=''
 if(!i){
  const x=326,y=113,r=p.angle*Math.PI/180
  g=rings(230,209,48,1)+dot(230,209,green)+text(230,237,'谷底')+
    text(82,65,'高处')+text(548,32,'北 ↑')+
    `<g transform="translate(${x} ${y}) rotate(${-p.angle})"><path d="M0 0H48" stroke="white" stroke-width="9"/><path d="M0 0H43" stroke="${orange}" stroke-width="5"/><path d="M48 0L33 -9V9Z" fill="${orange}"/></g>`+
    dot(x,y,green,8)+text(x+60,y+26,'起点')
 }else if(i===2||i===3){
  const pt=(x,y)=>[300+x*61,160-y*61]
  g=rings(300,160,61,p.a)+line([[18,160],[578,160]],'#80a18a',1)+line([[300,10],[300,310]],'#80a18a',1)+text(580,150,'x')+text(282,24,'y')+text(270,186,'谷底')+text(476,45,'起点')+trail(rows.map(([,x,y])=>pt(x,y)))
 }else if(i===1){
  const pt=x=>[300+x*80,270-24*x*x]
  g=line(samples(129,k=>pt(k/20-3.2)))+text(300,302,'谷底  0')+text(541,37,'起点  3')+trail(rows.map(([,x])=>pt(x)))
 }else if(i===6){
  const pt=(x,y)=>[300+x*106,180-y*23]
  g=line([[42,180],[558,180]],'#bfcebf',1)+line([[300,22],[300,284]],'#bfcebf',1)+text(568,199,'x')+text(280,25,'y')
  const [,w,b]=rows.at(-1)
  g+=line([-2.2,2.2].map(x=>pt(x,w*x+b)),orange)+[-3,-1,1,2,6].map((y,j)=>dot(...pt(j-2,y),green,8)).join('')+text(300,307,'绿色点为观测值，橙线为当前预测')
 }else if(i===5&&p.mode>=3){
  const pt=x=>[300+x*165,244-128*((x*x-1)**2+p.tilt*x)]
  g=line(samples(301,k=>pt(k/100-1.5)))+trail(rows.map(([,x])=>pt(x)))+text(300,309,'谷底剖面 · 橙点表示当前位置的水平投影')
 }else{
  const series=i===4?[rows.map(r=>r[p.height?2:1])]:[1,2,...(p.mode===1?[3]:[])].map(j=>rows.map(r=>r[j]))
  const max=Math.max(1,...series.flat().map(Math.abs)), min=series.flat().some(v=>v<0)?-max:0
  const X=k=>70+490*k/Math.max(1,rows.length-1),Y=v=>270-225*(v-min)/(max-min)
  g=line([[70,45],[70,270]],'#bdcdbc',1)+line([[70,Y(0)],[560,Y(0)]],'#99b59c',1)+text(38,50,+max.toPrecision(3))+text(38,Y(0)+4,0)+text(70,298,0)+text(533,298,'第 '+(rows.length-1)+' 步')
  series.forEach((s,j)=>{
   const c=[green,orange,'#6066a3'][j]
   g+=text(200+100*j,25,i===4?(p.height?'高度':'位置'):['x','y','z'][j],c)+line(s.map((v,k)=>[X(k),Y(v)]),c)+s.map((v,k)=>dot(X(k),Y(v),c,s.length>20?0:5)).join('')
  })
 }
 return `<svg class="hill" viewBox="0 0 600 320" role="img" aria-label="${title}" style="background:#f6f9ef">${g}</svg>`
}
