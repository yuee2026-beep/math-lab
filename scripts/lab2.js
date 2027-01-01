const bridge=globalThis.courseAPI;
const localStorage=bridge.store;
import {icon} from './visuals.js';
import {escapeHTML as e,downloadFile as dl} from './utils.js';
import {starter,extraStarter} from './descent.js';
import {plot} from './descentPlot.js';
import {scripts} from './lab2Files.js';
const ids=['intro','data','a','b','c','d','extension','summary']
const titles=['下降方向','迭代计算','下降轨迹','停止准则','步长分析','初值敏感性','拓展 · AI 训练','实验报告']
const lessons=[
 ['动手试一试','从起点 P 出发，沿不同方向各走 <strong>1 个单位</strong>（水平距离），观察高度的变化。','从 P 出发走同样远，朝哪个方向高度降得最多？','想一想，往哪个方向走，高度下降得最多？',[]],
 ['动手试一试','从 x₀ = 3 出发，取步长系数 h = 0.3。点击「走一步」，观察位置和高度怎样变化。','越靠近谷底，步子有什么变化？','留意橙点每次移动的距离。走完十步后，你能看出它和谷底还有多远吗？','',['scalar_check']],
 ['动手试一试','从 P = (2, 2) 出发，取 h = 0.3。分别点击「圆形谷」和「椭圆谷」，比较前两步，再点「走一步」观察后续轨迹。','在哪种地形里，橙点会越过横轴？','为什么一条路线是直线，另一条却在 x 轴两侧来回摆动？','',['paths']],
 ['什么时候可以停止下山？','上一环节，两条路线都在靠近谷底。计算机怎样判断已经足够接近了？试着比较每一步前后的高度，看它还在明显下降吗？','为什么记录的点比走过的步数多一个？','依次选择三种容差，比较橙点到达虚线下方的步数。为什么要求越严格，计算的步数就越多？','还可以看位置的变化量，判断这一步走了多远。也可以看梯度的长度，判断脚下的坡有多陡。步长很小时，即使坡很陡，一步也可能很短。实际计算中常结合几种条件判断。',['Gmethod','demo_gradient']],
 ['步子迈得越大，下山就越快吗？','前面用的步长系数是 0.3。把它调大，能更快到达谷底吗？回到第二环节的抛物线，只改变步长系数，观察十步内位置和高度怎样变化。','函数值保持不变是否足以判定收敛至极小值点？','先比较 h = 0.5 和 1，再试 0.1、0.8 和 1.2。橙点每次跳到下一步的位置。两条曲线共用步数轴，纵轴各自缩放。','对本例 f(x) = x²，每一步到谷底的距离都是上一步的 |1 − 2h| 倍。要使距离缩小，需满足 |1 − 2h| < 1，即 −1 < 1 − 2h < 1，解得 0 < h < 1。换一个函数，能收敛的步长范围也可能改变。',['compare_steps','stop_test']],
 ['动手试一试','先选非对称双谷，分别从左、右两侧出发。再换成对称双谷，重复实验。每次播放到结束或点「看终点」，表格会记录这次结果。','从双谷图中指定的左右两个起点出发，会到同一个谷底吗？','俯视图中，空心点表示起点，橙点表示当前位置。比较终点时，既要看坐标，也要看高度。','对 x 求偏导时，把 y 当作常数。先对外层平方求导，再乘以内层 x² − 1 的导数，得到 2(x² − 1) × 2x。加上 ax 的导数 a，就得到 4x(x² − 1) + a。对 y 求偏导时，只有 y² 会变化，所以结果是 2y。',['gradientND','verifyND','wells']],
 ['人工智能是怎样学习的？','','为什么训练很多次后，误差仍不为零？','','',['regression']]
]
const initial=j=>({...(j===6?{lr:.08,w0:0,b0:0}:{}),angle:180,h:.3,n:[1,0,2,1000,10,20,0][j],a:1,eps:1e-6,mode:j===5?3:0,tilt:.2,side:1,height:0})
const key='mojing.vector.matlab.v3',oldKey='mojing.vector.matlab.v2',url=j=>'#/experiment/2/'+ids[j]
const emptyLab2=()=>({params:lessons.map((_,j)=>initial(j)),notes:lessons.map(()=>''),code:starter,extra:extraStarter,ai:'',last:0,
 confirmed:lessons.map(()=>null),tasks:lessons.map(()=>({seen:{},pick:null,grade:null})),sign:'',firstX:''})
const maxSteps2=[1,10,7,1000,10,200,40]
const evidenceKeys2=[['angle'],[],['a'],['eps'],['h'],['tilt','side','mode'],[]]
function restoreSeen2(j,seen){
 const restored={}
 for(const [k,raw] of Object.entries(seen||{})){
  if(!/^[0-3]$/.test(k)||!Number.isInteger(raw?.n)||raw.n<0||raw.n>maxSteps2[j])continue
  const p=restoreParams2(j,raw)
  if(raw.n===p.n&&evidenceKeys2[j].every(name=>raw[name]===p[name]))restored[k]=p
 }
 return restored
}
let i=0,d=emptyLab2()
try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
  // A previous build may have fewer chapters. Restore independent fields so
  // a missing section does not make the entire experiment inaccessible.
  for(const k of ['code','extra','ai','sign','firstX'])if(typeof saved[k]==='string')d[k]=saved[k]
  if(Number.isInteger(saved.last)&&ids[saved.last])d.last=saved.last
  if(Number.isFinite(saved.saved))d.saved=saved.saved
  if(typeof saved.final?.body==='string'&&Number.isFinite(saved.final.time))d.final=saved.final
  if(Array.isArray(saved.legacy))d.legacy=saved.legacy
  for(let j=0;j<lessons.length;j++){
   if(typeof saved.notes?.[j]==='string')d.notes[j]=saved.notes[j]
   d.params[j]=restoreParams2(j,saved.params?.[j])
   const t=saved.tasks?.[j],c=saved.confirmed?.[j]
   if(t&&typeof t==='object')d.tasks[j]={...d.tasks[j],...t,seen:restoreSeen2(j,t.seen)}
   if(j===4&&typeof t?.tried!=='object')delete d.tasks[j].tried
   if(c?.checked&&c.seen&&Number.isFinite(c.time))d.confirmed[j]={...c,seen:restoreSeen2(j,c.seen)}
  }
 }
 else{
  const old=JSON.parse(localStorage.getItem(oldKey))
  if(old){
   for(const k of ['code','extra','ai'])if(typeof old[k]==='string')d[k]=old[k]
   if(typeof old.final?.body==='string'&&Number.isFinite(old.final.time))d.final=old.final
   if(Array.isArray(old.notes))d.legacy=old.notes
  }
 }
}catch{}
function restoreParams2(j,raw){
 const p=initial(j)
 if(!raw||typeof raw!=='object')return p
 const between=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
 if(j===0&&between(raw.angle,0,360))p.angle=raw.angle
 if(j===2&&[1,2].includes(raw.a))p.a=raw.a
 if(j===3&&[1e-3,1e-6,1e-9].includes(raw.eps))p.eps=raw.eps
 if(j===4&&between(raw.h,.1,1.2))p.h=raw.h
 if(j===5){
  if([0,1,2,3].includes(raw.mode))p.mode=raw.mode
  if([0,.2].includes(raw.tilt))p.tilt=raw.tilt
  if([-1,1].includes(raw.side))p.side=raw.side
 }
 if([1,2,5,6].includes(j)&&Number.isInteger(raw.n)&&between(raw.n,0,maxSteps2[j]))p.n=raw.n
 if(j===6){
  if(raw.lr==null&&p.n>0)p.lr=.2 // legacy training used 0.08 times the residual sum
  else if([.08,.2].includes(raw.lr))p.lr=raw.lr
  if(between(raw.w0,-.5,3.5))p.w0=raw.w0
  if(between(raw.b0,-1,3))p.b0=raw.b0
 }
 return p
}
if(d.params?.[6]?.n===0&&!d.confirmed[6]?.checked&&d.tasks[6]){
 d.tasks[6].seen={};d.tasks[6].grade=null
}
const firstOK=()=>d.sign==='minus' && /^0*1[.]20*$/.test(d.firstX.normalize('NFKC').trim())
const firstRecord=()=>firstOK()?'梯度下降首步　取负梯度方向，h = 0.2，位移 (−0.8, −0.8)，新位置 (1.2, 1.2)。':'梯度下降首步　待完成'
const done=j=>!!d.confirmed[j]?.checked && passed(j) && tasks[j].every((_,k)=>matches(j,k,d.confirmed[j].seen[k]))
const count=()=>ids.slice(0,6).filter((_,j)=>done(j)).length
const when=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
const current=()=>!!d.final && count()===6 && d.final.body===report()
const status=j=>done(j)?'已完成':passed(j)?'待确认':d.tasks[j].grade?'待改错':j===6?'选做':ready(j)?'待答题':'待操作'
const fmt=x=>Number(x.toPrecision(5)).toString()
const btn=(id,t,active=false)=>`<button type="button" class="btn btn-${active?'primary':'secondary'}" data-lab="${id}">${t}</button>`
export const backup2=()=>dl('实验二-草稿.json',JSON.stringify(d,null,2),'application/json')
export const record2=()=>d.saved?`<article class="panel gpanel"><div class="section-kicker">实验二 · 梯度下降法</div><p>已完成 ${count()} / 6 个环节${current()?" · 报告已保存到本机":""}</p><a class="btn btn-primary" href="${url(d.last)}">继续学习</a></article>`:''
export function calc(j,p,startX){
 const {angle,a,h,n,mode,tilt,side}=p,rows=[]
 let x=j===1||j===4?3:2,y=2,z=0
 if(j===5){[x,y]=mode===3?[startX??side*.35,1.3]:[+(mode===2),0]}
 if(j===6){x=p.w0??0;y=p.b0??0}
 for(let k=0;k<=n;k++){
  if(!j){
   const t=angle*Math.PI/180
   rows.push([k,x,y,x*x+y*y]);x+=Math.cos(t);y+=Math.sin(t)
  }else if(j===1||j===4){
   rows.push([k,x,x*x]);x-=2*h*x
  }else if(j===2||j===3){
   const f=x*x+a*y*y
   rows.push([k,x,y,f])
   if(k&&p.eps>0&&j===3&&Math.abs(rows[k-1][3]-f)<p.eps)break
   x-=2*h*x;y-=2*h*a*y
  }else if(j===5){
   const [f,u,v,w]=[
    [(x-1)**2+2*(y+1)**2,2*x-2,4*y+4,0],
    [(x-1)**2+2*(y+1)**2+3*(z-2)**2,2*x-2,4*y+4,6*z-12],
    [(x+y)**2+y*y,2*(x+y),2*x+4*y,0],
    [(x*x-1)**2+y*y+tilt*x,4*x*(x*x-1)+tilt,2*y,0]][mode]
   rows.push([k,x,y,...(mode===1?[z]:[]),f])
   if(Math.hypot(u,v,w)<=1e-8)break
   x-=.1*u;y-=.1*v;z-=.1*w
  }else{
   const r=fitTargets.map((b,t)=>x*(t-2)+y-b)
   rows.push([k,x,y,r.reduce((s,b)=>s+b*b,0)/5])
   // Existing saved runs used 0.08 times the unnormalised residual sum.
   const rate=p.lr == null ? .08 : p.lr*2/r.length
   x-=rate*r.reduce((s,b,t)=>s+b*(t-2),0);y-=rate*r.reduce((s,b)=>s+b,0)
  }
 }
 return rows
}
// The frame index is only for playback. Never replace the recorded iteration limit.
const limits2=[[.001,'宽松','10⁻³'],[1e-6,'标准','10⁻⁶'],[1e-9,'严格','10⁻⁹']]
const tint2=['#99631c','#176550','#655593']
const outcome2=h=>h===.5?'一步到达谷底':h===1?'在两侧等幅振荡':h>1?'越走越远，发生发散':h>.5?'在两侧交替靠近，振荡收敛':h===.1?'从同一侧缓慢收敛':'从同一侧靠近谷底'
function stopChart(rows,k){
 const X=n=>48+26*n,Y=v=>46-20*Math.log10(v)
 const delta=n=>Math.abs(rows[n][3]-rows[n-1][3])
 const pts=rows.slice(1,k+1).map(([n])=>[X(n),Y(delta(n))])
 const threshold=limits2.findIndex(([v])=>v===d.params[3].eps)
 return `<svg viewBox="0 0 510 305" style="width:100%;display:block" role="img" aria-label="相邻两步的高度变化与三种容差的比较，纵轴为对数刻度">
 <rect width="510" height="305" rx="14" fill="#f4f8f5"/>
 <g font-size="15" fill="#254f45"><text x="22" y="21">高度变化量（对数刻度）</text>
 <path d="M48 30V263H428" fill="none" stroke="#80978d"/>
 <text x="27" y="51">1</text>
 ${limits2.map(([v,name,tag],j)=>`<g fill="${tint2[j]}"><path d="M48 ${Y(v)}H428" stroke="${tint2[j]}" stroke-dasharray="6 5" stroke-width="${threshold===j?2.5:1.3}"/><text x="43" y="${Y(v)+5}" text-anchor="end">${tag}</text><text x="436" y="${Y(v)+5}">${name}</text></g>`).join('')}
 ${[1,2,4,6,8,10,12,14].map(n=>`<text x="${X(n)}" y="285" text-anchor="middle">${n}</text>`).join('')}<text x="436" y="285">步数</text></g>
 <polyline points="${pts.join(' ')}" fill="none" stroke="#15584b" stroke-width="2.6"/>
 ${pts.map(([x,y],j)=>`<circle cx="${x}" cy="${y}" r="${j===k-1?6:3.5}" fill="${j===k-1?'#c34d16':'#15584b'}" stroke="white"/>`).join('')}</svg>
 <p class="explain2">每个点代表一步。橙点首次低于所选虚线时停止。</p>`
}
function stepChart(rows,k){
 const span=Math.max(3,...rows.map(r=>Math.abs(r[1])))
 const X=x=>240+183*x/span,Y=x=>185-145*(x/span)**2
 const series=(idx,top,label,color)=>{
  const y=v=>idx===1?top+36-32*v/span:top+70-66*v/(span*span)
  const pts=rows.slice(0,k+1).map(r=>[92+r[0]*35,y(r[idx])])
  return `<text x="8" y="${top+45}" fill="${color}">${label}</text>
  <path d="M92 ${top}v70 M92 ${y(0)}H450" stroke="#9baea6" fill="none"/>
  <text x="83" y="${top+7}" text-anchor="end">${+((idx===1?span:span*span).toPrecision(3))}</text>
  <text x="83" y="${y(0)+4}" text-anchor="end">0</text>
  <polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2.5"/>
  ${pts.map(([x,t])=>`<circle cx="${x}" cy="${t}" r="3.8" fill="${color}"/>`).join('')}`
 }
 const x=rows[k][1]
 return `<svg viewBox="0 0 480 436" style="width:100%;display:block" role="img" aria-label="第 ${k} 步，位置 ${fmt(x)}，高度 ${fmt(x*x)}。下方两图分别记录位置和高度">
 <rect width="480" height="436" rx="14" fill="#f4f8f5"/>
 <g font-size="15" fill="#27584b"><text x="18" y="24">f(x) = x²</text><text x="462" y="24" text-anchor="end">第 ${k} 步</text>
 <path d="M32 185H448 M240 26V185" stroke="#94a9a0" fill="none"/>
 <path d="M57 40Q240 330 423 40" stroke="#267364" stroke-width="3" fill="none"/>
 <g text-anchor="middle"><text x="57" y="206">−${fmt(span)}</text><text x="240" y="206">0</text><text x="423" y="206">${fmt(span)}</text></g>
 ${rows.slice(0,k).map(r=>`<circle cx="${X(r[1])}" cy="${Y(r[1])}" r="4" fill="#83a79a"/>`).join('')}
 <path d="M${X(x)} 185V${Y(x)}H240" stroke="#bb541d" stroke-dasharray="4 4" fill="none"/>
 <circle cx="${X(x)}" cy="${Y(x)}" r="7" fill="#c34d16" stroke="white" stroke-width="2"/>
 ${series(1,226,'位置 x','#196657')}${series(2,321,'高度 f','#b44915')}
 ${[0,2,4,6,8,10].map(n=>`<text x="${92+35*n}" y="417" text-anchor="middle">${n}</text>`).join('')}<text x="14" y="417">步数</text></g></svg>`
}
function viewed2(j,p){
 return tasks[j].some((_,n)=>matches(j,n,p)&&d.tasks[j].seen[n])||(j===4&&!!d.tasks[4].tried?.[p.h])
}
function demo2(j,p,rows,k){
 const r=rows[k],last=k===rows.length-1
 if(j===3){
  const diff=n=>fmt(Math.abs(rows[n-1][3]-rows[n][3]))
  return [stopChart(rows,k),!k?'选择一种容差，观察高度变化。':last?`第 ${k-1} 步变化量为 ${diff(k-1)}，第 ${k} 步为 ${diff(k)}，首次小于容差。共记录 ${k+1} 个点（含起点）。`:`第 ${k} 步　高度变化量 ${diff(k)}，继续计算。`]
 }
 return [stepChart(rows,k),`第 ${k} 步　位置 ${fmt(r[1])}　高度 ${fmt(r[2])}`+(last?'。'+outcome2(p.h)+'。':'')]
}
function demoButtons(){
 return '<div class="gbar" style="margin-top:12px">'+btn('movie','播放动画',true)+btn('frame','走一步')+btn('endFrame','看结果')+btn('rewind','回到起点')+'</div>'
}
function demoRule(j){
 if(j===3)return `<section class="panel gpanel rule2"><h3>必做 · 怎样判断可以停下来？</h3>
 <p>把相邻两步的高度相减，取绝对值。允许的变化量用一个很小的正数 ε 表示，叫作<strong>容差</strong>。当高度变化量小于容差时，程序就停下来。</p>
 <div class="geq">|f(<b>x</b>ₖ₊₁) − f(<b>x</b>ₖ)| &lt; ε</div>
 <p>容差越小，要求就越严格。为了避免程序一直运行，本例还规定最多计算 1000 步。</p>
 <div class="scroll2"><table><thead><tr><th>停止要求</th><th>容差 ε</th><th>迭代次数</th><th>记录点数</th></tr></thead><tbody>${limits2.map(([eps,name,tag],m)=>{
 const count=d.tasks[3].seen[m]?calc(3,{...d.params[3],eps}).length-1:0
 return `<tr><td>${name}</td><td>${tag}</td><td>${count||'待尝试'}</td><td>${count?count+1:'—'}</td></tr>`
 }).join('')}</tbody></table></div>
 <p><strong>想一想</strong>　如果高度没有变化，就一定到达谷底了吗？下一环节我们换个步长试一试。</p></section>`
 return `<section class="panel gpanel rule2"><h3>必做 · 为什么步长会改变下山路线？</h3>
 <p>回到第二环节的抛物线。当前位置是 xₖ，斜率是 2xₖ。用当前位置减去步长系数乘以斜率，得到</p>
 <div class="geq">xₖ₊₁ = xₖ − h × 2xₖ = <strong>(1 − 2h)xₖ</strong></div>
 <div class="scroll2"><table><thead><tr><th>步长系数 h</th><th>第一步的位置</th><th>观察结果</th></tr></thead><tbody>${[.1,.5,.8,1,1.2].map(h=>{
 const tried=viewed2(4,{h})
 return `<tr><td>${h}</td><td>${tried?fmt(3-6*h):'—'}</td><td>${tried?outcome2(h):'待尝试'}</td></tr>`
 }).join('')}</tbody></table></div>
 <p>取 h = 0.5，括号里的数为 0，一步就能到谷底。再试 h = 1，括号里的数变为 −1，每走一步，位置只改变正负号。</p>
 <div class="geq">位置　3 → −3 → 3 → −3 → …<br>高度　9 → 9 → 9 → 9 → …</div>
 <p><strong>回看上一环节。</strong>相邻两步的高度变化为 0，满足停止条件，可每次还离谷底 3 个单位。只看高度变化，可能把振荡误判为收敛。</p>
 <h3>训练神经网络时，步子也有大小</h3><p>在神经网络训练中，步长系数通常叫作学习率。学习率太小，训练可能很慢。学习率太大，损失可能反复波动，甚至越来越大。</p></section>`
}
const wellZ=(x,a)=>(x*x-1)**2+a*x
const wellSeq=(n,fn)=>Array.from({length:n},(_,k)=>fn(k)).join('')
const wellNum=x=>Math.abs(x)<1e-7?'0':String(+x.toFixed(4)).replace('-','−')
function wellSurface(a){
 const pt=(x,y)=>[(170+84*x+22*y).toFixed(1),(150+21*y-32*(wellZ(x,a)+y*y)).toFixed(1)].join(',')
 const cut=(y,rev=false)=>wellSeq(65,k=>pt((rev?32-k:k-32)*1.53/32,y)+' ')
 const layers=wellSeq(16,k=>{
  const y=(8-k)*.15
  return '<polygon points="'+cut(y)+cut(y-.15,true)+'" fill="hsl(163 33% '+(76+k*.95)+'%)" stroke="#5a9587" stroke-width=".7"/>'
 })
 const name=a?'非对称双谷':'对称双谷'
 return `<figure style="margin:0;background:#f3f8f5;text-align:center;border-radius:14px;padding:14px 8px">
 <figcaption><strong>${name}</strong>　a = ${a}</figcaption>
 <svg viewBox="0 0 340 185" role="img" aria-label="${name}三维图，橙色截线经过两个谷底" style="width:100%;display:block">${layers}
 <g fill="none" stroke="#488b7b" stroke-width=".7">${wellSeq(17,k=>'<polyline points="'+wellSeq(17,j=>pt((k-8)*1.53/8,(j-8)*.15)+' ')+'"/>')}</g>
 <polyline points="${cut(0)}" fill="none" stroke="#be501c" stroke-width="2.7"/>
 ${[-1,1].map(side=>{const x=calc(5,{mode:3,side,tilt:a,n:200}).at(-1)[1];const [cx,cy]=pt(x,0).split(',');return `<circle cx="${cx}" cy="${cy}" r="4" fill="#a84014" stroke="white"/>`}).join('')}</svg>
 ${a?'左侧更低，右侧较高。':'左右两个谷底一样高。'}</figure>`
}
function wellsIntro(){
 return `<section class="panel gpanel"><h2>从不同的位置出发，都能到达最低点吗？</h2>
 <p>前面几个山谷都只有一个谷底。现在想象你在浓雾里下山，只能看清脚下的坡度。如果山脊另一边还有一个更深的谷底，你能找到它吗？</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px">${wellSurface(0)}${wellSurface(.2)}</div>
 <p>看橙色截线。我们用同一个函数描述这两种地形，只改变控制倾斜程度的参数 a。</p>
 <div class="geq">f(x, y) = (x² − 1)² + y² + ax</div>
 <p>a = 0 时，两个谷底等高。取 a = 0.2，左侧的高度降低，右侧的高度升高。</p></section>`
}
function wellTable(){
 const seen=done(5)?d.confirmed[5].seen:d.tasks[5].seen
 return `<div class="scroll2"><table><thead><tr><th>山谷</th><th>起点</th><th>最终位置（约）</th><th>最终高度（约）</th></tr></thead><tbody>${[2,3,0,1].map(m=>{
 const p=tasks[5][m][1],r=seen[m]?calc(5,seen[m]).at(-1):null
 return `<tr><td>${p.tilt?'非对称':'对称'}</td><td>(${p.side<0?'−':''}0.35, 1.3)</td><td>${r?'('+wellNum(r[1])+', '+wellNum(r[2])+')':'待观察'}</td><td>${r?wellNum(r[3]):'—'}</td></tr>`
 }).join('')}</tbody></table></div>`
}
function wellSection(){
 const X=x=>260+145*x,Y=z=>142-72*z
 return `<svg viewBox="0 0 520 240" style="width:100%;max-width:640px;display:block;margin:12px auto;background:#f4f8f5;border-radius:14px" role="img" aria-label="非对称双谷在 y 等于零时的剖面。左侧谷底是全局最低点，右侧谷底是局部最低点">
 <g fill="#255647" font-size="15"><text x="16" y="23">非对称双谷的剖面　y = 0，a = 0.2</text>
 <path d="M22 142H490" stroke="#92aca2" stroke-dasharray="4 4"/><text x="492" y="147">x</text>
 <polyline fill="none" stroke="#236857" stroke-width="3" points="${wellSeq(201,k=>{const x=(k-100)*.0146;return X(x).toFixed(2)+','+Y(wellZ(x,.2)).toFixed(2)+' '})}"/>
 ${[-1,1].map(side=>{const [,x,,z]=calc(5,{mode:3,tilt:.2,n:200,side}).at(-1)
 return `<g text-anchor="middle"><path d="M${X(x)} ${Y(z)}V180" stroke="#be501c" stroke-dasharray="3 3"/><circle cx="${X(x)}" cy="${Y(z)}" r="5" fill="#be501c"/><text x="${X(x)}" y="199" font-weight="bold">${side<0?'全局最低点':'局部最低点'}</text><text x="${X(x)}" y="221">高度 ≈ ${wellNum(z)}</text></g>`}).join('')}</g></svg>`
}
function wellLesson(){
 return `<section class="panel gpanel"><h3>比较四次下山的结果</h3><div id="wellResults">${wellTable()}</div>
 <h3>必做 · 局部最低点和全局最低点有什么区别？</h3>
 <p>沿着两个谷底切开非对称双谷。从右侧谷底出发，往附近任何方向走都要上坡。但越过中间的山脊，左侧还有一个更低的谷底。</p>${wellSection()}
 <p><strong>局部最小值</strong>是附近一小片区域内的最低高度。<strong>全局最小值</strong>是整座山谷的最低高度。对称双谷的两个谷底都达到全局最小值，尽管它们的位置不同。</p>
 <div class="geq"><strong>梯度下降法即使已经收敛，也不一定找到了全局最优解。</strong></div>
 <h3>必做 · 怎样算出下一步？</h3>
 <p>和第三环节一样，在同一个位置计算两个方向的斜率，再同时更新坐标。这里的梯度是</p>
 <div class="geq">∇f(x, y) = (4x(x² − 1) + a, 2y)</div>
 <p>取 h = 0.1，把两个分量分别代入梯度下降公式。</p>
 <div class="geq">xₖ₊₁ = xₖ − 0.1[4xₖ(xₖ² − 1) + a]<br>yₖ₊₁ = yₖ − 0.1 × 2yₖ</div>
 <p>例如 a = 0.2 时，从右侧 (0.35, 1.3) 出发，第一步走到 (0.45285, 1.04)。点击「看第一步」核对结果。</p>
 <h3>选做 · 多试几个起点，会发生什么？</h3>
 <p>在非对称双谷中，让六个点同时出发，特别留意中间两个起点。它们的横坐标只有 0.02 和 0.08，最终会走向同一边吗？</p>
 <div id="multiWell" style="max-width:560px;margin:auto">${multiView(0)}</div>
 <div class="gbar">${btn('multiRun','多起点实验',true)}${btn('multiEnd','比较终点')}${btn('multiReset','回到六个起点')}</div>
 <p>多初值优化会比较各次计算的最终函数值，选出其中最小的一个。多试几个起点能增加找到更优解的机会，但不能保证找到全局最优解。</p>
 <h3>为什么训练同一个神经网络，结果可能不同？</h3><p>训练时，模型的初始参数就像下山的起点。即使网络结构和数据相同，不同的初始参数也可能带来不同的优化路线。下一节，我们用损失函数值表示山谷的高度，试着训练一个简单的线性模型。</p></section>`
}
function wellMap(a,paths,k){
 const X=x=>240+133*x,Y=y=>245-133*y
 const lines=[-.1,.08,.28,.48,.75,1,1.25,1.65,2.15,2.7,3.3].map(level=>{
  let path='',pen=false
  for(let j=0;j<=180;j++){
   const x=(j-90)*.018,r=level-wellZ(x,a)
   if(r<0){pen=false;continue}
   path+=(pen?'L':'M')+X(x).toFixed(1)+' '+Y(Math.sqrt(r)).toFixed(1);pen=true
  }
  return '<path d="'+path+'"/>'
 }).join('')
 return `<svg viewBox="0 0 480 302" style="width:100%;display:block;overflow:hidden;background:#f3f8f5;border-radius:14px" role="img" aria-label="${a?'非对称':'对称'}双谷的俯视图，${paths.length} 条下降轨迹，第 ${k} 步">
 <g stroke="#a2c6b9" stroke-width="1" fill="none">${lines}<g transform="translate(0 490) scale(1 -1)">${lines}</g></g>
 <path d="M18 245H455M240 16V282" stroke="#63877e" stroke-dasharray="4 4"/>
 <g fill="#235847" font-size="14"><text x="458" y="250">x</text><text x="249" y="18">y</text><text x="14" y="21">俯视图 · 第 ${k} 步</text><text x="99" y="273">−1</text><text x="247" y="263">0</text><text x="369" y="273">1</text></g>
 ${paths.map((rows,j)=>{
 const color=paths.length===1?'#c04e18':['#267667','#6453a1','#b24a15','#1961a2','#b42b68','#835c0a'][j]
 const r=rows[Math.min(k,rows.length-1)]
 return `<polyline points="${rows.slice(0,k+1).map(t=>X(t[1]).toFixed(2)+','+Y(t[2]).toFixed(2)).join(' ')}" fill="none" stroke="${color}" stroke-width="2.6"/>
 <circle cx="${X(rows[0][1])}" cy="${Y(rows[0][2])}" r="4" fill="white" stroke="${color}" stroke-width="2"/>
 <circle cx="${X(r[1])}" cy="${Y(r[2])}" r="${paths.length===1?7:4.5}" fill="${color}" stroke="white" stroke-width="1.5"/>`
 }).join('')}</svg>`
}
const wellStarts=[-1.35,-.35,.02,.08,.35,1.35]
function multiView(k){
 const paths=wellStarts.map(x=>calc(5,{mode:3,n:200,side:1,tilt:.2},x))
 const end=Math.max(...paths.map(r=>r.length-1))
 return wellMap(.2,paths,Math.min(end,k))+(k>=end?'<p><strong>比较终点</strong>　从 x = 0.02 出发到左谷，x = 0.08 到右谷。左谷高度约 −0.2024，右谷约 0.1974。</p>':'<p>六个起点的 y 都是 1.3。空心点表示起点，实心点表示当前位置。</p>')
}
function controls(p){
 const group=(k,choices)=>`<div class="gbar">${choices.map(([v,t])=>btn(k+'='+v,t,p[k]===v)).join('')}</div>`
 const range=(k,label,max,step=1,min=0)=>`<label class="slide2">${label}<input type="range" data-param="${k}" min="${min}" max="${max}" step="${step}" value="${p[k]}"><output>${p[k]}${k==='angle'?'°':''}</output></label>`
 const steps=(max,t='走一步')=>range('n',i===6?'训练次数':'步数',max)+`<div class="gbar">${p.n<max?btn('advance',t,true):''}${btn('n='+max,i===6?'训练到 40 次':'走到第 '+max+' 步')}${btn('n=0','回到起点')}</div>`
 switch(i){
 case 0:return group('angle',[[45,'↗ 右上'],[135,'↖ 左上'],[225,'↙ 左下']])+range('angle','转动箭头',360)
 case 1:return steps(10)
 case 2:return group('a',[[1,'圆形谷'],[2,'椭圆谷']])+steps(7)
 case 3:return group('eps',limits2.map(([v,name,tag])=>[v,name+' '+tag]))+demoButtons()
 case 4:return range('h','步长系数 h',1.2,.1,.1)+group('h',[.1,.5,.8,1,1.2].map(v=>[v,v]))+demoButtons()
 case 5:return (p.mode===3?group('tilt',[[.2,'非对称双谷'],[0,'对称双谷']])+group('side',[[-1,'左侧出发'],[1,'右侧出发']])+btn('wellRun','播放下降动画',true):'')+range('n','最多走',200)+group('n',[[1,'看第一步'],[200,'看终点']])+`<details><summary>进阶 · 切换算例</summary>${group('mode',[[0,'两个坐标'],[1,'三个坐标'],[2,'相互影响'],[3,'两个谷底']])}</details>`
 case 6:return ''
 }
}
function info(j,p,rows){
 if(j===5&&p.mode===3){
  const [k,x,y,z]=rows.at(-1)
  if(k===1)return '第 1 步　位置 ('+fmt(x)+', '+fmt(y)+')　高度 ≈ '+wellNum(z)
  return '第 '+k+' 步　位置 ≈ ('+wellNum(x)+', '+wellNum(y)+')　高度 ≈ '+wellNum(z)
 }
 const r=rows.at(-1),[k,x,y]=r,f=r.at(-1)
 if(!j)return `高度 8 → ${f.toFixed(2)}　${Math.abs(f-8)<1e-9?'保持不变':(f<8?'下降 ':'上升 ')+Math.abs(f-8).toFixed(2)}`
 if(j===1)return `第 ${k} 步　位置 x = ${fmt(x)}　高度 = ${fmt(f)}`
 if(j===3)return `走了 ${k} 步，记录 ${k+1} 个点。高度变化已小于 ${p.eps}。`
 if(j===4)return `${p.h===1?'左右来回，离谷底一样远':p.h>1?'越走越远':p.h===.5?'一步到达谷底':p.h>.5?'左右交替，逐渐靠近':'从同一侧逐渐靠近'}。第 10 步${p.height?'高度 '+fmt(f):'位置 '+fmt(x)}。`
 if(j===6)return `训练 ${k} 次　均方误差 ${fmt(f)}　直线斜率 ${fmt(x)}，截距 ${fmt(y)}`
 return `第 ${k} 步　位置 (${r.slice(1,-1).map(fmt).join(', ')})　高度 ${fmt(f)}`
}
const cols=(j,p)=>j===6?'k,w,b,MSE':j===1||j===4?'k,x,f':j===5&&p.mode===1?'k,x,y,z,f':'k,x,y,f'
function update(p){
 const rows=calc(i,p),[,x,y]=rows.at(-1)
 let extra=''
 if(!i)extra='箭头从正右方逆时针转动。此处沿箭头的瞬时变化率为 '+fmt(Math.abs(4*(x+y-4))<1e-10?0:4*(x+y-4))+'。'
 if(i===3)extra='距谷底 '+fmt(Math.hypot(x,y))+'，梯度大小 '+fmt(2*Math.hypot(x,y))+'。'
 if(i===4)extra='首次距零小于 0.001 的步数为 '+(calc(i,{...p,n:100}).find(r=>Math.abs(r[1])<.001)?.[0]??'100 步内未达到')+'。'
 if(i===6)extra='参数与最小二乘解的距离为 '+fmt(Math.hypot(x-2.1,y-1))+'。'
 const view=i===6?[fitGraphics(rows),'第 '+p.n+' 次　ŷ = '+fitNum(x)+'x '+(y<0?'− ':'+ ')+fitNum(Math.abs(y))+'　MSE = '+fmt(rows.at(-1)[3])+'　学习率 '+(p.lr??.2)]:i===5&&p.mode===3?[wellMap(p.tilt,[rows],rows.length-1),info(i,p,rows)]:i===3||i===4?demo2(i,p,rows,viewed2(i,p)?rows.length-1:0):[plot(i,p,rows,lessons[i][0]),info(i,p,rows)]
 return [...view,`<p>${e(extra)}</p>${btn('csv','下载数据 CSV')}<div class="scroll2"><table><thead><tr>${cols(i,p).split(',').map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`]
}
export function fieldIssue(k,value,j){
 const limit=k==='note'?50000:k==='code'||k==='extra'?200000:0
 if(!limit || value.length<=limit)return ''
 const chapter=k==='code'?3:k==='extra'?5:j
 return '第 '+(chapter+1)+' 节「'+titles[chapter]+'」的'+(k==='note'?'观察':'程序')+'最多 '+limit+' 个字符，请缩短后再确认。'
}
function reportIssue(){
 for(let j=0;j<d.notes.length;j++){
   const issue=fieldIssue('note',d.notes[j],j)
   if(issue && (j<6 || done(j)))return issue
 }
 return fieldIssue('code',d.code,3)||fieldIssue('extra',d.extra,5)||
    (report().length>500000?'报告超过 500000 个字符，请缩短观察、程序或复现记录。':'')
}
const field=(k,label,placeholder='')=>`<label><strong>${label}</strong><textarea ${k==="note"&&done(i)?"readonly":""} data-text="${k}" placeholder="${placeholder}" class="${['code','extra'].includes(k)?'python4':''}">${e(k==='note'?d.notes[i]:d[k])}</textarea></label>`
function programs(files){
 const k=i===3?'code':'extra'
 return `<details><summary>进阶 · 用 MATLAB 核对</summary><p>在本机 MATLAB 里运行。${i===3?'先补全三处 TODO，下载后运行 lab2.m。核对第一步是否到达 (0.8, 0.8)。参考文件放在同一目录，运行 demo_gradient.m。':i===5?'把三个文件放在同一目录，运行 verifyND.m 和 wells.m。尝试让 AI 写出同步更新，再用首步结果检查。':'下载脚本，运行后与图中的结果对照。'}</p>
 ${i===3||i===5?field(k,'我的程序')+btn(k,'下载我的程序'):''}
 ${files.map(f=>`<details><summary>参考程序 · ${f}.m</summary><pre${f==='regression'?' id="fitCode"':''}>${e(fitScript(f))}</pre>${btn('file:'+f,'下载 '+f+'.m')}</details>`).join('')}</details>`
}
const keys2=[
 {options:['右上方（45°）','左上方（135°）','左下方（225°）'],right:2,
  why:'从 (2, 2) 向左下走 1 个水平单位，高度从 8 降到约 3.34。向右上、左上走，高度分别约为 14.66 和 9。'},
 {options:['越来越短','每步一样长','越来越长'],right:0,
  why:'位置依次是 3、1.2、0.48。第一步走了 1.8，第二步只走了 0.72。步长系数不变，实际位移逐步缩小。'},
 {options:['圆形谷','椭圆谷','两种都会'],right:1,
  why:'椭圆谷的纵坐标从 2 变到 −0.4，再变到 0.08，正负交替。圆形谷的纵坐标每次乘 0.4，始终在横轴上方。'},
 {options:['最后一个点记了两次','多走了一步','记录中包含起点'],right:2,
  why:'第 0 步就记录了起点。标准阈值下更新 10 次，共有 1 + 10 = 11 个点。'},
 {options:['不能判断','一定到了谷底'],right:0,
  why:'取 h = 1 时，位置在 3 与 −3 之间来回跳，高度一直是 9，谷底高度却是 0。只看高度变化会误判。'},
 {options:['到同一个谷底','分别到左右两个谷底'],right:1,
  why:'从左右两个指定起点出发，会分别走向左右谷底。对称时两边等高。倾斜系数为 0.2 时，左侧约为 −0.2024，右侧约为 0.1974，左边更低。'},
 {options:['训练次数太少','五个点不在同一直线上','学习率太小'],right:1,
  why:'一条直线无法同时穿过全部五个点。最小二乘解为 y = 2.1x + 1，最小均方误差约为 0.38。'},
]
const solution=j=>keys2[j].options[keys2[j].right]
// Each required comparison stores the actual settings used, independent of later exploration.
const tasks=[
 [['右上',{angle:45}],['左上',{angle:135}],['左下',{angle:225}]],
 [['走到第 10 步',{n:10}]],
 [['圆形谷',{a:1}],['椭圆谷',{a:2}]],
 [['宽松',{eps:.001}],['标准',{eps:1e-6}],['严格',{eps:1e-9}]],
 [['步长 0.5',{h:.5}],['步长 1',{h:1}]],
 [['对称 · 左',{tilt:0,side:-1}],['对称 · 右',{tilt:0,side:1}],['倾斜 · 左',{tilt:.2,side:-1}],['倾斜 · 右',{tilt:.2,side:1}]],
 [['训练一次',{}]]
]
const prompts=['分别点三个方向，比较高度。','从起点走到第 10 步，可以一键走完。','在两种地形中各看至少两步，点地形按钮记录。','依次点三种停止要求，比较记录点数。','分别试 0.5 和 1，比较位置和高度。','比较两种地形的左右起点，共四组。','手动调线后，点「训练一次」或「自动训练」，观察损失变化。']
function matches(j,k,p){
 return !!p && Object.entries(tasks[j][k][1]).every(([key,v])=>p[key]===v)
  && (j!==2||p.n>=2) && (j!==5||p.mode===3&&p.n===200) && (j!==6||p.n>0)
}
const ready=j=>tasks[j].every((_,k)=>matches(j,k,d.tasks[j].seen[k]))
const passed=j=>ready(j)&&d.tasks[j].grade?.ok===true&&d.tasks[j].pick===keys2[j].right&&(j!==0||firstOK())
function track(j,p){
 if(done(j))return
 if(j===4){d.tasks[j].tried??={};d.tasks[j].tried[p.h]=true}
 tasks[j].forEach((_,k)=>{
  if(matches(j,k,p)&&!d.tasks[j].seen[k])d.tasks[j].seen[k]={...p}
 })
}
function progress(j){
 return `<strong>${j===6?'选做':'动手操作'} · ${prompts[j]}</strong><div class="steps2">${tasks[j].map(([label],k)=>`<span class="${d.tasks[j].seen[k]?'ok2':''}">${d.tasks[j].seen[k]?'✓':'○'} ${label}</span>`).join('')}</div>`
}
function choices(j){
 const t=d.tasks[j]
 return `<fieldset class="clarify2" ${done(j)?'disabled':''}><legend><strong>${j===6?'选做':'必答'} · ${lessons[j][2]}</strong></legend>${keys2[j].options.map((label,m)=>`<label><input type="radio" name="verdict2" value="${m}" ${t.pick===m?'checked':''}> ${label}</label>`).join('')}</fieldset>`
}
function reviewSlot(j){
 const g=d.tasks[j].grade
 if(!g)return ''
 return `<div class="review2 ${g.ok?'':'retry2'}"><strong>${g.ok?'✓ 回答正确':'回答有误，请修改后重新批阅'}</strong>
 ${j===0?`<p>${g.first?'✓ 首步正确':g.sign!=='minus'?'方向选择有误':'新横坐标有误'}。沿负梯度走，x₁ = 2 − 0.2 × 4 = 1.2。−0.8 是位移。</p>`:''}
 <p>${g.pick===keys2[j].right?'✓ 选择正确':'选择有误'}。正确答案　<b>${solution(j)}</b></p><p>${keys2[j].why}</p></div>`
}
function evidence(j){
 const seen=done(j)?d.confirmed[j].seen:d.tasks[j].seen
 return tasks[j].flatMap(([label],k)=>{
  const p=seen[k]
  if(!p)return []
  const setup=['起点 (2, 2)，方向 '+p.angle+'°，水平距离 1','起点 3，h = 0.3','起点 (2, 2)，h = 0.3','阈值 '+p.eps,'起点 3','倾斜系数 '+p.tilt+'，h = 0.1',p.lr==null?'学习率 0.2':'起点 ('+fitNum(p.w0)+', '+fitNum(p.b0)+')，学习率 '+p.lr][j]
  const rows=calc(j,p)
  const result=j===4
   ? '第 1 步位置 '+fmt(rows[1][1])+'，第 10 步位置 '+fmt(rows[10][1])+'，第 10 步高度 '+fmt(rows[10][2])+'。'
   : info(j,p,rows)
  return [(j===6?'训练记录':label)+'　'+setup+'　'+result]
 })
}
function report(){
 const items=lessons.flatMap((l,j)=>{

  if(j===6&&!done(j))return []
  return [[(j+1)+'．'+titles[j]+' · '+status(j)+(done(j)?'  '+when(d.confirmed[j].time):''),...evidence(j),
   ...(done(j)?[...(j===0?[firstRecord()]:[]),l[2],'我的答案　'+solution(j)+'　✓ 回答正确',keys2[j].why]:[]),
   ...(d.notes[j].trim()?['个人观察（选填）　'+d.notes[j]]:[])].join('\n')]
 })
 if(d.ai.trim())items.push('复现与 AI 使用记录\n'+d.ai)
 if(d.code.trim() && d.code.trim()!==starter.trim())items.push('我的程序\n'+d.code)
 if(d.extra.trim() && d.extra.trim()!==extraStarter.trim())items.push('拓展程序\n'+d.extra)
 return items.join('\n\n')
}
function noteActions(){
 if(done(i))return `<div class="actions2"><strong class="ok2">✓ 本环节已完成</strong>${btn('edit','修改答案')}<a class="btn btn-primary" href="${url(i>=5?7:i+1)}">${i>=5?'查看实验报告':'进入下一环节'} →</a></div><small>已在本机确认 · ${when(d.confirmed[i].time)}。继续探索不会改变记录的数据。</small>`
 const t=d.tasks[i],ok=passed(i)
 const missing=tasks[i].filter((_,k)=>!t.seen[k]).map(([label])=>label)
 const tip=missing.length?'请先操作　'+missing.join('、'):ok?'确认后计入完成记录':t.grade?'请直接修改上方答案':'选择答案后提交批阅'
 return `<div class="actions2"><button type="button" class="btn btn-primary" data-lab="${ok?'finish':'grade'}" ${ready(i)?'':'disabled'}>${ok?'确认完成':t.grade?'重新批阅':'提交批阅'}</button><small>${tip}</small></div><small id="save2" role="status"></small>`
}
const heading='实验二 · 梯度下降法'
const finalText=()=>heading+'\n已保存到本机 · '+when(d.final.time)+'\n\n'+d.final.body
function finalActions(){
 const ready=count()===6,submitted=current()
 return `<div role="status" class="status2">${submitted?'<strong class="ok2">✓ 报告已保存到本机 · '+when(d.final.time)+'</strong>':(ready?'六个基础环节均已完成，可保存报告。':'还需确认 '+(6-count())+' 个基础环节。')+(d.final?' 上次保存版已保留，修改后可重新保存。':'')}</div>
 <div class="actions2">${btn('preview','查看实验报告')}<button type="button" data-lab="submit" class="btn btn-primary" ${!ready||submitted?'disabled':''}>${submitted?'本机已保存':'保存报告到本机'}</button>${btn('report',submitted?'下载实验报告':'下载草稿')}${!submitted&&d.final?btn('previous','下载上次保存版'):''}</div>`
}
function summary(){
 return `<section class="panel gpanel"><h2>我的实验报告</h2>${aiStudy2(i)}<p>六个必做环节确认完成后，可在本机保存或下载报告。${globalThis.courseAPI?.student ? '正式提交请在上方核对 AI 使用声明，再点「提交报告给教师」。已确认环节的个人观察和填写的选做程序会随报告提交。' : '当前为本地练习，报告仅保存在此浏览器。'}</p>
 ${lessons.map((l,j)=>`<div class="row2"><div><b>${j+1}．${titles[j]}</b>　<small class="${done(j)?'ok2':''}">${status(j)}</small>
 ${done(j)?`<p>我的答案　${solution(j)}</p>${j===0?'<p>'+firstRecord()+'</p>':''}<details><summary>操作记录与解析</summary>${evidence(j).map(line=>'<p>'+e(line)+'</p>').join('')}${reviewSlot(j)}</details>`:''}
 ${d.notes[j].trim()?'<p>'+(j===6&&!done(j)?'个人观察（仅草稿，确认选做环节后才会写入报告）':'个人观察　')+e(d.notes[j])+'</p>':''}</div><a class="btn btn-secondary" href="${url(j)}">${done(j)?'查看':j===6?'去体验':'继续'}</a></div>`).join('')} 
 <details><summary>选做 · 复现与 AI 使用记录</summary>${field('ai','复现记录','记录 MATLAB 版本、脚本名、提示词和修改依据。')}<small id="save2"></small></details>
 <div id="final2">${finalActions()}</div><pre id="report2" hidden tabindex="-1"></pre></section>`
}
// Keep the model and the actual inputs next to the interactive figure.
function basics(j,p){
 if(j===0||j===1||j===2||j===6)return ''
 const h=p.h

 let model,start,method
 if(j===1||j===4){
  model='f(x) = x²，谷底在 x = 0'
  start=`x₀ = 3，初始高度为 9，步长系数 h = ${h}`
  method='用当前位置减去 h 乘以当前斜率。选择步长观察动画，也可以点击「走一步」。'
 }else if(j===3){
  model='f(x, y) = x² + y²，沿用圆形谷'
  start='(2, 2)，初始高度为 8，h = 0.3'
  method='两个坐标每次都乘 0.4。比较相邻两步的高度变化，低于选定的容差就停止。'
 }else{
  if(p.mode===3)return '<div class="model2"><b>必学</b><span>左侧起点 (−0.35, 1.3)　右侧起点 (0.35, 1.3)</span><span>步长系数 h = 0.1。每次沿负梯度方向更新两个坐标。</span><span>看终点时，梯度长度不超过 10⁻⁸ 或走满 200 步就停止。</span></div>'
  const [f,point,g]=[
   ['F = (x − 1)² + 2(y + 1)²','(0, 0)','(2(x − 1), 4(y + 1))'],
   ['G = (x − 1)² + 2(y + 1)² + 3(z − 2)²','(0, 0, 0)','(2(x − 1), 4(y + 1), 6(z − 2))'],
   ['C = (x + y)² + y²','(1, 0)','(2(x + y), 2(x + y) + 2y)'],
   [`H = (x² − 1)² + y² + ax，a = ${p.tilt}（${p.tilt?'倾斜':'对称'}）`,`(${p.side<0?'−':''}0.35, 1.3)`,'(4x(x² − 1) + a, 2y)']
  ][p.mode]
  model=f;start=`${point}，h = 0.1`
  method=`先算梯度 ${g}，再用每个坐标减去对应分量的 0.1 倍，同时更新。梯度长度不超过 10⁻⁸ 或走满 ${p.n} 步时停止。`
 }
 return `<div class="model2"><b>${j===5&&p.mode!==3?"进阶":"必学"}</b><span><strong>模型</strong>　${e(model)}</span><span><strong>起点</strong>　${e(start)}</span><span><strong>算法</strong>　${e(method)}</span></div>`
}
function moreMath(j,p){
 if(j===6)return fitMath()
 if(j===0)return directionMath()
 if(j===2)return '<p>代入 h = 0.3，分别合并同类项。</p><div class="geq">圆形谷　xₖ₊₁ = 0.4xₖ，yₖ₊₁ = 0.4yₖ<br>椭圆谷　xₖ₊₁ = 0.4xₖ，yₖ₊₁ = −0.2yₖ</div><p>圆形谷中，两个坐标按相同的比例缩小，所以轨迹沿直线指向谷底。</p><p>椭圆谷中，yₖ − 0.3 × 4yₖ = −0.2yₖ。纵坐标依次是 2、−0.4、0.08、−0.016……每次都改变正负号，离 x 轴的距离却越来越小。横坐标也在缩小，因此轨迹在 x 轴两侧交替摆动，逐渐接近谷底。</p>'
 if(j===1)return '<p>从 3 出发，每走一步就多乘一次 0.4。</p><div class="geq">x₁ = 3 × 0.4<br>x₂ = 3 × 0.4 × 0.4 = 3 × 0.4²<br>x₃ = 3 × 0.4³</div><p>这些位置组成公比为 0.4 的等比数列。走 k 步就乘 k 次 0.4，所以 <strong>xₖ = 3 × 0.4ᵏ</strong>。</p><div class="geq">x₁₀ = 3 × 0.4¹⁰ = 0.0003145728</div><p>这个数仍大于 0。图上的点看起来已经和谷底重合，实际还差一点。随着迭代次数增加，位置越来越接近 0，这就是收敛。</p>'
 const extra=['对 (x − 1)² 求导得到 2(x − 1)，对 2(y + 1)² 求导得到 4(y + 1)。两个分量同时为零时，两个平方项也都为零。','第三个坐标的误差每步乘 1 − 6h。三个误差都要缩小，需同时满足 |1 − 2h|、|1 − 4h|、|1 − 6h| 都小于 1，所以 0 < h < 1/3。','(x + y)² 对 x 和 y 的偏导都是 2(x + y)。在 (1, 0) 两个斜率都是 2，第一步到 (0.8, −0.2)。如果先更新 x 再计算纵向斜率，就会得到不同的结果。']
 return `<p>${e(j===5&&p.mode!==3?extra[p.mode]:lessons[j][4])}</p>`
}
function valleyPair(a){
 const circle=a===1,name=circle?'圆形谷':'椭圆谷',f=circle?'x² + y²':'x² + 2y²'
 const point=(r,t)=>{
  const x=r*Math.cos(t),y=r*Math.sin(t)/Math.sqrt(a)
  return (160+30*(.9165*x+.4*y)).toFixed(1)+','+(169+15*(.4*x-.9165*y)-6*r*r).toFixed(1)
 }
 const seq=(n,fn)=>Array.from({length:n},(_,k)=>fn(k)).join('')
 const ring=r=>'M'+seq(80,k=>point(r,k*Math.PI/40)+' ')+'Z'
 const mesh=seq(8,k=>'<path d="'+ring((k+1)/2)+'"/>')+seq(16,k=>'<path d="M'+seq(25,j=>point(j/6,k*Math.PI/8)+' ')+'"/>')
 const cut=t=>'M'+seq(49,k=>point((k-24)/6,t)+' ')
 return `<figure style="margin:0;min-width:0;background:#f3f8f5;border-radius:14px;padding:14px 8px;text-align:center">
 <figcaption><strong>${name}</strong>　f(x, y) = ${f}</figcaption>
 <svg viewBox="0 0 320 216" role="img" aria-label="${name}三维图，橙线表示沿 y 方向的截线，谷底在原点" style="width:100%;display:block;height:auto">
 <path d="${ring(4)}" fill="#dceee7"/>
 <g stroke="#458779" stroke-width=".85" opacity=".75" fill="none">${mesh}</g>
 <path d="${cut(0)}" stroke="#195748" stroke-width="2" fill="none"/>
 <path d="${cut(Math.PI/2)}" stroke="#c55420" stroke-width="3" fill="none"/>
 <path d="M160 169l73 16M160 169l44 -50" stroke="#345b54" stroke-dasharray="4 3" fill="none"/>
 <circle cx="160" cy="169" r="4" fill="#184d42"/>
 <g font-size="14" fill="#174f42"><text x="237" y="191">x</text><text x="208" y="119">y</text><text x="128" y="194">O (0, 0)</text></g></svg>
 ${circle?'等高线是圆，沿 x 和 y 方向的截线形状相同。':'等高线是椭圆，沿 y 方向的截线更陡。'}</figure>`
}
function terrainIntro(){
 return `<section class="panel gpanel"><h2>山谷的形状会影响下山的路线吗？</h2>
 <p>上一环节，我们沿着 y = 0 的截线走，只需要记录 x。现在回到完整的山谷，试着从 P = (2, 2) 出发。每走一步，都要同时更新 x 和 y。</p>
 <p>如果起点和步长系数都不变，只把 y² 前的系数从 1 改成 2，下山的路线还会一样吗？</p>
 <h3>认识两种不同的山谷</h3>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px">${valleyPair(1)}${valleyPair(2)}</div>
 <p>两图的视角和比例相同，谷底都在原点。看橙色截线，沿 y 方向从谷底走 1 个单位，圆形谷的高度是 1，椭圆谷的高度是 2。</p></section>`
}
function terrainRule(){
 return `<section class="panel gpanel rule2"><h3>必做 · 两个坐标是怎样更新的？</h3>
 <p>上一环节，我们用斜率更新一个坐标。现在分别沿 x 和 y 方向求斜率，也就是求两个偏导数。把它们放在一起，就是梯度。</p>
 <div class="geq">xₖ₊₁ = xₖ − h · ∂f/∂x (xₖ, yₖ)<br>yₖ₊₁ = yₖ − h · ∂f/∂y (xₖ, yₖ)</div>
 <p><strong>两个斜率都在原位置计算。</strong>先算出两个分量，再一起更新坐标。取 h = 0.3，比较从 (2, 2) 出发的第一步。</p>
 <div class="scroll2"><table><thead><tr><th>第一步</th><th>圆形谷</th><th>椭圆谷</th></tr></thead><tbody>
 <tr><td>梯度</td><td>(2x, 2y)</td><td>(2x, 4y)</td></tr>
 <tr><td>起点处的梯度</td><td>(4, 4)</td><td>(4, 8)</td></tr>
 <tr><td>x₁</td><td>2 − 0.3 × 4 = 0.8</td><td>2 − 0.3 × 4 = 0.8</td></tr>
 <tr><td>y₁</td><td>2 − 0.3 × 4 = 0.8</td><td>2 − 0.3 × 8 = −0.4</td></tr>
 <tr><td>新位置</td><td><strong>(0.8, 0.8)</strong></td><td><strong>(0.8, −0.4)</strong></td></tr></tbody></table></div>
 <p>注意纵坐标。在椭圆谷中，起点处沿 y 方向的斜率大了一倍，纵向位移也就大了一倍。y 从 2 变为 −0.4，第一步就跨过了 x 轴。</p></section>`
}
function sliceIntro(){
 return `<section class="panel gpanel"><h2>怎样一步步接近谷底？</h2>
 <p>上一环节，我们从山坡上走出了第一步。如果每到一个新位置都重新计算梯度，再走一步，会越来越接近谷底吗？</p>
 <p>为了看清每一步，我们沿 x 轴把山谷竖直切开。这个截面上 y 始终为 0，所以只需用一个坐标 x 记录位置。</p>
 <figure style="max-width:640px;margin:1em auto">
 <svg viewBox="0 0 460 188" style="display:block;width:100%;height:auto" role="img" aria-label="左图在碗形山谷上用橙线标出 y 等于零的截线，右图正视这条抛物线，谷底在原点。">
 <rect width="460" height="188" rx="14" fill="#f3f8f5"/>
 <g fill="none" stroke="#589887" stroke-width="1.2">
 <ellipse cx="110" cy="48" rx="86" ry="22"/><ellipse cx="110" cy="90" rx="64.5" ry="16.5"/><ellipse cx="110" cy="120" rx="43" ry="11"/><ellipse cx="110" cy="138" rx="21.5" ry="5.5"/>
 <path d="M49 32 Q110 240 171 64 M49 64 Q110 240 171 32 M110 26 Q110 240 110 70"/>
 </g>
 <path d="M212 94h36m-9 -8 9 8-9 8 M270 144H445 M356 156V14" fill="none" stroke="#356556" stroke-width="1.6"/>
 <path d="M24 48Q110 240 196 48 M270 48Q356 240 442 48" fill="none" stroke="#c35722" stroke-width="3.5"/>
 <circle cx="356" cy="144" r="4" fill="#195748"/>
 <g fill="#195748" font-size="15" text-anchor="middle"><text x="110" y="173">山谷 f(x, y) = x² + y²</text><text x="230" y="79">y = 0</text><text x="356" y="173">截线 f(x) = x²</text><text x="375" y="28">高度</text><text x="441" y="137">x</text><text x="344" y="158">0</text></g></svg></figure>
 <p>从正面看，橙色截线是一条抛物线。把 y = 0 代入高度公式，得到 <strong>f(x, 0) = x² + 0² = x²</strong>。接下来沿这条曲线做实验，谷底在 x = 0。</p></section>`
}
function scalarRule(){
 return `<section class="panel gpanel rule2"><h3>必做 · 每一步的位置是怎样计算的？</h3>
 <p>现在只有 x 能改变，梯度就是函数在这个位置的导数。对 f(x) = x² 求导，得到 <strong>f′(x) = 2x</strong>。</p>
 <p>用当前位置减去步长系数乘以当前位置的斜率，就得到下一步的位置。代入 h = 0.3。</p>
 <div class="geq">xₖ₊₁ = xₖ − h f′(xₖ)<br>　　 = xₖ − 0.3 × 2xₖ<br>　　 = (1 − 0.6)xₖ = <strong>0.4xₖ</strong></div>
 <p>第一步从 3 走到 3 − 0.3 × 6 = 1.2，第二步走到 0.4 × 1.2 = 0.48。每走一步，<strong>到谷底的距离变为上一步的 40%</strong>。</p>
 <div class="scroll2"><table><thead><tr><th>迭代次数 k</th><th>位置 xₖ</th><th>高度 f(xₖ)</th></tr></thead><tbody>
 <tr><td>0</td><td>3</td><td>9</td></tr><tr><td>1</td><td>1.2</td><td>1.44</td></tr><tr><td>2</td><td>0.48</td><td>0.2304</td></tr><tr><td>3</td><td>0.192</td><td>0.036864</td></tr><tr><td>…</td><td>…</td><td>…</td></tr><tr><td>10</td><td>0.0003145728</td><td>约 9.90 × 10⁻⁸</td></tr>
 </tbody></table></div>
 <div class="model2" style="grid-template-columns:1fr"><strong>位置误差和函数值有什么区别？</strong><span>位置误差是离谷底的水平距离 |xₖ − 0|。第十步约为 0.000315。</span><span>函数值是当前位置的高度 xₖ²。距离每次变为原来的 40%，高度就变为原来的 0.4² = 16%。</span></div></section>`
}
function firstTask(){
 const lock=done(0)?'disabled':''
 return `<section class="panel gpanel rule2">
 <h3>必做 · 怎样一步步走向谷底？</h3>
 <p>刚才每次都走 1 个单位，只比较方向。现在选好了下坡方向，<strong>沿着这个方向走多远？</strong></p>
 <h4>① 确定方向</h4>
 <p>山坡的高度是 f(x, y) = x² + y²。分别对 x 和 y 求偏导，把两个方向的斜率写在一起，就得到梯度。</p>
 <div class="geq">∇f(x, y) = (2x, 2y)<br>∇f(2, 2) = (4, 4)</div>
 <p>在起点 P，梯度 (4, 4) 指向上升最快的方向。要沿最陡的方向下山，就取它的反方向 <strong>(−4, −4)</strong>。</p>
 <h4>② 确定走多远</h4>
 <p>用一个正数 h 来缩放负梯度，得到这一步的位移。这个数叫<strong>步长系数</strong>，在机器学习中也叫<strong>学习率</strong>。先取 h = 0.1。</p>
 <div class="geq">位移 = −0.1 × (4, 4) = (−0.4, −0.4)</div>
 <p>也就是说，横坐标和纵坐标各减少 0.4。实际走的直线距离是 h‖∇f‖，约为 0.57 个单位。</p>
 <h4>③ 计算新的位置</h4>
 <p>新位置等于原来的位置加上位移。</p>
 <div class="geq">(2, 2) + (−0.4, −0.4) = (1.6, 1.6)<br>f(1.6, 1.6) = 1.6² + 1.6² = 5.12</div>
 <figure style="margin:1em auto;max-width:500px">
 <svg viewBox="0 0 420 184" role="img" aria-label="水平位置局部放大图。从起点 (2, 2) 向左下方直走到 (1.6, 1.6)，两个坐标各减少 0.4。" style="display:block;width:100%;height:auto">
 <rect width="420" height="184" rx="14" fill="#f3f8f5"/>
 <g fill="none" stroke="#c6ded4" stroke-width="1.4"><circle cx="-260" cy="565" r="594"/><circle cx="-260" cy="565" r="742.46"/></g>
 <path d="M265 40H160V145" fill="none" stroke="#638a81" stroke-dasharray="5 4" stroke-width="1.5"/>
 <path d="M265 40L171 134" stroke="#bf501e" stroke-width="3.5"/><path d="M165 140L173 120L185 132Z" fill="#bf501e"/>
 <circle cx="265" cy="40" r="6" fill="#195748"/><circle cx="160" cy="145" r="6" fill="#bf501e"/>
 <g font-size="15" fill="#27594c"><text x="212" y="28" text-anchor="middle">向左 0.4</text><text x="150" y="95" text-anchor="end">向下 0.4</text>
 <text x="279" y="37" font-weight="600">起点 (2, 2)</text><text x="279" y="59">高度 8</text>
 <text x="177" y="144" fill="#a64016" font-weight="600">新位置 (1.6, 1.6)</text><text x="177" y="166" fill="#a64016">高度 5.12</text></g></svg>
 <figcaption style="text-align:center">只走了一步，高度就从 <strong>8</strong> 降到了 <strong>5.12</strong>。</figcaption></figure>
 <h4>④ 总结一般规律</h4>
 <p>到了新位置，重新计算梯度，再走一步。每次都用同一条规则，当前位置加上位移，就是下一步的位置。</p>
 <p>用 <b>x</b><sub>k</sub> 表示第 k 步的位置，∇f(<b>x</b><sub>k</sub>) 表示这里的梯度。把位移代入，就得到<strong>梯度下降法的迭代公式</strong>。</p>
 <div class="geq">Δ<b>x</b> = −h∇f(<b>x</b><sub>k</sub>)<br><b>x</b><sub>k+1</sub> = <b>x</b><sub>k</sub> + Δ<b>x</b> = <b>x</b><sub>k</sub> − h∇f(<b>x</b><sub>k</sub>)</div>
 <p>当 h 固定时，坡陡就走得远，坡缓就走得近。h 太大时，一步就可能跨过谷底。</p>
 <div class="practice2"><strong>自己算一步</strong>　仍从 (2, 2) 出发，把 h 改为 0.2。先选方向，再填新位置的横坐标。
 <div class="actions2"><label>方向 <select data-text="sign" ${lock}><option value="">请选择</option><option value="plus" ${d.sign==='plus'?'selected':''}>沿梯度</option><option value="minus" ${d.sign==='minus'?'selected':''}>沿负梯度</option></select></label>
 <label>新横坐标 x₁ <input type="text" inputmode="decimal" data-text="firstX" size="7" value="${e(d.firstX)}" ${lock}></label>
 </div></div></section>`
}
function valleyIntro(){
 // Oblique projection of z = x² + y². Each arrow follows the surface for a unit horizontal step.
 const project=(x,y)=>[210+44*x,182-14*y-5*(x*x+y*y)].map(v=>v.toFixed(2)).join(',')
 const curve=f=>Array.from({length:33},(_,k)=>project(...f(k/32))).join(' ')
 const lines=Array.from({length:13},(_,k)=>{
  const a=k*Math.PI/12
  return `<polyline points="${curve(t=>[4*t*Math.cos(a),4*t*Math.sin(a)])}"/>`
 }).join('')
 const contours=Array.from({length:8},(_,k)=>{
  const r=Math.sqrt(2*k+2)
  return `<path d="M${210-44*r} ${182-5*r*r}a${44*r} ${14*r} 0 0 1 ${88*r} 0" />`
 }).join('')
 const arrows=[45,135,225].map(deg=>{
  const a=deg*Math.PI/180
  return `<polyline points="${curve(t=>[2+t*Math.cos(a),2+t*Math.sin(a)])}" marker-end="url(#stepTip2)"/>`
 }).join('')
 return `<section class="panel gpanel valleyIntro2">
 <h2>为什么要学习梯度下降法？</h2>
 <p>怎样让模型预测得更准，让生产用料更少，或让设备的能量损失更低？这些都是<strong>优化问题</strong>。</p>
 <p><strong>梯度下降法（Gradient Descent）</strong>是常用的优化方法，也是训练神经网络的基础方法之一。它从一组初始参数出发，沿着函数值在当前位置下降最快的方向，一步步调整参数，寻找更小的函数值。</p>
 <p>方向怎么选？每一步走多远？什么时候停下来？让我们从一个简单的下山问题开始。</p>
 <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 28px;border-top:1px solid var(--line);margin-top:20px;padding-top:8px">
 <div style="flex:1 1 300px;min-width:0"><h2>怎样才能最快地下山？</h2>
 <p>假设你站在山坡上，想走到谷底。先只看第一步。如果每次在水平方向上走得一样远，往哪个方向走，高度下降得最多？</p>
 <h3>建立数学模型</h3>
 <p>把山谷想象成一只碗。用 (x, y) 表示水平位置，用 <strong>f(x, y) = x² + y²</strong> 表示这个位置的高度。</p>
 <p>谷底 O = (0, 0)，高度为 0。<br>起点 P = (2, 2)，高度为 2² + 2² = 8。</p></div>
 <figure style="flex:1 1 290px;min-width:0;margin:0;text-align:center">
 <svg role="img" aria-label="碗状山谷的三维示意图，橙色箭头从起点 P 沿三个方向出发，绿色圆点标出谷底 O" viewBox="0 0 420 244" style="max-width:500px;margin:0 auto">
 <defs><linearGradient id="valleyShade2" x2="0" y2="1"><stop stop-color="#9bc7ab"/><stop offset="1" stop-color="#f6f4cc"/></linearGradient>
 <marker id="stepTip2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#c75217"/></marker></defs>
 <rect width="420" height="244" rx="16" fill="#f5f8ef"/>
 <path d="M34 102A176 56 0 0 1 386 102Q210 262 34 102" fill="url(#valleyShade2)"/>
 <g fill="none" stroke="#33745b"><g opacity=".23">${lines}</g><g opacity=".58">${contours}</g>
 <path d="M34 102Q210 262 386 102" stroke-width="1.6"/>
 <path d="M34 102A176 56 0 0 0 386 102" stroke-dasharray="4 5" opacity=".5"/>
 <path d="M210 182V202M298 114L353 114" stroke-width="1.4"/></g>
 <g fill="none" stroke="#c75217" stroke-width="3.4" stroke-linejoin="round">${arrows}</g>
 <g stroke="white" stroke-width="2"><circle cx="298" cy="114" r="5.5" fill="#c75217"/><circle cx="210" cy="182" r="5.5" fill="#216451"/></g>
 <g font-size="16" font-weight="600" fill="#22533f"><text x="210" y="222" text-anchor="middle">谷底 O</text><text x="357" y="119">起点 P</text></g>
 </svg><figcaption style="font-size:14px;color:#52685c">三个方向都从同一个起点出发。</figcaption></figure></div></section>`
}
function aiStudy2(step){
 const tips=[
  "先猜一个方向，再让 AI 帮你把这个方向写成长度为 1 的向量。把它加到起点坐标上，算出的高度和图中读数一致吗？",
  "把前两步的位置告诉 AI，让它猜一猜相邻两次的位置有什么数量关系。先用这个规律预测第三步，再点击「走一步」验证。",
  "橙点为什么会越过横轴？可以和 AI 一起把更新公式拆成横、纵两个分量，看看哪一个坐标变了号，再对照轨迹。",
  "把你选的容差和最后几步的高度列给 AI，问它会在哪一步停下。若和页面相差一步，先核对起点有没有算进去。",
  "试着向 AI 挑战一个说法：“高度没变，位置就没变。”让它给出一个例子，再用页面上的步长系数检验。",
  "把四次实验的起点和终点交给 AI 整理成表。自己圈出只改变起点的两组对照，比较终点的位置和高度。",
  "选一个离直线较远的点，问 AI 怎样计算这个点的预测误差。训练一次后自己再算一遍，它和整体误差的变化方向相同吗？",
  '<div class="ai-use-notice"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实填写 AI 使用情况，未使用时次数填 0。</div>'
]
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8">${step===tips.length-1?tips[step]:'<span>'+tips[step]+'</span>'}<button type="button" data-aid="ask" class="aid-btn">使用本节提示提问 ↗</button></div>`
}
const fitTargets=[-3,-1,1,2,6]
const fitNum=v=>String(+v.toFixed(5)).replace('-','−')
function fitGraphics(rows){
 const [k,w,b,loss]=rows.at(-1)
 const line=(x1,y1,x2,y2,color='#9bb4aa',width=1)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"/>`
 const dot=(x,y,c,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.5"/>`
 const text=(x,y,t,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="13" fill="#264d43">${t}</text>`
 const poly=(pts,color,width=1)=>`<polyline points="${pts.join(' ')}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round"/>`
 const box=(label,g)=>`<figure style="min-width:0;margin:0;background:#f3f8f5;border-radius:14px;padding:10px 4px;text-align:center"><figcaption><strong>${label}</strong></figcaption><svg style="display:block;width:100%;height:auto" viewBox="0 0 360 228" role="img" aria-label="${label}，第 ${k} 次训练，w 为 ${fitNum(w)}，b 为 ${fitNum(b)}，均方误差为 ${fitNum(loss)}">${g}</svg></figure>`
 const X=x=>186+71*x,Y=y=>120-y*10
 let fit=line(29,Y(0),346,Y(0))+line(X(0),14,X(0),205)+text(347,114,'x')+text(197,17,'y')
 for(const v of [-6,-3,3,6,9])fit+=line(35,Y(v),335,Y(v),'#dbe7e2')+text(26,Y(v)+4,v,'end')
 fit+=line(X(-2),Y(b-2*w),X(2),Y(b+2*w),'#bf501e',2.7)
 fitTargets.forEach((v,j)=>{
  const x=j-2,y=w*x+b
  fit+=line(X(x),Y(v),X(x),Y(y),'#c58750',1.8)+dot(X(x),Y(v),'#14594a',5)+text(X(x),220,x)
 })
 const project=(u,v,z)=>[180+45*(u-2.1)+20*(v-1),173+9*(u-2.1)-14*(v-1)-5.6*(z-.38)]
 const point=(r,t)=>project(2.1+r*Math.cos(t)/Math.SQRT2,1+r*Math.sin(t),.38+r*r).map(n=>+n.toFixed(1))
 const seq=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
 const ring=r=>seq(65,j=>point(r,j*Math.PI/32))
 let surface='<polygon fill="#dceee7" points="'+ring(4.2).join(' ')+'"/>'
 for(let j=1;j<=9;j++)surface+=poly(ring(j*4.2/9),'#79a99b',.85)
 for(let j=0;j<12;j++)surface+=poly(seq(20,n=>point(n*4.2/19,j*Math.PI/6)),'#79a99b',.85)
 const path=rows.map(([,u,v,z])=>project(u,v,z))
 surface+=line(180,173,305,198)+line(180,173,230,138)+text(316,202,'w')+text(241,137,'b')+text(16,18,'L','start')
 surface+=poly(path,'#b74b14',2.8)+dot(180,173,'#174f42',6)+dot(...path[0],'#926e49',4)+dot(...path.at(-1),'#cd5318',5)
 const high=Math.max(1,Math.ceil(rows[0][3])),U=n=>43+n*7.45,V=z=>191-156*z/high
 let curve=line(43,24,43,191)+line(43,191,344,191)+text(33,39,high,'end')+text(33,195,0,'end')+text(340,17,'MSE','end')
 for(const n of [0,10,20,30,40])curve+=text(U(n),211,n)
 curve+=text(196,226,'训练次数')+line(43,V(.38),342,V(.38),'#94b9ad',1.5)
 curve+=poly(rows.map(([n,,,z])=>[U(n),V(z)]),'#206e5b',2.8)+dot(U(k),V(loss),'#cd5318',5)
 return box('① 数据点与拟合直线',fit)+box('② 参数在损失曲面上的位置',surface)+box('③ 均方误差的变化',curve)
}
function fitScript(f){
 if(f!=='regression')return scripts[f]
 const p=d.params[6]
 return scripts[f].replace('K = 40; h = 0.2; p = [0;0];', 'K = '+(p.n||40)+'; h = '+(p.lr??.2)+'; p = ['+(p.w0??0)+';'+(p.b0??0)+'];')
}
function fitLesson(p,art,msg){
 const [,w,b]=calc(6,p).at(-1)
 const slider=(key,label,v,min,max)=>`<label class="slide2">${label}<input type="range" min="${min}" max="${max}" step="0.01" value="${v}" data-fit="${key}"><output>${fitNum(v)}</output></label>`
 return `<section class="panel gpanel"><h2>人工智能是怎样学习的？</h2>
 <p>对于给定的训练数据，每一组模型参数都对应一个损失函数值，它反映了模型预测结果与真实数据之间的差距。</p>
 <p>如果把模型参数看作山谷中的位置，把损失函数值看作该位置的高度，那么，训练模型的过程就可以理解为不断调整参数，寻找损失函数值更小的位置。</p>
 <h3>让计算机学习一条直线</h3>
 <p>假设我们测得了五组数据。给出一个新的 x，怎样预测对应的 y？先试着用一条直线描述它们的关系。</p>
 <div class="scroll2"><table><tbody><tr><th>输入 x</th><td>−2</td><td>−1</td><td>0</td><td>1</td><td>2</td></tr><tr><th>实测 y</th><td>−3</td><td>−1</td><td>1</td><td>2</td><td>6</td></tr></tbody></table></div>
 <div class="geq">预测值　ŷ = wx + b</div>
 <p>这叫作<strong>线性回归</strong>。要学习的两个参数是斜率 w 和截距 b。改变 w，直线会转动。改变 b，直线会上下平移。</p></section>
 <section class="panel gpanel explore2"><h2>先自己调一调，再让计算机接着学</h2>
 <p>拖动滑块，让橙线尽量贴近五个绿点。图中的竖线表示各点的预测偏差。把这些偏差分别平方再取平均，就得到这次训练的损失函数值，叫作<strong>均方误差（MSE）</strong>。</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,275px),1fr));gap:8px 28px" id="fitSliders">${slider('w','斜率 w',w,-.5,3.5)}${slider('b','截距 b',b,-1,3)}</div>
 <div id="art2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,247px),1fr));gap:12px;margin:14px 0">${art}</div>
 <div class="read2" aria-live="polite">${msg}</div>
 <div class="gbar" id="controls2" style="margin-top:14px">${btn('fitOnce','训练一次')}${btn('fitAuto',p.n>=40?'重播训练':p.n?'继续训练':'自动训练',true)}${btn('fitEnd','训练到 40 次')}${btn('fitZero','重新开始')}</div>
 <p class="explain2">每训练一次，就沿损失函数的负梯度更新一次 w 和 b。自动训练最多进行 40 次，可随时暂停。拖动任一滑块会把这条直线设为新的训练起点。“重新开始”将两个参数归零，学习率设为 0.08。</p>
 <div id="progress2" aria-live="polite">${progress(6)}</div>${aiStudy2(6)}
 </section>
 <section class="panel gpanel rule2"><h3>为什么初始损失是 10.2？</h3>
 <p>当 w = 0、b = 0 时，五个预测值都是 0。第一个点的真实值是 −3，预测偏差为 0 − (−3) = 3，平方后是 9。</p>
 <div class="geq">L(0, 0) = (9 + 1 + 1 + 4 + 36) / 5 = 10.2</div>
 <h3>我们又回到了熟悉的山谷</h3>
 <p>把五个点的预测偏差写成 wxᵢ + b − yᵢ，再算均方误差，就得到关于 w 和 b 的二元函数。</p>
 <div class="geq">L(w, b) = ⅕ ∑<sub>i=1</sub><sup>5</sup> (wxᵢ + b − yᵢ)²<br>　　　 = 2(w − 2.1)² + (b − 1)² + 0.38</div>
 <p>还记得第三环节的椭圆谷吗？这里的谷底在 (2.1, 1)，最低高度是 0.38。看第二幅图，橙点表示当前参数，深绿色点表示谷底。第三幅图记录每次更新后的高度。</p>
 <p><strong>想一想</strong>　橙点走到谷底时，第一幅图里的直线能穿过全部五个点吗？</p>
 <h3>从两个参数到神经网络</h3>
 <p>神经网络可能有数百万个参数。用梯度下降法训练时，基本步骤仍然相同。先做预测，计算损失，再求梯度、更新参数，重复这个过程。和第六环节一样，损失降下来并不保证找到了全局最低点。</p></section>`
}
function fitMath(){
 return `<p>分别对 w 和 b 求偏导，得到 ∂L/∂w = 4(w − 2.1)，∂L/∂b = 2(b − 1)。每次用同一组旧参数计算这两个量。</p>
 <div class="geq">wₖ₊₁ = wₖ − h × 4(wₖ − 2.1)<br>bₖ₊₁ = bₖ − h × 2(bₖ − 1)</div>
 <p>点击「重新开始」，从 (0, 0) 出发，取学习率 h = 0.08。先算一次，再点「训练一次」核对。</p>
 <div class="geq">w₁ = 0 − 0.08 × (−8.4) = 0.672<br>b₁ = 0 − 0.08 × (−2) = 0.16</div>
 <p>第一次更新后，直线变成 ŷ = 0.672x + 0.16。把新参数代回损失函数，看看高度降低了多少。</p>`
}
function body(){
 if(i===7)return summary()
 const [q,intro,,hint,,files]=lessons[i],p=d.params[i]
 const [art,msg,data]=update(p)
 return `${i===6?fitLesson(p,art,msg):`${i===0?valleyIntro():i===1?sliceIntro():i===2?terrainIntro():i===5?wellsIntro():""}<section class="panel gpanel explore2"><h2>${i===5&&p.mode!==3?'梯度下降法对不同目标函数是否适用？':q}</h2><p>${i===5&&p.mode!==3?'比较第一步和终点，看看每个坐标最后接近哪个数。':intro}</p>${aiStudy2(i)}<div id="basics2">${basics(i,p)}</div><div id="progress2" aria-live="polite">${progress(i)}</div><div class="scene2"><div><div id="art2">${art}</div>${i===0?'<p class="explain2" style="text-align:center">同一条等高线上的各点高度相同。</p>':''}</div><div><div id="controls2">${controls(p)}</div><div class="read2" aria-live="polite">${msg}</div><p class="explain2">${i===5&&p.mode!==3?'每条线代表一个坐标。试着找出各自靠近的数。':hint}</p><button class="text-button" data-lab="reset">↺　恢复初始设置</button></div></div></section>
 ${i===0?firstTask():i===1?scalarRule():i===2?terrainRule():i===3||i===4?demoRule(i):i===5?wellLesson():""}` }<section class="panel gpanel deeper2"><div class="note2"><div id="choices2">${choices(i)}</div>
 ${d.legacy?.[i]?'<details><summary>查看旧版回答（仅供参考）</summary><p>'+e(d.legacy[i])+'</p></details>':''}
 ${field('note','个人观察（选填）','记录实验现象（选填）。')}<div id="review2" role="status" aria-live="polite">${reviewSlot(i)}</div><div id="noteActions2">${noteActions()}</div></div><details><summary>${i===0?"选做 · 用方向导数解释下降方向" :i===1?"选做 · 能否直接算出第十步的位置？":i===2?"选做 · 为什么下降轨迹会来回摆动？":i===3?"选做 · 还有哪些停止准则？":i===4?"选做 · 怎样确定步长的取值范围？":i===5?"选做 · 怎样求出这两个偏导数？":i===6?"选做 · 计算机怎样调整两个参数？":"挑战 · 为什么会这样？（选做）"}</summary><div id="moreMath2">${moreMath(i,p)}</div></details>
 <details><summary>查看逐步数据与下载</summary><div id="data2">${data}</div></details>${i?programs(files):''}
 ${i===2?'<p class="geq"><strong>想一想</strong>　两条路线都越来越接近谷底。计算机怎样判断已经足够接近，可以停止计算了呢？</p>':''}
 </section>`
}

function directionMath(){return `<h3>先算出脚下的梯度</h3>
 <p>固定 y，沿 x 轴求偏导，得到 ∂f/∂x = 2x。同理，∂f/∂y = 2y。把两个偏导数组成列向量，就得到梯度。</p>
 <div class="geq">∇f(x, y) = (2x, 2y)ᵀ<br>∇f(P) = (2 × 2, 2 × 2)ᵀ = (4, 4)ᵀ</div>
 <p>两个 4 分别表示在 P 点沿 x 轴和 y 轴正方向的瞬时变化率。</p>
 <h3>用一个角度描述行进方向</h3>
 <p>从 x 轴正方向逆时针转过 θ 角。长度为 1 的方向向量在两个坐标轴上的分量分别是 cos θ 和 sin θ。</p>
 <div class="geq">u = (cos θ, sin θ)ᵀ<br>‖u‖² = cos² θ + sin² θ = 1</div>
 <p>沿 u 走距离 s，横坐标增加 s cos θ，纵坐标增加 s sin θ。这样就能在相同步长下比较各个方向。</p>
 <h3>从高度变化推导方向导数</h3>
 <p>把新坐标代入目标函数，展开两个平方项。</p>
 <div class="geq">f(P + su)<br>＝ (2 + s cos θ)² + (2 + s sin θ)²<br>＝ 8 + 4s cos θ + 4s sin θ + s²</div>
 <p>减去起点高度 8，再除以 s，就得到这段路上每单位距离的平均高度变化。</p>
 <div class="geq"><span class="frac2"><span>f(P + su) − f(P)</span><span>s</span></span> = 4 cos θ + 4 sin θ + s</div>
 <p>令 s 趋近于 0，最后一项消失。剩下的瞬时变化率就是方向导数，恰好等于梯度与单位方向向量的点积。</p>
 <div class="geq">D<sub>u</sub>f(P) = 4 cos θ + 4 sin θ<br>＝ (4, 4) · (cos θ, sin θ)<br>＝ ∇f(P) · u</div>
 <details><summary>换成其他可微函数，为什么仍然成立？</summary>
 <p>一阶泰勒展开给出 f(P + su) = f(P) + s∇f(P) · u + o(s)。其中余项 o(s) 除以 s 后趋于 0。因此对任意可微函数，都有</p>
 <div class="geq">D<sub>u</sub>f(P) = lim<sub>s→0</sub> <span class="frac2"><span>f(P + su) − f(P)</span><span>s</span></span><br>＝ ∇f(P) · u</div></details>
<p>利用余弦差角公式，把两个三角函数合并。</p>
 <div class="geq">D<sub>u</sub>f(P) = 4√2 cos(θ − 45°)</div>
 <p>45° 时上升最快。135° 时方向导数为 0，但沿切线走距离 s，高度仍会增加 s²。225° 时方向导数最小，为 −4√2。</p>
 <p>此时 u = (−1/√2, −1/√2)ᵀ，恰好与梯度反向。一般地，在梯度非零处，最速下降的单位方向为</p>
 <div class="geq">u<sub>min</sub> = −∇f(P) / ‖∇f(P)‖</div>
 `}
export function lab2(step){
 i=Math.max(0,ids.indexOf(step))
 return `<div class="course-page page-enter gr4" id="lab2"><div class="course-heading"><div><a class="back-link" href="#/home">${icon('back',15)}实验总览</a>
 <button type="button" class="text-button restart2" data-lab="restart" aria-haspopup="dialog">重新开始实验</button>
 <dialog id="restart2" aria-labelledby="restartTitle2" aria-describedby="restartDesc2">
  <h2 id="restartTitle2">重新开始实验二？</h2>
  <p id="restartDesc2">将清空本浏览器中实验二的操作记录、答案、批阅、个人观察、程序草稿和已保存的本地报告，回到第一关。此操作无法撤销，其他实验不受影响。</p>
  <div class="actions2">${btn('cancel-restart','取消')}${btn('confirm-restart','清空记录并重新开始',true)}</div>
  <div role="alert"></div>
 </dialog><div class="course-title-row"><span class="experiment-pill">实验二</span><span class="course-category">向量分析 · MATLAB</span></div><h1>梯度下降法</h1><p>完成各环节的计算与答题，核对反馈后点击「确认完成」。个人观察、编程和详细推导选做。</p></div><div class="course-progress"><div class="progress-text"><span>必做环节</span><strong><b id="num2">${count()}</b><small> / 6 已完成</small></strong></div><div class="progress-track"><span id="bar2" style="width:${count()/6*100}%"></span></div><span class="progress-caption">首步计算计入环节一</span></div></div>
 <nav class="chapter-nav" aria-label="实验学习步骤">${titles.map((t,j)=>`<a href="${url(j)}" class="chapter ${j===i?'current':''} ${done(j)?'done':''}" ${j===i?'aria-current="step"':''}>${j<6?'<span>'+(done(j)?'✓':'0'+(j+1))+'</span>':''}${t}</a>`).join('')}</nav>
 <div class="course-content">${body()}</div><div class="stage-navigation">${i===5?`<a class="btn btn-secondary" href="${url(6)}">选做 · AI 训练</a>`:''}${i?`<a class="back-link" href="${url(i===7?5:i-1)}">${icon('back',16)}${titles[i===7?5:i-1]}</a>`:'<span></span>'}<a class="next-step" href="${i===7?'#/home':url(i===5?7:i+1)}"><span><small>下一步</small>${i===5?'查看实验报告':titles[i+1]||'回到实验总览'}</span>${icon('arrow',20)}</a></div></div>`
}
export function bind2(toast){
 const root=document.querySelector('#lab2'),q=s=>root.querySelector(s)
 const save=(next=d)=>{
   const updated={...next,saved:Date.now(),last:i}
   try{localStorage.setItem(key,JSON.stringify(updated))}
   catch{
     const msg='本机保存失败，请先下载草稿备份。'
     if(q('#save2'))q('#save2').textContent=msg
     toast(msg);return false
   }
   d=updated
   updateStamp()
   if(q('#save2'))q('#save2').textContent='已保存到本机'
   return true
 }
 const refreshNote=()=>{
   q('#num2').textContent=count();q('#bar2').style.width=count()/6*100+'%'
   q('.current').classList.toggle('done',done(i))
   if(i<6)q('.current span').textContent=done(i)?'✓':'0'+(i+1)
   const box=q('[data-text="note"]')
   box.readOnly=done(i)
   if(i===0)q('.rule2').outerHTML=firstTask()
   q('#review2').innerHTML=reviewSlot(i)
   q('#noteActions2').innerHTML=noteActions()
   q('#choices2').innerHTML=choices(i)
   if(!done(i))q('input[name="verdict2"]').focus()
 }
 const showReport=()=>{
   const pre=q('#report2')
   pre.textContent=current()?finalText():heading+' · 草稿\n\n'+report()
   pre.hidden=false;pre.focus({preventScroll:true});pre.scrollIntoView({block:'nearest'})
 }
 const nav=q('.chapter-nav'),active=q('.current')
 nav.scrollLeft=active.offsetLeft-nav.offsetLeft-(nav.clientWidth-active.clientWidth)/2
 function updateStamp(){
   const stamp=document.querySelector('[data-save-time]')
   if(stamp)stamp.textContent=d.saved?'实验二 · '+new Date(d.saved).toLocaleString():'实验二 · 尚未保存'
 }
 updateStamp()
 let wellClock=0,wellStep=0,wellMulti=false
 const stopWell=()=>{
  if(wellClock&&!wellMulti&&root.isConnected&&i===5){
   const p=d.params[5],rows=calc(5,p)
   if(p.mode===3){q('#art2').innerHTML=wellMap(p.tilt,[rows],rows.length-1);q('.read2').textContent=info(5,p,rows)}
  }
  clearInterval(wellClock);wellClock=0
  const b=q('[data-lab="wellRun"]'),m=q('[data-lab="multiRun"]')
  if(b)b.textContent='播放下降动画'
  if(m)m.textContent='多起点实验'
 }
 function runWell(multi){
  const repeat=wellClock&&multi===wellMulti
  stopWell()
  if(repeat)return
  wellMulti=multi
  const p={...d.params[5],n:200},rows=calc(5,p)
  const end=multi?Math.max(...wellStarts.map(x=>calc(5,{...p,mode:3,tilt:.2},x).length-1)):rows.length-1
  const button=q(multi?'[data-lab="multiRun"]':'[data-lab="wellRun"]')
  button.textContent='停止动画'
  wellStep=0
  function tick(){
   if(!root.isConnected||i!==5){clearInterval(wellClock);return}
   if(multi)q('#multiWell').innerHTML=multiView(wellStep)
   else{
    q('#art2').innerHTML=wellMap(p.tilt,[rows],wellStep)
    q('.read2').textContent=info(5,p,[rows[wellStep]])
   }
   if(wellStep===end){
    stopWell()
    if(!multi){d.params[5].n=200;redraw()}
   }else wellStep=Math.min(end,wellStep+(wellStep<12?1:wellStep<25?3:10))
  }
  wellClock=setInterval(tick,300);tick()
 }
 let fitClock=0
 function stopFit(){
  clearInterval(fitClock);fitClock=0
  const button=q('[data-lab="fitAuto"]')
  if(button)button.textContent=d.params[6].n>=40?'重播训练':d.params[6].n?'继续训练':'自动训练'
 }
 function renderFit(){
  const p=d.params[6],[art,msg,data]=update(p),[,w,b]=calc(6,p).at(-1)
  q('#art2').innerHTML=art;q('.read2').textContent=msg;q('#data2').innerHTML=data
  for(const input of q('#fitSliders').querySelectorAll('input')){
   const value=input.dataset.fit==='w'?w:b
   input.value=value;input.nextElementSibling.textContent=fitNum(value)
  }
  q('[data-lab="fitOnce"]').disabled=p.n>=40
  const ref=q('#fitCode')
  if(ref)ref.textContent=fitScript('regression')
  if(!done(6)&&!root.hasAttribute?.('data-submitted')){
   if(p.n>0)d.tasks[6].seen[0]={...p}
   else{
    delete d.tasks[6].seen[0]
    d.tasks[6].grade=null
    q('#review2').innerHTML=''
   }
   q('#progress2').innerHTML=progress(6);q('#noteActions2').innerHTML=noteActions()
  }
  if(p.n>=40||!fitClock)stopFit()
  save()
 }
 function fitAction(id){
  const p=d.params[6]
  if(id==='fitAuto'){
   if(fitClock){stopFit();return}
   if(p.n>=40)p.n=0
   q('[data-lab="fitAuto"]').textContent='暂停'
   fitClock=setInterval(()=>{
    if(!root.isConnected||i!==6){clearInterval(fitClock);return}
    p.n=Math.min(p.n+1,40);renderFit()
   },440)
   renderFit();return
  }
  stopFit()
  if(id==='fitZero')d.params[6]=initial(6)
  else p.n=id==='fitEnd'?40:Math.min(p.n+1,40)
  renderFit()
 }
 if(i===6)q('[data-lab="fitOnce"]').disabled=d.params[6].n>=40
 const section=i
 let frame=0,timer=0
 const demo=section===3||section===4
 const frameRows=()=>calc(section,d.params[section])
 if(demo&&viewed2(section,d.params[section]))frame=frameRows().length-1
 function pauseDemo(){
  clearInterval(timer);timer=0
  const b=q('[data-lab="movie"]')
  if(b)b.textContent=frame&&frame<frameRows().length-1?'继续播放':'播放动画'
 }
 function paintDemo(n){
  const rows=frameRows()
  frame=Math.min(n,rows.length-1)
  const [graph,text]=demo2(section,d.params[section],rows,frame)
  q('#art2').innerHTML=graph
  q('.read2').textContent=text
  if(frame===rows.length-1||!timer)pauseDemo()
 }
 function playDemo(){
  if(timer){pauseDemo();return}
  if(frame>=frameRows().length-1)paintDemo(0)
  q('[data-lab="movie"]').textContent='暂停'
  timer=setInterval(()=>{
   if(!root.isConnected||section!==i){clearInterval(timer);timer=0;return}
   paintDemo(frame+1)
  },section===3?430:670)
 }
 const redraw=(slider=null)=>{
   if(i===5)stopWell()
   if(demo)pauseDemo()
   const p=d.params[i],[art,msg,data]=update(p)
   q('#basics2').innerHTML=basics(i,p)
   if(i===5){
    q('#moreMath2').innerHTML=moreMath(i,p)
    q('.explore2 h2').textContent=p.mode===3?lessons[5][0]:'梯度下降法对不同目标函数是否适用？'
    q('.explore2 > p').textContent=p.mode===3?lessons[5][1]:'比较第一步和终点，看看每个坐标最后接近哪个数。'
   }
   if(i===5)q('.explain2').textContent=p.mode===3?lessons[5][3]:'每条线代表一个坐标。试着找出各自靠近的数。'
   q('#art2').innerHTML=art;q('.read2').textContent=msg;q('#data2').innerHTML=data
   if(slider){
    slider.nextElementSibling.textContent=slider.value+(i===0?'°':'')
    q('#controls2').querySelectorAll('[data-lab]').forEach(b=>{
     const [key,value]=b.dataset.lab.split('=')
     if(key!==slider.dataset.param)return
     if(key==='n'&&[1,2,6].includes(i))return
     b.className='btn btn-'+(+value===p[key]?'primary':'secondary')
    })
   }else q('#controls2').innerHTML=controls(p)
   if(!done(i)&&!root.hasAttribute?.('data-submitted')){
    if(slider!==false)track(i,p)
    q('#progress2').innerHTML=progress(i)
    q('#noteActions2').innerHTML=noteActions()
   }
   if(i===5)q('#wellResults').innerHTML=wellTable()
   if(demo){
    q('.rule2').outerHTML=demoRule(i)
    paintDemo(slider===false?0:frameRows().length-1)
   }
   save()
 }
 root.oninput=({target:t})=>{
   if(i===6&&t.dataset.fit){
    stopFit()
    const [,w,b]=calc(6,d.params[6]).at(-1)
    d.params[6]={...initial(6),w0:t.dataset.fit==='w'?+t.value:w,b0:t.dataset.fit==='b'?+t.value:b}
    renderFit();return
   }
   const {param,text}=t.dataset
   if(param){d.params[i][param]=+t.value;redraw(t);return}
   if(root.hasAttribute?.('data-submitted'))return
   const pick=t.name==='verdict2'
   if(pick||text==='sign'||text==='firstX'){
    if(done(i))return
    if(pick)d.tasks[i].pick=Number(t.value)
    else d[text]=t.value
    d.tasks[i].grade=null
    q('#review2').innerHTML=''
    q('#noteActions2').innerHTML=noteActions()
   }else if(text==='note'){
    if(done(i))return
    d.notes[i]=t.value
   }else if(text)d[text]=t.value
   else return
   save()
   const issue=text && fieldIssue(text,t.value,i)
   if(issue){toast(issue);if(q('#save2'))q('#save2').textContent=issue}
   if(i===7){
     const confirm=q('.course-link input[type=checkbox]')
     if(confirm)confirm.checked=false
     q('#final2').innerHTML=finalActions();q('#report2').hidden=true}
 }
 root.onchange=({target:t})=>{
  if(t.dataset.param==='n'&&i!==5){
   q('#controls2').innerHTML=controls(d.params[i]);q('[data-param=n]').focus({preventScroll:true})
  }
 }
 root.onclick=ev=>{
  const id=ev.target.closest('[data-lab]')?.dataset.lab
  if(!id)return
  if(i===6&&['fitAuto','fitZero','fitEnd','fitOnce'].includes(id)){fitAction(id);return}
  if(i===6&&fitClock)stopFit()
  if(root.hasAttribute?.('data-submitted')&&['edit','grade','finish'].includes(id))return
  if(demo&&['movie','frame','endFrame','rewind'].includes(id)){
   if(!viewed2(i,d.params[i])&&!done(i)&&!root.hasAttribute?.('data-submitted')&&id!=='rewind'){
    track(i,d.params[i]);save()
    q('#progress2').innerHTML=progress(i);q('#noteActions2').innerHTML=noteActions()
    q('.rule2').outerHTML=demoRule(i)
   }
   if(id==='movie')playDemo()
   else{
    pauseDemo()
    const end=frameRows().length-1
    paintDemo(id==='rewind'?0:id==='endFrame'?end:frame>=end?1:frame+1)
   }
   return
  }
  if(i===5){
   if(id==='wellRun'||id==='multiRun'){runWell(id==='multiRun');return}
   if(id==='multiEnd'||id==='multiReset'){stopWell();q('#multiWell').innerHTML=multiView(id==='multiEnd'?200:0);return}
   if(id==='restart')stopWell()
  }
  if(id==='restart'){
   const dialog=q('#restart2')
   dialog.showModal()
   q('[data-lab="cancel-restart"]').focus()
   return
  }
  if(id==='cancel-restart'){q('#restart2').close();return}
  if(id==='confirm-restart'&&q('#restart2').open){
   try{
    // Remove the legacy copy first so it cannot repopulate the new draft.
    localStorage.removeItem(oldKey);bridge.reset(2);
    localStorage.removeItem(key)
   }catch{
    q('#restart2 [role="alert"]').textContent='无法清空记录，请检查浏览器的本地存储权限。'
    return
   }
   q('#restart2').close()
   d=emptyLab2()
   if(location.hash!==url(0))location.replace(url(0))
   else{
    root.outerHTML=lab2('intro')
    bind2(toast)
    window.scrollTo(0,0)
   }
   toast('实验二已重新开始')
   return
  }
  if(id==='grade'&&!done(i)&&ready(i)){
   const t=d.tasks[i]
   if(i===0&&(!d.sign||!d.firstX.trim())){
    q('#save2').textContent='请先选择方向并填写新横坐标。'
    q(d.sign?'[data-text="firstX"]':'[data-text="sign"]').focus()
    return
   }
   if(t.pick===null){
    q('#save2').textContent='请选择一个答案。'
    q('input[name="verdict2"]').focus()
    return
   }
   const first=i!==0||firstOK()
   const grade={pick:t.pick,first,sign:d.sign,ok:first&&t.pick===keys2[i].right}
   const next=d.tasks.slice()
   next[i]={...t,grade}
   if(save({...d,tasks:next})){
    q('#review2').innerHTML=reviewSlot(i)
    q('#noteActions2').innerHTML=noteActions()
    q('#review2').scrollIntoView({block:'nearest'})
   }
   return
  }
  if(id==='finish'&&!done(i)&&passed(i)){
   const issue=fieldIssue('note',d.notes[i],i)
   if(issue){q('#save2').textContent=issue;toast(issue);return}
   const confirmed=d.confirmed.slice()
   confirmed[i]={checked:true,answer:solution(i),seen:{...d.tasks[i].seen},time:Date.now()}
   if(save({...d,confirmed})){refreshNote();toast('本环节已完成，已保存在本机')}
   return
  }
  if(id==='edit'&&done(i)){
   const confirmed=d.confirmed.slice(),next=d.tasks.slice()
   confirmed[i]=null
   next[i]={...next[i],grade:null}
   if(i===6)next[i].seen=d.params[6].n>0?{0:{...d.params[6]}}:{}
   if(save({...d,confirmed,tasks:next}))refreshNote()
   return
  }
  if(id==='preview'){showReport();return}
  if(id==='submit'&&count()===6&&!current()){
   const issue=reportIssue()
   if(issue){toast(issue);return}
   const final={body:report(),time:Date.now()}
   if(save({...d,final})){
    q('#final2').innerHTML=finalActions()
    if(!q('#report2').hidden)q('#report2').textContent=finalText()
    toast('报告已保存到本机')
   }
   return
  }
  if(id==='advance'){d.params[i].n=Math.min(i===6?40:i===2?7:10,d.params[i].n+1);redraw();q('[data-lab=advance]')?.focus({preventScroll:true})}
  if(id.includes('=')){
   const [k,v]=id.split('=')
   d.params[i][k]=+v;redraw()
   if(demo&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)playDemo()
   q('[data-lab="'+id+'"]')?.focus({preventScroll:true})
  }
  if(id==='reset'){d.params[i]=initial(i);redraw(false)}
  if(id==='csv')dl('lab2_'+ids[i]+'.csv',cols(i,d.params[i])+'\n'+calc(i,d.params[i]).map(r=>r.join(',')).join('\n'),'text/csv')
  if(id.startsWith('file:'))dl(id.slice(5)+'.m',fitScript(id.slice(5)))
  if(id==='code'||id==='extra')dl(id==='code'?'lab2.m':'lab2_extra.m',d[id])
  if(id==='report'||id==='previous'){
   const submitted=id==='previous'||current()
   dl('实验二-实验报告'+(submitted?'':'-草稿')+'.txt','\uFEFF'+(submitted?finalText():heading+' · 草稿\n\n'+report()))
  }
 }
}

bridge.readers[2]=(full=true)=>!full?{i,key}:({i,key,d,ready:count()===6,report:report(),issue:reportIssue()});
