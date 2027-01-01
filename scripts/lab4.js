const bridge=globalThis.courseAPI;
const localStorage=bridge.store;
import {samples as data, checks} from './gratingData.js?v=pdl4-1';
import {escapeHTML as e, downloadFile as dl} from './utils.js';
import {icon} from './visuals.js';
const ids=['intro','data','a','b','c','d','summary'], titles=['认识光通信','搭建光栅','性能评价与分析','单参数优化','AI 辅助联合优化','设计验证与分析','实验报告']
const questions=[
['一根光纤，怎样把多路信号分开？','光栅在接收端起什么作用？',['放大所有信号','把不同波长的光分向不同通道','让所有光沿同一方向传播'],1,'不同波长的光经光栅后沿不同方向传播，接收器分别收集。'],
['哪些尺寸可以改变？','其他参数不变时，底角接近 90°，横截面更接近什么形状？',['矩形','三角形','圆形'],0,'侧壁逐渐竖直，顶宽接近底宽。'],
['平均效率高，就一定合格吗？','初始结构的平均效率超过 90%，能否通过基本验收？',['可以，平均值已足够','可以，只要一种偏振合格','不能，每个工况的两种效率和 PDL 都要达标'],2,'初始结构有低效率区域，最大 PDL 也超过 0.15 dB。'],
['中间层越高，效率就越高吗？','平均效率最高和最大 PDL 最小出现在同一高度吗？',['相同','不同'],1,'平均效率在 1205 nm 最高，最大 PDL 在 1130 nm 最小。'],
['怎样把设计要求说给 AI？','每个参数取 20 个值，五个参数共有多少种组合（暂不排除无效结构）？',['100','100 000','3 200 000'],2,'五个选择相互独立，20 的五次方是 320 万。搜索算法可以减少试算次数。'],
['换一组更密的工况，还能达标吗？','9 个工况都合格，可以直接认定设计通过吗？',['不可以，采样点之间仍可能超限','可以，已覆盖两端'],0,'需要固定尺寸，在更密的独立网格上重新计算。有限个点也不能保证连续范围的每一点。']]
const key='mojing.grating.design.v2',start=[790,180,1100,220,82.7],labels=['底宽 w','底层 h₁','中层 h₂','顶层 h₃','底角 β'],limits=[[500,1000],[50,500],[600,1800],[50,500],[75,90]]
const modes={A:'均衡设计',B:'效率优先',C:'偏振一致性优先'},colors=['#116960','#bf602c','#5058a0','#aa4169']
const prompt='请帮我设计用于波分解复用的三层梯形透射光栅。空气侧入射，周期 1064 nm，半无限 SiO₂ 基底，脊从下到上为 SiO₂、TiO₂、SiO₂。波长 1525–1570 nm，入射角 47°–55°，独立组合。调整底宽、三层高度与底角，顶宽至少 100 nm。每个工况下 TE 和 TM 正一级透射效率均 ≥ 90%，PDL = 10 |log₁₀(ηTE/ηTM)| ≤ 0.15 dB。进阶挑战为两者均 ≥ 95%，PDL ≤ 0.05 dB。请建议搜索策略和独立验证方案，说明如何检查达标率是否为 100%，区分推测与计算结果。'
let d={x:[...start],wave:1547.5,h:1100,trials:[],weight:'A',prompt,ai:'',answer:[],done:[],note:'',last:0}
try{Object.assign(d,JSON.parse(localStorage.getItem(key)))}catch{}
if(!d.pdlVersion){
 if(d.prompt==="请帮我设计用于光通信的三层梯形透射光栅。空气侧入射，周期 1064 nm，半无限 SiO₂ 基底，脊从下到上为 SiO₂、TiO₂、SiO₂。波长 1525–1570 nm，角度 47°–55°，独立组合。调整底宽、三层高度与底角，使 TE 和 TM 正一级最低透射效率都达到 90%，最大偏振差不超过 3 个百分点。请建议搜索策略，说明如何验证，并区分推测和计算结果。")d.prompt=prompt
 // Keep historical dimensions, answers and dense raw efficiencies, never reinterpret old absolute differences as dB.
 if(d.run){d.legacyRun=true;d.previousSource=d.source;d.source='旧版方案'}
 if(d.trial){d.legacyTrial=d.trial;delete d.trial}
 d.pdlVersion=1
}
if(d.prompt===prompt&&!d.ai&&!d.done[4]&&!d.run)d.prompt=''
let i=0,pending='',message='',clock,feedback='',notify
const $=s=>document.querySelector('#lab4 '+s),url=j=>'#/experiment/4/'+ids[j],count=()=>d.done.filter(Boolean).length
const fmt=x=>x.toFixed(2),pct=x=>fmt(100*x),dimensions=x=>x.map((v,j)=>v.toFixed(3)+(j===4?'°':' nm')).join(' · ')
const top=x=>x[0]-2*(x[1]+x[2]+x[3])/Math.tan(x[4]*Math.PI/180)
const pdl4=(p,q)=>p>0&&q>0?10*Math.abs(Math.log10(p/q)):Infinity
const db4=v=>Number.isFinite(v)?v.toFixed(4):'∞'
const qualifies4=(p,q,advanced=false)=>Math.min(p,q)>=(advanced ? .95:.90)&&pdl4(p,q)<=(advanced ? .05:.15)
function coverage4(rows,advanced=false){
 const n=rows.filter(([p,q])=>qualifies4(p,q,advanced)).length
 return {n,total:rows.length,rate:pct(n/rows.length)+'%'}
}
const coverageText4=rows=>[false,true].map(a=>{const c=coverage4(rows,a);return (a?'进阶':'基本')+'达标率 '+c.rate+'（'+c.n+'/'+c.total+'）'}).join('　')
const metrics=rows=>[0,1].map(j=>Math.min(...rows.map(r=>r[j]))).concat(rows.reduce((a,r)=>a+r[0]+r[1],0)/(2*rows.length),Math.max(...rows.map(([p,q])=>pdl4(p,q))))
const grade=([a,b,,g])=>Math.min(a,b)>=.95&&g<=.05?'进阶达标':Math.min(a,b)>=.9&&g<=.15?'基本达标':'未达标'
const summary=s=>s.map((v,k)=>k===3?db4(v)+' dB':pct(v)+'%').join(' / ')+' · '+grade(s)
function task4(fold=false){
 const content=`<p>为波分解复用系统设计一块三层梯形透射光栅，让不同波长的光高效进入各自的接收通道，尽量降低偏振变化对接收功率的影响。</p>
 ${table(['设计项目','设计要求'],[['结构','三层梯形，周期 1064 nm'],['入射方向','从空气侧照向光栅'],['工作波长','1525–1570 nm'],['入射角','47°–55°'],['工作级次','正一级透射（+1）'],['TE 和 TM 效率','各自 ≥ 90%'],['偏振相关损耗 PDL','≤ 0.15 dB']])}
 <div class="gn"><b>每个工况都要同时达标。</b> 在任意波长与入射角组合下，两种效率都要达到要求，PDL 也不能超限。采样验收要求达标率为 100%。</div>
 <details class="opt-read"><summary style="cursor:pointer;font-weight:600">选做 · 进阶设计挑战</summary><p>尝试使所有工况下 TE、TM 效率均 ≥ 95%，PDL ≤ 0.05 dB。先预测哪个指标最难，再请 AI 建议调整方向，最后用第 06 步的数据检验。</p></details>`
 return fold?`<details style="border:1px solid #c8ded6;background:#f6faf7;border-radius:12px;padding:12px 16px;margin-bottom:20px"><summary style="cursor:pointer;color:#18574a;font-weight:600">查看设计任务书</summary>${content}</details>`:content
}
function pdlLesson4(){
 return `<h2>3.3　怎样评价光栅对偏振的敏感程度？</h2>
 <p>同样的入射功率，换一种偏振，接收功率会变多少？偏振相关损耗（PDL）用分贝（dB）表示最大与最小透射效率之比。在本实验中，入射面垂直于刻线，TE 和 TM 不发生交叉耦合，可直接比较这两种偏振。</p>
 <div class="gn"><b>PDL = 10 |log₁₀(η<sub>TE</sub> / η<sub>TM</sub>)| dB</b><br>两种效率相等时 PDL 为 0 dB。PDL 越小，输出功率对偏振变化越不敏感。</div>
 <div class="scene"><b>试一试</b>　把两种效率都调到 85%。PDL 为零时，设计一定合格吗？
 ${['TE','TM'].map((pol,j)=>`<label>${pol} 效率　<output id="val${pol}4">${j?92:95}%</output><input type="range" style="width:100%;accent-color:#116960" min="10" max="100" step="0.1" id="demo${pol}4" value="${j?92:95}" aria-label="${pol} 示例效率"></label>`).join('')}
 <div id="pdlDemo4" role="status"></div><small>示例仅用于理解指标，不会改变光栅参数或验收数据。</small></div>
 <details><summary>选读 · 什么是分贝？</summary><p>两个正功率之比可写为 10 log₁₀(P₁/P₂) dB。功率相同为 0 dB，比值为 2 时约为 3.01 dB。PDL 取较大功率与较小功率之比。它衡量相对变化，不能把效率相减后直接换成 dB。</p></details>`
}
function bindPdl4(){
 const fields=['TE','TM'].map(pol=>$('#demo'+pol+'4'))
 if(!fields[0]?.addEventListener)return
 function update(){
  const [p,q]=fields.map(f=>{f.previousElementSibling.textContent=f.value+'%';return +f.value/100})
  const db=pdl4(p,q)
  $('#pdlDemo4').textContent='PDL '+db4(db)+' dB　·　'+(qualifies4(p,q)?'该工况通过基本验收':[(Math.min(p,q)<.9?'效率不足':''),(db>.15?'PDL 超限':'')].filter(Boolean).join('，'))
 }
 fields.forEach(f=>f.oninput=ev=>{ev.stopPropagation();update()})
 update()
}
function limits4(ctx,v,j){
 // Interpolate threshold crossings between neighbouring sample centres.
 const limit=j===2 ? .15:90
 ctx.beginPath()
 for(let y=0;y<32;y++)for(let x=0;x<90;x++){
  const k=91*y+x,z=[v[k],v[k+1],v[k+92],v[k+91]],pts=[]
  for(let a=0;a<4;a++){
   const b=(a+1)%4
   if((z[a]<limit)===(z[b]<limit))continue
   const t=(limit-z[a])/(z[b]-z[a])
   pts.push([2+4*(x+[t,1,1-t,0][a]),130-4*(y+[0,t,1,1-t][a])])
  }
  if(pts.length===4&&(z[0]<limit)===(z.reduce((a,b)=>a+b,0)/4<limit))pts.push(pts.shift())
  for(let n=1;n<pts.length;n+=2){ctx.moveTo(...pts[n-1]);ctx.lineTo(...pts[n])}
 }
 ctx.strokeStyle='#29324f';ctx.lineWidth=2.5;ctx.stroke()
 ctx.strokeStyle='#ffe266';ctx.lineWidth=1.25;ctx.stroke()
}



const button=(id,t,second=false)=>['trial','custom'].includes(id)?'':`<button class="btn btn-${second?'secondary':'primary'}" data-g="${id}" ${pending?'disabled':''}>${t}</button>`
function save(){
 try{localStorage.setItem(key,JSON.stringify(d));return true}catch{notify?.('本地存储不足，请及时下载备份');return false}
}
function markDraft7(){if(d.final)d.reportDirty=true;delete d.final}
function invalidate(...steps){for(const j of steps)d.done[j]=false;markDraft7();feedback=''}
function table(head,rows){return `<div class="gt"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(t=>`<td>${t}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`}
function comparison(rows){return table(['方案','TE 最低','TM 最低','平均效率','最大 PDL（dB）','判断'],rows.map(([name,s])=>[name,...s.map((v,k)=>k===3?db4(v):pct(v)+'%'),grade(s)]))}
const rules=`<div class="gn">基本目标　TE、TM 最低效率均 ≥ 90%，最大 PDL ≤ 0.15 dB。<br>进阶目标　两者均 ≥ 95%，最大 PDL ≤ 0.05 dB。两档目标都要求全部工况通过。</div>`
function beam(){
 const y=52+136*(d.wave-1525)/45
 const angle=Math.asin((Math.sin(51*Math.PI/180)-d.wave/1064)/1.4484)*180/Math.PI
 return `<svg viewBox="0 0 620 245" role="img" aria-label="复用光经过透射光栅按波长分离"><defs><linearGradient id="fiber"><stop stop-color="#d3e7b8"/><stop offset="1" stop-color="#6fa5a6"/></linearGradient></defs>
 <text x="25" y="68">多波长光纤</text><path d="M24 120H149" stroke="url(#fiber)" stroke-width="29" stroke-linecap="round"/>
 ${['#307fa5','#138672','#ce6b31'].map((c,j)=>`<path d="M15 ${114+j*6} H148 L269 120 L482 ${52+68*j}" stroke="${c}" stroke-width="2.6" fill="none"/><rect x="485" y="${36+68*j}" width="108" height="32" rx="8" fill="${c}" opacity=".12"/><text x="539" y="${57+68*j}" fill="${c}" text-anchor="middle">${[1525,1547.5,1570][j]} nm</text>`).join('')}
 <path d="M269 120L482 ${y}" stroke="#233e33" stroke-dasharray="6 4" stroke-width="2"/><circle cx="482" cy="${y}" r="6" fill="#233e33"/>
 <g transform="rotate(-19 270 120)"><rect x="264" y="48" width="14" height="144" rx="3" fill="#85b6ba"/>${Array.from({length:10},(_,k)=>`<rect x="253" y="${51+14*k}" width="12" height="8" fill="#265765"/>`).join('')}</g>
 <text x="222" y="223">透射光栅</text><text x="492" y="21">接收通道</text></svg>
 <div class="grow"><b>${d.wave} nm</b><span>入射角 51°　·　正一级透射角　${fmt(angle)}°</span></div>`
}
function shape(x){
 let z=0,H=x[1]+x[2]+x[3],scale=Math.min(255/H,.26),w=t=>Math.max(0,x[0]-2*t/Math.tan(x[4]*Math.PI/180))*scale/2
 const layers=x.slice(1,4).map((h,k)=>{
 const a=w(z),b=w(z+h),y=306-z*scale,t=y-h*scale;z+=h
 return `<path d="M${185-a} ${y}H${185+a}L${185+b} ${t}H${185-b}Z" fill="${['#8fc0ca','#287872','#aed8de'][k]}" stroke="white"/> <path d="M${185+(a+b)/2} ${(y+t)/2}L320 ${[287,191,96][k]}h15" stroke="#71877d" fill="none"/><text x="341" y="${[292,196,101][k]}">${['h₁  SiO₂','h₂  TiO₂','h₃  SiO₂'][k]}</text>`}).join('')
 return `<svg viewBox="0 0 440 375" role="img" aria-label="单周期三层梯形截面"><path d="M32 13l67 63m-16 -3l16 3 -4 -16" stroke="#cc6b32" fill="none" stroke-width="3"/><text x="115" y="26">空气侧入射</text><rect x="0" y="306" width="440" height="43" fill="#d5e8ec"/>${layers}<text x="185" y="333" text-anchor="middle">半无限 SiO₂ 基底</text><text x="185" text-anchor="middle" y="369">底宽 ${x[0].toFixed(3)} nm　·　β ${x[4].toFixed(3)}°</text></svg><p class="${top(x)<100?'bad':'gn'}">顶宽 ${top(x).toFixed(3)} nm　${top(x)<100?'尺寸无效，请增大底角或底宽':'满足顶宽 ≥ 100 nm'}</p>`
}
function controls(){return labels.map((l,j)=>`<label>${l}（${j===4?'°':'nm'}）<span class="grow"><input type="range" data-x="${j}" aria-label="${l}" min="${limits[j][0]}" max="${limits[j][1]}" step="${j===4?.1:1}" value="${d.x[j]}"><output>${d.x[j]}</output></span></label>`).join('')}
function maps(rows){
 return `<div class="maps">${['TE 正一级效率','TM 正一级效率','偏振相关损耗 PDL'].map((title,j)=>{
 const vals=rows.map(r=>j===2?pdl4(...r):100*r[j]),a=j===2?0:i===2?85:Math.floor(Math.min(...vals)),b=j===2?Math.max(.05,Math.ceil(Math.max(...vals)*20)/20):100
 const extreme=j===2?Math.max(...vals):Math.min(...vals),k=vals.indexOf(extreme)
 return `<div><b>${title}${j===2?'（dB）':'（%）'}</b><div class="heat"><span><small>55°</small><small>47°</small></span><canvas width="364" height="132" data-map="${j}" aria-label="${title}热力图"></canvas></div><div class="grow"><small>1525 nm</small><small>1570 nm</small></div><div class="grow">${a}<i style="background:linear-gradient(90deg,#f9f4d5,${j===2?'#a63943':'#06565e'})"></i>${b}</div><p>${j===2?'最大':'最低'} ${j===2?db4(extreme):fmt(extreme)}　·　${1525+k%91*.5} nm / ${47+Math.floor(k/91)*.25}°</p></div>`
 }).join('')}</div><p id="read4">横轴为波长，纵轴为入射角。移动指针或点按色块可查看同一工况下的三个数值。</p>`
}
function paint(rows){
 document.querySelectorAll('#lab4 canvas').forEach((c,j)=>{
 const ctx=c.getContext("2d"),v=rows.map(r=>j===2?pdl4(...r):100*r[j]),a=j===2?0:i===2?85:Math.floor(Math.min(...v)),b=j===2?Math.max(.05,Math.ceil(Math.max(...v)*20)/20):100
 v.forEach((s,k)=>{const t=(s-a)/(b-a);ctx.fillStyle='rgb('+[249,244,213].map((u,l)=>Math.round(u+( (j===2?[166,57,67]:[6,86,94])[l]-u)*t)).join(',')+')';ctx.fillRect(k%91*4,(32-Math.floor(k/91))*4,4,4)})
 if(i===2||i===5)limits4(ctx,v,j)
 if(i===5&&ctx.arc){
  const k=v.indexOf(j===2?Math.max(...v):Math.min(...v))
  ctx.beginPath();ctx.arc(4*(k%91)+2,130-4*Math.floor(k/91),7,0,2*Math.PI)
  ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke()
  ctx.strokeStyle='#632740';ctx.lineWidth=2;ctx.stroke()
 }
 c.onpointermove=c.onpointerdown=ev=>{const x=Math.min(90,Math.max(0,Math.floor(ev.offsetX/c.clientWidth*91))),y=32-Math.min(32,Math.max(0,Math.floor(ev.offsetY/c.clientHeight*33))),[p,q]=rows[91*y+x];$('#read4').textContent=`${1525+x*.5} nm · ${47+y*.25}°　TE ${pct(p)}%　TM ${pct(q)}%　PDL ${db4(pdl4(p,q))} dB`}
 })
}
function curves(series,axis){
 const captions=['TE 最低','TM 最低','双偏振平均','最大 PDL']
 return `<div class="plots">${[[0,1,2],[3]].map(keys=>{
 const unit=keys.length===1?1:100,step=unit===1 ? .01:1,vals=series.flatMap(r=>keys.map(k=>unit*r[1+k])),lo=step*Math.floor(Math.min(...vals)/step),hi=Math.max(lo+step,step*Math.ceil(Math.max(...vals)/step))
 return `<div><div>${keys.map(k=>`<b style="color:${colors[k]}">━ ${captions[k]} </b>`).join('')}${keys.length===1?'（dB）':'（%）'}</div><svg viewBox="0 0 420 216">${[0,.25,.5,.75,1].map(t=>`<path d="M48 ${170-t*150}H395" stroke="#dce4dc"/><text x="40" y="${175-t*150}" text-anchor="end">${+(lo+t*(hi-lo)).toFixed(unit===1?3:1)}</text>`).join('')}${keys.map(k=>`<polyline fill="none" stroke="${colors[k]}" stroke-width="2.6" points="${series.map((r,j)=>[48+347*j/Math.max(1,series.length-1),170-150*(r[k+1]*unit-lo)/(hi-lo)].join(',')).join(' ')}"/>`).join('')}<text x="48" y="198">${series[0][0]}</text><text x="222" y="198" text-anchor="middle">${axis}</text><text x="395" y="198" text-anchor="end">${series.at(-1)[0]}</text></svg></div>`
 }).join('')}</div>`
}
// Experiment 4, 1.1. Keep the demonstration independent of quiz and report data.
let pulseDraft='1011001', lastPulse='', pulseFrame=0
function pulseLesson(){
 return `<h2>1.1　光是怎样传递信息的？</h2>
 <p>视频通话时，你的声音和画面会被编码成一串 0 和 1。它们怎样通过一根光纤到达对方？</p>
 <p>试试最简单的办法。把时间分成等长的小段，每段传一位。<b>有光表示 1，无光表示 0</b>。接收器按相同的节拍读出数字。</p>
 <section id="pulse4" aria-label="光脉冲传输演示">
 <style>
 #pulse4{background:#f2f7f3;border:1px solid #d6e6db;border-radius:14px;padding:clamp(12px,2vw,22px);margin:16px 0}
 #pulse4 .ps-tools,#pulse4 .ps-read{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
 #pulse4 .ps-tools label{margin:0;font-weight:600}
 #pulse4 input{width:15ch;max-width:100%;font:600 18px monospace;letter-spacing:.09em;color:#194e42;background:white;padding:9px;border:1px solid #97b6a8;border-radius:7px}
 #pulse4 .ps-read{justify-content:space-between;font-size:14px}
 #pulse4 .ps-read b{font:600 17px monospace;letter-spacing:.08em}
 #pulse4 .ps-track{display:grid;grid-template-columns:auto 1fr auto;align-items:center;margin:12px 0 16px}
 #pulse4 .ps-track span{padding:9px 8px;background:#1b514b;color:white;font-size:14px;border-radius:7px;white-space:nowrap}
 #pulse4 .ps-fiber{position:relative;overflow:hidden;height:32px;background:#153a42;border-block:4px solid #8bbdb8}
 #pulse4 .ps-fiber i{position:absolute;top:4px;height:16px;border:1px dashed #96b4b8;border-radius:4px}
 #pulse4 .ps-fiber i.on{background:#ffd677;border:1px solid #fff6b3;box-shadow:0 0 9px #ffdf82}
 #pulse4 .ps-fiber i[hidden]{display:none}
 #pulse4 .ps-caption{text-align:center;font-size:13px;color:#46685e;margin-top:16px}
 #pulse4 .ps-msg{font-size:14px;color:#225e4e;min-height:1.7em;margin-top:10px}
 #pulse4 button:disabled{cursor:default}
 #lab4 .opt-read{padding:11px 0;border-bottom:1px solid #e1eae4}
 #lab4 .opt-read summary{color:#275c50;cursor:pointer;font-weight:600}
 #lab4 .opt-read p{margin-bottom:0}
 #lab4 .ps-next{margin-top:28px;padding-top:20px;border-top:1px solid #d6e6db}
 @media(max-width:540px){#pulse4 .ps-track span{font-size:12px;padding:7px 4px}#pulse4 .ps-read{display:grid}}
 </style>
 <div class="ps-tools"><label for="pulseBits">数字信号</label><input id="pulseBits" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-describedby="pulseHint" value="${e(pulseDraft)}"><button class="btn btn-primary" type="button" id="pulseGo">发送信号</button><button class="btn btn-secondary" type="button" id="pulseReplay" ${lastPulse?'':'disabled'}>重新播放</button></div>
 <small id="pulseHint">输入 1–12 位数字，只能使用 0 和 1。重新播放会重发上一次的序列。</small>
 <div class="ps-caption">光纤传输　→　亮块表示有光，虚框表示无光的时间段</div>
 <div class="ps-track" aria-hidden="true"><span>光发射器</span><div class="ps-fiber"></div><span>光接收器</span></div>
 <div class="ps-read"><span>已发出　<b id="pulseTx">—</b></span><span>已接收　<b id="pulseRx">—</b></span></div>
 <div class="ps-msg" role="status">点击「发送信号」，观察第一位数字何时到达接收端。</div>
 </section>
 <p><strong>观察与思考</strong>　把示例 1011001 中相邻的两个 0 改成 1，再发送一次。光脉冲怎样变化？接收器怎样区分连续两个 1？</p>
 <details class="opt-read"><summary>选读 · 光纤通信系统由哪些部分组成？</summary><p><b>光发射器</b>按数字信号控制光的强弱。<b>光纤</b>引导光向远处传播。<b>光接收器</b>利用光电探测器把光信号转换成电信号，再按节拍判读每一位。</p></details>
 <details class="opt-read"><summary>选读 · 实际光通信只用有光和无光表示信息吗？</summary><p>这里用亮和暗演示最简单的光强调制。实际系统中，暗的时候也可能有微弱的光。接收器可以根据强度阈值区分 0 和 1。更复杂的系统还会利用光的相位和偏振传递信息。</p></details>
 `
}
function bindPulse(){
 const block=document.querySelector('#pulse4')
 if(!block?.querySelector)return
 const get=s=>block.querySelector(s), input=get('#pulseBits'), replay=get('#pulseReplay'), msg=get('.ps-msg'), fiber=get('.ps-fiber'), tx=get('#pulseTx'), rx=get('#pulseRx')
 input.oninput=()=>{pulseDraft=input.value;input.removeAttribute('aria-invalid')}
 function send(bits){
  cancelAnimationFrame(pulseFrame)
  fiber.replaceChildren();tx.textContent=rx.textContent='—'
  if(!/^[01]{1,12}$/.test(bits)){
   msg.textContent='请只输入 0 和 1，长度为 1–12 位。';input.setAttribute('aria-invalid','true');input.focus();return
  }
  input.removeAttribute('aria-invalid');input.value=pulseDraft=lastPulse=bits;replay.disabled=false
  const slots=6, period=470, ticks=Array.from(bits,b=>{const el=document.createElement('i');el.className=b==='1'?'on':'';el.hidden=true;el.style.width=(82/slots)+'%';fiber.appendChild(el);return el})
  msg.textContent='正在传输，接收端会按发送顺序逐位读出。'
  const start=performance.now()
  function draw(now){
   if(!block.isConnected)return
   const t=Math.max(0,(now-start)/period)
   ticks.forEach((node,j)=>{const x=t-j;node.hidden=x<0||x>=slots+1;node.style.left=((x-.91)*100/slots)+'%'})
   const sent=Math.min(bits.length,Math.floor(t)+1), received=Math.max(0,Math.min(bits.length,Math.floor(t-slots)))
   tx.textContent=bits.slice(0,sent)||'—';rx.textContent=bits.slice(0,received)||'—'
   if(received===bits.length){msg.textContent='传输完成。接收端恢复了 '+received+' 位数字，与发送序列一致。';return}
   pulseFrame=requestAnimationFrame(draw)
  }
  draw(start)
 }
 get('#pulseGo').onclick=()=>send(input.value.trim())
 replay.onclick=()=>send(lastPulse)
 input.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();send(input.value.trim())}}
}

function introPath(){
 return `<style>
 #lab4 .path4{max-width:780px;margin:16px auto;padding:16px;background:#f3f8f6;border:1px solid #d5e7df;border-radius:14px}
 #lab4 .wdm4{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;text-align:center;font-size:14px}
 #lab4 .wdm4 b{font-size:14px}
 #lab4 .wdm4 span{display:block;margin:7px 0;font-weight:600;line-height:1.6}
 #lab4 .wdm4 .fiber4{background:#173d44;border-radius:30px;padding:6px 12px;display:grid;gap:4px;margin:7px 0}
 #lab4 .fiber4 i{height:4px;border-radius:4px}
 #lab4 .path4 input[type=range]{width:100%;accent-color:#116960;cursor:pointer}
 #lab4 .power4{height:16px;background:#dbe3e2;border-radius:8px;overflow:hidden;margin:8px 0}
 #lab4 .power4 div{height:100%;background:#138672}
 #lab4 .path4 output{color:#135c52;font-weight:700}
 #lab4 .path4 small{display:block;line-height:1.6;color:#49665e}
 #lab4 #beam svg{width:100%;height:auto;display:block}
 @media(max-width:500px){#lab4 .path4{padding:10px}#lab4 .wdm4,#lab4 .wdm4 b{font-size:12px}#lab4 .wdm4{gap:4px}}
 </style>
 <h2 class="ps-next">1.2　多路信号怎样共用一根光纤？</h2>
 <p>刚才我们用光的强弱传送一串数字。如果三路信号要同时传送，可以让每一路使用不同的波长，再把它们合进同一根光纤。这就是<b>波分复用（WDM）</b>。</p>
 <div class="path4"><div class="wdm4">
 <div><b>发送端</b><span style="color:#226887">A · 1525 nm</span><span style="color:#116960">B · 1547.5 nm</span><span style="color:#a45123">C · 1570 nm</span></div>
 <div><b>合波 → 同一根光纤 → 分波</b><div class="fiber4" aria-hidden="true"><i style="background:#78caff"></i><i style="background:#6ee4b6"></i><i style="background:#ffb46c"></i></div></div>
 <div><b>接收端</b><span style="color:#226887">A · 1011</span><span style="color:#116960">B · 0101</span><span style="color:#a45123">C · 1100</span></div></div>
 <small>三种颜色代表三个红外波长。每个波长携带各自的数字序列。</small></div>
 <p>接收端需要按波长把各路信号分开，再分别读出数字。这一步叫<b>波分解复用</b>。</p>
 <details class="opt-read"><summary>选读 · 直接用一个探测器读数会怎样？</summary><p>普通光强探测器同时收到三路光时，通常只能测到总功率。假设三路光亮时功率相同，只有 A 亮和只有 B 亮就会给出相同的读数。</p></details>
 <h2 class="ps-next">1.3　光栅为什么能把不同波长的光分开？</h2>
 <p>光栅表面有一排等间距的细小结构。各处传来的光波会相互叠加，在某些方向上彼此加强。入射角固定时，<b>不同波长的光在同一非零衍射级次上加强的方向不同</b>。</p>
 <div class="path4"><div id="beam">${beam()}</div><label for="wave">拖动波长，观察黑点从哪个接收位置移向哪个位置。</label><input type="range" min="1525" max="1570" step=".5" value="${d.wave}" id="wave" aria-label="入射波长（nm）"><small>1525–1570 nm，入射角固定为 51°。图中放大了方向差异，透射角相对基底法线测量，负号表示偏向法线另一侧。</small></div>
 <details class="opt-read"><summary>选读 · 为什么波长改变，加强的方向也会改变？</summary><p>把相邻结构看成两个同步的波源。光波沿某个方向传播时，若总相位差恰好对应一整轮振动，波峰就与波峰相遇。波长改变后，同样的光程差对应的振动周期数也会改变，因此要换一个方向才能再次满足这个条件。</p></details>
 ${aiStudy4(0)}
 <h2 class="ps-next">1.4　方向对了，接收端就能得到足够的光吗？</h2>
 <p>光栅也会把一部分光反射回去，或送往其他透射方向。我们关心的是入射光功率中有多少进入<b>正一级透射方向</b>，这个比例就是本实验的衍射效率。</p>
 <div class="path4"><label for="eff4">入射功率为 1 mW，试着把效率从 50% 调到 90%。</label>
 <input id="eff4" type="range" min="0" max="100" value="50" aria-label="示例衍射效率（%）">
 <div class="power4" aria-hidden="true"><div id="powerFill4" style="width:50%"></div></div>
 <output for="eff4" id="powerOut4">效率 50%　正一级透射功率 0.50 mW</output>
 <small>这里演示功率换算。实际效率由光栅结构和入射条件决定。</small></div>
 <h2 class="ps-next">1.5　我们的设计任务是什么？</h2>
 <p>你是一名光通信器件设计工程师。请先读任务书，明确工作范围、接收方向和验收指标。PDL 越小，改变偏振时接收功率越稳定。第 03 步将介绍它的计算方法。</p>
 <h3>设计任务书</h3>${task4()}
 <p><b>设计流程</b>　建立模型 → 评价初始性能 → 单参数优化 → AI 辅助联合优化 → 设计验证与分析</p>

 <p><b>下一步</b>　固定光栅周期为 1064 nm，搭建三层梯形结构，看看底宽、三层高度和底角如何影响设计。</p>`
}
function bindPower4(){
 const slider=document.querySelector('#eff4')
 if(!slider)return
 slider.oninput=ev=>{
  ev.stopPropagation()
  const n=Number(slider.value)
  document.querySelector('#powerFill4').style.width=n+'%'
  document.querySelector('#powerOut4').textContent='效率 '+n+'%　正一级透射功率 '+(n/100).toFixed(2)+' mW'
 }
}
function unitDrawing(x,array=false,annotate=false){
 const [w,h1,h2,h3,beta]=x,H=h1+h2+h3,k=beta===90?0:1/Math.tan(beta*Math.PI/180)
 const scale=array ? .069:Math.min(.205,240/H),cx=array?210:169,base=array?207:292
 const a=z=>Math.max(0,w/2-z*k)*scale,y=z=>base-z*scale
 const tip=k?w/(2*k):Infinity,end=Math.min(H,tip)
 const ridge=[0,h1,h1+h2].map((z,j)=>{
  if(z>=end)return ''
  const t=Math.min(end,z+x[j+1])
  return `<path d="M${-a(z)} ${y(z)}H${a(z)}L${a(t)} ${y(t)}H${-a(t)}Z" fill="${['#88b6c6','#146f69','#b2dce3'][j]}" stroke="#fff" stroke-width="${array ? .55:1}"/>`
 }).join('')
 const sub=`<rect x="12" y="${base}" width="396" height="38" rx="3" fill="#d4e6ed"/><text x="210" y="${base+25}" text-anchor="middle">半无限 SiO₂ 基底</text>`
 const teeth=(array?[-2,-1,0,1,2]:[0]).map(j=>`<g transform="translate(${cx+j*1064*scale},0)" opacity="${j ? .65:1}">${ridge}</g>`).join('')
 if(array)return `<svg viewBox="0 0 420 275" role="img" aria-label="五个周期的光栅截面，虚线框标出中间一个周期">${sub}${teeth}
 <rect x="173.292" y="77" width="73.416" height="133" fill="none" rx="3" stroke="#b75022" stroke-width="2" stroke-dasharray="5 3"/>
 <path d="M173.292 70V53m0 9h73.416m0 8V53" stroke="#b75022" fill="none" stroke-width="2"/>
 <text x="210" y="39" text-anchor="middle" fill="#a3441d">一个周期 Λ = 1064 nm</text>
 <text x="210" y="269" text-anchor="middle">虚线框内包含一条光栅脊和两侧的半个沟槽</text></svg>`
 const l=cx-w*scale/2,r=cx+w*scale/2,theta=beta*Math.PI/180
 const labels4=[0,h1,h1+h2].map((z,j)=>{
  if(z>=end)return ''
  const mid=(z+Math.min(z+x[j+1],end))/2,yy=[271,177,91][j]
  return `<path d="M${cx+a(mid)} ${y(mid)} L303 ${yy}h12" fill="none" stroke="#53776c"/><text x="320" y="${yy+5}">${['h₁  SiO₂','h₂  TiO₂','h₃  SiO₂'][j]}</text>`
 }).join('')
 const info=annotate?`<path d="M22 15L108 85m-16 -2l16 2 -5 -15" stroke="#c45825" fill="none" stroke-width="3"/><text x="85" y="20">空气侧入射</text><text x="20" y="190">空气</text>
 <path d="M${cx-532*scale} 42V292 M${cx+532*scale} 42V292" stroke="#ad4f24" stroke-dasharray="5 4" fill="none"/>`:
 `<path d="M${l+21} 292 A21 21 0 0 0 ${l+21*Math.cos(theta)} ${292-21*Math.sin(theta)}" stroke="#984317" stroke-width="2" fill="none"/>
 <text x="${l+23}" y="283" fill="#64300c">β</text>
 <path d="M${l} 302v12m0 -6H${r}m0 -6v12" stroke="#245e58" fill="none"/><text x="${cx}" y="325" text-anchor="middle">w</text>
 ${tip<=H?`<circle cx="${cx}" cy="${y(end)}" r="5" fill="#af411c"/><text x="${cx}" y="${y(end)-13}" text-anchor="middle" fill="#af411c">侧壁相交</text>`:`<path d="M${cx-a(H)} ${y(H)-6}v-10m0 5h${2*a(H)}m0 5v-10" fill="none" stroke="#99501f"/><text x="${cx}" y="${y(H)-22}" text-anchor="middle">顶宽 ${top(x).toFixed(3)} nm</text>`}`
 return `<svg viewBox="0 0 420 336" role="img" aria-label="${annotate?'从空气侧入射的单周期三层光栅':'当前尺寸对应的梯形光栅截面'}">${annotate?sub:'<rect x="12" y="292" width="396" height="41" fill="#d4e6ed"/>'}${teeth}${labels4}${info}</svg>`
}
function geometry4(x){
 const width=top(x)
 return `<div class="${width<100?'bad':'gn'}">${width<=0?'侧壁已相交，无法形成完整的梯形。':'当前顶宽 <b>'+width.toFixed(3)+' nm</b>，'+(width<100?'小于 100 nm，未通过几何检查。':'满足顶宽 ≥ 100 nm 的要求。')}${width<100?'请增大底角或底宽，或减小总高度。':''}</div>`
}
function buildLesson4(){
 return `<style>
 #lab4 .build4 h2{font-size:clamp(19px,2vw,23px);line-height:1.45;margin:0 0 12px}
 #lab4 .build4 .pair4{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
 #lab4 .build4 .pair4 section{display:flex;flex-direction:column;min-width:0}
 #lab4 .build4 .pair4 .scene{margin:auto 0 0;min-height:0;display:grid;align-items:center;padding:10px;aspect-ratio:1.25}
 #lab4 .build4 .scene svg{font-size:16px;max-height:340px;width:100%;display:block}
 #lab4 .build4 details{padding:10px 0;border-bottom:1px solid #dbe7de}
 #lab4 .build4 summary{color:#265e50;font-weight:600;cursor:pointer}
 #lab4 .build4 .part4{margin-top:24px}
 #lab4 .build4 #shape{padding:12px;margin:0}
 #lab4 .build4 #shape p{margin:5px 0;text-align:center}
 #lab4 .build4 .split{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
 #lab4 .build4 .grow input{min-width:0;flex:1}
 #lab4 .build4 .grow output{min-width:5ch;text-align:right}
 @media(max-width:850px){#lab4 .build4 .pair4,#lab4 .build4 .split{grid-template-columns:minmax(0,1fr);gap:16px}#lab4 .build4 .pair4 .scene{aspect-ratio:auto}}
 </style><div class="build4"><div class="pair4">
 <section><h2>2.1　光栅长什么样？</h2>
 <p>把上一环节用来分光的光栅沿垂直于刻线的方向切开，就能看到一排重复的凸起。相邻两个凸起中心之间的距离叫<b>周期</b>，本实验固定为 1064 nm。</p>
 <div class="scene">${unitDrawing(start,true)}</div></section>
 <section><h2>2.2　怎样建立光栅模型？</h2>
 <p>放大虚线框。光从空气侧斜入射，沟槽中也是空气。基底上方的梯形从下往上依次是二氧化硅、二氧化钛和二氧化硅。</p>
 <div class="scene">${unitDrawing(start,false,true)}</div></section></div>
 <details><summary>选读 · 为什么只建一个周期？</summary><p>模型假设光栅沿横向无限重复，并用平面波照明。相邻周期内的光场只相差一个由入射方向决定的相位。计算时在单元两侧施加相应的周期边界条件，就能计入相邻单元的影响。有限光栅边缘的效应不在这个模型内。</p></details>
 <details><summary>选读 · 为什么选这两种材料？半无限基底是什么意思？</summary><p>在本实验的波段，二氧化钛（TiO₂）的折射率高于二氧化硅（SiO₂）。光在不同材料中积累的相位不同，调节各层厚度可以改变光在各衍射方向上的功率分配。半无限表示把基底看作向下无限延伸，不考虑背面的反射。</p></details>
 <h2 class="part4">2.3　哪些尺寸可以改变？</h2>
 <p>上图是第 03 环节评价的初始结构。下方的自由探索会单独记入报告，不会改动这个基准。下图可以调节<b>底宽 w、三层高度 h₁、h₂、h₃ 和底角 β</b>。先把底角调到 90°，观察侧壁和顶宽。恢复初始尺寸后，只增加中层高度，顶宽怎样变化？</p>
 <div class="split"><div class="scene" id="shape">${liveUnit4(d.x)}</div><div>${controls()}<div class="actions">${button('restore','恢复初始尺寸',true)}${button('trial','试算我的结构')}</div><div id="trial">${d.trial?'63 点试算　'+summary(d.trial):''}</div></div></div>
 <h2 class="part4">2.4　怎样判断结构是否合理？</h2>
 <p>顶端太窄会增加加工难度。本实验规定顶宽至少为 <b>100 nm</b>。从初始尺寸出发，只把底角减到 75°，再尝试让结构重新满足要求。</p>
 <div id="checkWidth4" role="status">${geometry4(d.x)}</div>
 <details><summary>选读 · 顶宽是怎么算出来的？</summary><p>设总高度 H = h₁ + h₂ + h₃。每侧向内收缩的距离为 H / tan β，所以<b>顶宽 = w − 2H / tan β</b>。当 β = 90° 时，侧壁竖直，顶宽等于底宽。</p>${aiStudy4(1)}</details>
 <p>通过几何检查后，还要看光能否高效地进入正一级透射方向。下一步将用初始结构评价光学性能。</p>
 <details><summary>选读 · 当前尺寸如何用于后续计算？</summary><p>网页版可调节尺寸、观察顶宽。后续采用预计算数据，从初始结构出发。自定义尺寸实时优化请使用本机计算版。</p></details></div>`
}
function liveUnit4(x){
 return unitDrawing(x)+'<p class="'+(top(x)<100?'bad':'gn')+'">'+(top(x)<=0?'侧壁相交，请调整尺寸':top(x)<100?'顶宽不足 100 nm':'顶宽满足要求')+'</p>'
}
function assess4(){
 const rows=data.initial,[te,tm,avg,gap]=metrics(rows)
 const coverage=coverage4(rows),fail=[rows.filter(r=>r[0]<.9).length,rows.filter(r=>r[1]<.9).length,rows.filter(r=>pdl4(...r)>.15).length]
 const tests=[['TE 最低效率',pct(te)+'%','≥ 90%',te>=.9,'低于要求 '+pct(.9-te)+' 个百分点，'+fail[0]+' 个工况不足'],['TM 最低效率',pct(tm)+'%','≥ 90%',tm>=.9,'低于要求 '+pct(.9-tm)+' 个百分点，'+fail[1]+' 个工况不足'],['平均效率',pct(avg)+'%','参考指标',null,'平均值不能代替逐点验收'],['最大 PDL',db4(gap)+' dB','≤ 0.15 dB',gap<=.15,'超出 '+db4(gap-.15)+' dB，'+fail[2]+' 个工况超限'],['基本达标率',coverage.rate,'100%',coverage.n===rows.length,'还有 '+(rows.length-coverage.n)+' 个工况未通过']]
 const pass=tests.every(t=>t[3]!==false)
 const k=rows.findIndex(([p,q])=>p===te&&q===tm&&pdl4(p,q)===gap)
 return `<div class="assess4"><style>
 #lab4 .assess4 h2{font-size:clamp(19px,2vw,23px);line-height:1.5;margin:26px 0 10px}
 #lab4 .assess4 h2:first-of-type{margin-top:0}
 #lab4 .assess4 details{border-bottom:1px solid #dce7df;padding:10px 0}
 #lab4 .assess4 summary{font-weight:600;color:#235d50;cursor:pointer}
 #lab4 .assess4 .scene{max-width:680px;margin:14px auto;padding:12px}
 #lab4 .assess4 .scene svg{font-size:17px;max-height:260px;display:block;width:100%}
 #lab4 .assess4 .scene small{display:block;text-align:center}
 #lab4 .assess4 .sampleBar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}
 #lab4 .assess4 .sampleBar output{font-variant-numeric:tabular-nums;font-size:15px}
 #lab4 .assess4 .maps{align-items:start;gap:16px;margin-bottom:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr))}
 #lab4 .assess4 .maps p{font-size:14px;margin:5px 0;line-height:1.5}
 #lab4 .assess4 .heat canvas{height:auto;aspect-ratio:91/38;min-height:108px;max-height:185px}
 #lab4 .assess4 .heat+div,#lab4 .assess4 .heat+div+div{margin-left:30px}
 #lab4 .assess4 .heat span{width:24px}
 #lab4 .assess4 #read4{margin:8px 0;padding:10px 14px;border-left:3px solid #22796d;background:#edf6f2;font-variant-numeric:tabular-nums}
 #lab4 .assess4 .results4{overflow:auto}
 #lab4 .assess4 table{white-space:normal;font-size:15px}
 #lab4 .assess4 th,#lab4 .assess4 td{padding:10px 7px;text-align:left}
 #lab4 .assess4 thead{background:#edf5f1}
 #lab4 .assess4 .miss{color:#a13c22;font-weight:bold}
 @media(max-width:540px){#lab4 .assess4 .scene{padding:6px}#lab4 .assess4 table{font-size:13px}#lab4 .assess4 th,#lab4 .assess4 td{padding:8px 3px}}
 </style>
 <h2>3.1　怎样让更多的光进入目标通道</h2>
 <p>当光照射到光栅上时，光能量会分配到不同的衍射级次。零级透射光沿普通折射方向传播，而正一级透射光的传播方向随波长变化，使不同波长的光能够在空间上分离。</p>
 <p>在本实验设计的波分解复用系统中，我们利用正一级透射光实现不同波长信号的分离与接收。因此，光栅设计的目标之一是<strong>使尽可能多的入射光能量集中到正一级透射方向，从而提高光信号的利用率，降低系统的插入损耗。</strong></p>
 <div class="scene"><svg viewBox="0 0 520 242" role="img" aria-label="入射光从左上方射到光栅，部分反射，透射光分向左下方的正一级和右下方的零级">
 <rect x="12" y="107" width="496" height="130" rx="7" fill="#deedf1"/>
 <text x="25" y="93">空气</text><text x="25" y="138">SiO₂ 基底</text>
 ${Array.from({length:15},(_,n)=>'<path d="M'+(25+n*32)+' 107l3 -14h16l3 14Z" fill="#619e9a"/>').join('')}
 <path d="M260 5V231" stroke="#7f938e" stroke-dasharray="4 5"/><text x="270" y="28">法线</text>
 <g fill="none" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
 <path d="M151 12L260 100m-17 -2l17 2 -5 -15" stroke="#234d67"/>
 <path d="M260 100L369 12m-17 2l17 -2 -5 15M260 100L328 205m-15 -8l15 8 -1 -17" stroke="#819197"/>
 <path d="M260 100L204 205m-1 -17l1 17 15 -9" stroke="#c2551f" stroke-width="5"/></g>
 <text x="78" y="32">入射光</text><text x="382" y="32">反射光</text><text x="341" y="211">零级透射（非目标）</text><text x="22" y="211" fill="#a64013" font-weight="bold">正一级透射（目标）</text>
 </svg><small>示意图只画出部分光路，箭头粗细不表示功率大小。</small></div>
 <div class="gn"><b>正一级透射效率</b> = 正一级透射光功率 ÷ 入射光功率 × 100%</div>
 <details><summary>选读 · RCWA 怎样算出这些功率？</summary><p>严格耦合波分析（RCWA）把梯形沿高度分成许多薄层，在每层用一组空间谐波表示光场，再让相邻层交界处的切向电场和磁场连续。由此求出各衍射级次的光场，再计算各自携带的功率。TE 和 TM 的电场分别垂直、平行于入射面，需要分别计算。</p></details>
 <details><summary>选读 · 为什么不用更高的透射级次？</summary><p>能否形成向远处传播的衍射光，取决于波长、周期、入射角和材料折射率。按本实验的级次约定和工作范围，基底中只有零级和正一级可以传播。更高的级次在离开光栅后迅速衰减，无法把信号送到远处的接收器。</p></details>
 <h2>3.2　怎样评价整个工作范围内的性能？</h2>
 <p>如果光栅在 1550 nm、51° 时效率达到 99%，其他波长和角度也能达标吗？</p>
 <p>一个波长和一个入射角组成一个工况。波长从 1525 到 1570 nm，每隔 0.5 nm 取一点。入射角从 47° 到 55°，每隔 0.25° 取一点。两两组合，共有 <b>91 × 33 = 3003</b> 个工况，每个工况都检查 TE 和 TM。</p>
 <div class="scene"><svg viewBox="0 0 536 224" role="img" aria-label="横向 91 个波长，纵向 33 个入射角。从左下角的单点开始，先扫一行，再逐行覆盖全部工况">
 <defs><pattern id="dots4" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.8" fill="#b6d2c8"/></pattern><pattern id="scanDots4" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="2" fill="#126c62"/></pattern></defs>
 <rect x="60" y="10" width="455" height="165" fill="url(#dots4)"/>
 <rect id="gridFull4" x="60" y="175" width="455" height="0" fill="url(#scanDots4)"/>
 <rect id="gridRow4" x="60" y="170" width="5" height="5" fill="url(#scanDots4)"/>
 <circle id="gridPoint4" cx="62.5" cy="172.5" r="4" fill="#d05e24"/>
 <text x="17" y="22">55°</text><text x="17" y="175">47°</text><text transform="translate(33 118) rotate(-90)">入射角</text>
 <text x="60" y="202">1525 nm</text><text x="287" y="202" text-anchor="middle">波长</text><text x="515" y="202" text-anchor="end">1570 nm</text></svg>
 <div class="sampleBar"><button class="btn btn-secondary" type="button" id="scanDemo4">播放采样过程</button><output id="gridText4">单点 · 1 / 3003</output></div></div>
 <div class="gn">按照第 1.5 节的设计要求，<b>每一个工况</b>都必须同时满足 TE、TM 衍射效率均不低于 90%，PDL 不超过 0.15 dB。只要有一个工况未满足上述任一指标，设计就不能通过基本验收。</div>
 <details><summary>选读 · 查看初始尺寸与采样精度</summary><p>周期 1064 nm，底宽 790 nm，三层高度从下到上为 180、1100、220 nm，底角 82.7°。上一环节调节的尺寸不影响本次对照。采样结果反映网格点上的表现，若要排查点与点之间的窄峰或低谷，还需进一步加密采样。</p></details>
 ${pdlLesson4()}<p>点击下方按钮，读取初始结构的 RCWA 预计算数据，逐点计算 PDL，生成热力图和验收表。</p><div class="actions">${button("base",d.base?"重新评价初始结构":"评价初始结构")}</div>
 ${d.base?`<h2>3.4　怎样读懂三张热力图？</h2>
 <p>横轴是波长，纵轴是入射角。绿色越深，效率越高。红色越深，PDL 越大。金色线标出基本目标的边界，前两张为 90%，第三张为 0.15 dB。</p>
 <p><b>试一试</b>　移动指针或点按任一张图，比较左下角和右上角。两种偏振的效率在哪里最低？那里的 PDL 有多大？</p>
 ${maps(rows)}
 <div class="actions"><button type="button" class="btn btn-secondary" id="cornerLo4">查看左下角</button><button type="button" class="btn btn-secondary" id="cornerHi4">查看右上角</button></div>
 <div class="gn"><b>基本达标率　${coverage.rate}</b>（${coverage.n} / ${coverage.total}）<progress aria-label="基本达标工况数" style="display:block;width:100%;accent-color:#176e61" max="${coverage.total}" value="${coverage.n}"></progress>目标为 100%。同一工况即使有多项不合格，也只记一次。</div><h2>3.5　初始结构为什么没有通过验收？</h2>
 <p>初始结构的平均效率为 <b>${pct(avg)}%</b>。验收时，每一种偏振都要在全部采样点上达标，还要逐点比较两种偏振的效率。</p>
 <div class="results4"><table aria-label="初始结构基本目标验收表"><thead><tr><th>评价指标</th><th>初始结构</th><th>基本要求</th><th>判断依据</th></tr></thead><tbody>
 ${tests.map(([label,value,limit,ok,why])=>`<tr><td>${label}</td><td>${value}</td><td>${limit}</td><td class="${ok===false?'miss':''}">${ok?"达标":why}</td></tr>`).join("")}</tbody></table></div>
 <p><b>${pass?'通过':'未通过'}基本验收。</b>${k<0?'请分别查看各图的极值位置。':'两种偏振的最低效率和最大 PDL 都出现在 '+(1525+k%91*.5)+' nm、'+(47+Math.floor(k/91)*.25)+'°。'}</p>
 <details><summary>选读 · 验收指标怎样统计？</summary><p>分别取 TE、TM 在全部工况中的最小值。平均效率是全部 6006 个效率值的算术平均。逐点计算两种效率之比对应的 PDL，再取最大值。达标率是三项同时合格的工况数除以工况总数。判断时采用显示前的数值。</p>${aiStudy4(2)}</details>

 <h2>3.6　怎样进一步改善光栅性能？</h2>${rules}<details><summary>选做 · 你能挑战进阶目标吗？</summary><p>先自己选一个尺寸、预测调整方向，并写下理由。把初始尺寸、验收表和最不利工况提供给 AI，比较它的判断与你的预测。</p><div class="gn"><b>AI 提示</b>　请扮演光通信器件设计工程师，判断最需要改善的指标，分析哪些尺寸可能影响它。如果先改一个尺寸，建议改哪个，为什么？请给出可验证的预测。</div><p>在第 04、05 步尝试方案，在第 06 步核对进阶达标率。把预测、验证结果和下一步改进写入报告。</p></details>
 <p>如果只改变中间层高度 h₂，最低效率能提高吗？PDL 会同时减小吗？下一步保持其余四个尺寸不变，沿高度逐点扫描，比较两项指标的变化。</p>`:''}</div>`
}
function bindAssess4(){
 const btn=$('#scanDemo4')
 if(!btn?.addEventListener)return
 bindPdl4()
 let frame=0
 function drawGrid(n){
  const y=Math.floor((n-1)/91),x=(n-1)%91
  $('#gridFull4').setAttribute('height',5*y)
  $('#gridFull4').setAttribute('y',175-5*y)
  $('#gridRow4').setAttribute('y',170-5*y)
  $('#gridRow4').setAttribute('width',5*(x+1))
  $('#gridPoint4').setAttribute('cx',62.5+5*x)
  $('#gridPoint4').setAttribute('cy',172.5-5*y)
  $('#gridText4').textContent=(n===1?'单点':n===3003?'扫描完成':n<=91?'固定 47° 扫描波长':'逐行改变入射角')+' · '+n+' / 3003'
 }
 btn.onclick=()=>{
  cancelAnimationFrame(frame)
  const begin=performance.now()
  btn.textContent='重新播放'
  function tick(now){
   if(!btn.isConnected)return
   const t=Math.max(0,now-begin)
   const n=t<550?1:t<2050?1+Math.floor((t-550)*90/1500):t<2700?91:Math.min(3003,91+Math.floor((t-2700)*2912/3400))
   drawGrid(n)
   if(n<3003)frame=requestAnimationFrame(tick)
  }
  tick(begin)
 }
 const panels=Array.from(document.querySelectorAll('#lab4 .assess4 canvas[data-map]'))
 if(panels.length!==3)return
 const base=panels.map(c=>c.getContext('2d').getImageData(0,0,c.width,c.height))
 let x=45,y=16
 function pick(col,row){
  x=Math.min(90,Math.max(0,col));y=Math.min(32,Math.max(0,row))
  const [p,q]=data.initial[91*y+x]
  $('#read4').textContent=(1525+.5*x)+' nm · '+(47+.25*y)+'°　TE '+pct(p)+'%　TM '+pct(q)+'%　PDL '+db4(pdl4(p,q))+' dB　'+(qualifies4(p,q)?'基本达标':'未达标')
  panels.forEach((c,j)=>{
   const ctx=c.getContext('2d'),u=4*x+2,v=4*(32-y)+2
   ctx.putImageData(base[j],0,0)
   for(const [color,width] of [['#fff',3],['#142f41',1]]){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width
    ctx.moveTo(u+.5,0);ctx.lineTo(u+.5,132);ctx.moveTo(0,v+.5);ctx.lineTo(364,v+.5);ctx.stroke()
   }
  })
 }
 panels.forEach(c=>{
  c.tabIndex=0;c.setAttribute('aria-describedby','read4')
  c.onpointermove=c.onpointerdown=ev=>{
   const rect=c.getBoundingClientRect()
   pick(Math.floor((ev.clientX-rect.left)*91/rect.width),32-Math.floor((ev.clientY-rect.top)*33/rect.height))
  }
  c.onkeydown=ev=>{
   const dir={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[ev.key]
   if(dir){ev.preventDefault();pick(x+dir[0],y+dir[1])}
  }
 })
 $('#cornerLo4').onclick=()=>pick(0,0)
 $('#cornerHi4').onclick=()=>pick(90,32)
 pick(x,y)
}
const heightPredictions=['不断提高','不断降低','先提高后降低','暂时无法判断']
const heightRows=data.scan
const rowAt4=h=>heightRows[(h-900)/5]
const bestMean4=heightRows.reduce((a,b)=>a[3]>=b[3]?a:b)
const bestLoss4=heightRows.reduce((a,b)=>a[4]<=b[4]?a:b)
const basicH4=heightRows.filter(r=>grade(r.slice(1))!=='未达标')
const advancedH4=heightRows.filter(r=>grade(r.slice(1))==='进阶达标')
function heightFigure4(h){
 const width=z=>(790-2*z/Math.tan(82.7*Math.PI/180))*.082,y=z=>174-z*.082
 const z=[0,180,180+h,400+h]
 return `<svg viewBox="0 0 264 205" role="img" aria-label="中间层高度 ${h} nm 的三层截面">
 <rect x="9" y="174" width="246" height="25" rx="3" fill="#d2e5eb"/>
 ${[0,1,2].map(j=>{const a=z[j],b=z[j+1];return `<path d="M${96-width(a)} ${y(a)} H${96+width(a)} L${96+width(b)} ${y(b)} H${96-width(b)} Z" fill="${j===1?'#16786e':'#a0c8d4'}" stroke="white"/>`}).join('')}
 <path d="M124 ${y(z[2])} H156m-6 0V${y(180)}m-12 0h18" stroke="#a45222" stroke-width="1.5" fill="none"/>
 <text x="161" y="${y(180+h/2)-4}" fill="#97461d">h₂ · TiO₂</text>
 <text x="161" y="${y(180+h/2)+15}">${h} nm</text>
 <text x="96" y="191" text-anchor="middle">SiO₂ 基底</text></svg>`
}
function heightRead4(h){
 const [,te,tm,avg,pdl]=rowAt4(h)
 return `<div class="hvals">${[['TE 最低',pct(te)+'%'],['TM 最低',pct(tm)+'%'],['平均效率',pct(avg)+'%'],['最大 PDL',db4(pdl)+' dB']].map(([l,v])=>`<div>${l}<b>${v}</b></div>`).join('')}</div><p>63 个工况初筛　<b>${grade([te,tm,avg,pdl])}</b></p>`
}
function heightPlot4(index,n,loss){
 const xs=j=>52+408*j/110,ys=v=>173-142*(v-(loss?0:60))/(loss?1.3:40)
 const keys=loss?[4]:[1,2,3],value=(r,k)=>r[k]*(loss?1:100),limit=loss ? .15:90
 const best=loss?bestLoss4:bestMean4, bx=xs((best[0]-900)/5),by=ys(value(best,loss?4:3)),cx=xs(index)
 const lines=keys.map(k=>`<polyline fill="none" stroke="${colors[k-1]}" stroke-width="2.4" points="${heightRows.slice(0,n).map((r,j)=>xs(j)+','+ys(value(r,k))).join(' ')}"/><circle cx="${cx}" cy="${ys(value(heightRows[index],k))}" r="4" stroke="white" fill="${colors[k-1]}"/>`).join('')
 return `<div class="hplot"><div>${keys.map(k=>`<b style="color:${colors[k-1]}">━ ${['TE 最低','TM 最低','平均效率','最大 PDL'][k-1]}</b>`).join('　')} ${loss?'（dB）':'（%）'}</div>
 <svg viewBox="0 0 482 222" role="img" aria-label="${loss?'最大 PDL':'衍射效率'}随中层高度的变化，当前高度 ${heightRows[index][0]} nm">
 ${n===111?basicH4.map(r=>`<rect x="${xs((r[0]-900)/5)-1.86}" y="30" width="3.74" height="144" fill="#d5f0dc"/>`).join(''):''}
 ${(loss?[0,.3,.6,.9,1.2]:[60,70,80,90,100]).map(t=>`<path d="M52 ${ys(t)}H460" stroke="#dae4df"/><text x="44" y="${ys(t)+5}" text-anchor="end">${t}</text>`).join('')}
 <path d="M52 ${ys(limit)}H460" stroke="#a34a22" stroke-width="1.7" stroke-dasharray="6 4"/>
 <text x="459" y="${ys(limit)-5}" text-anchor="end" fill="#953c17" stroke="white" stroke-width="3" paint-order="stroke">${loss?'0.15 dB':'90%'}</text>
 <path d="M${cx} 29V174" stroke="#223d4a" stroke-width="1.6"/>${lines}
 ${n===111?`<circle cx="${bx}" cy="${by}" r="6" fill="none" stroke="#233e39" stroke-width="1.5"/><text x="${bx}" y="${loss?by-14:20}" text-anchor="middle" stroke="white" stroke-width="4" paint-order="stroke">${loss?'PDL 最小':'平均最高'} · ${best[0]} nm</text>`:''}
 ${[900,1000,1100,1200,1300,1450].map(t=>`<text x="${xs((t-900)/5)}" y="193" text-anchor="middle">${t}</text>`).join('')}
 <text x="256" y="217" text-anchor="middle">中间层高度 h₂（nm）</text></svg></div>`
}
function heightLesson4(){
 const left=Math.max(0,3-d.trials.length)
 return `<div class="height4"><style>
 #lab4 .height4 h2{font-size:clamp(19px,2vw,23px);line-height:1.5;margin:26px 0 12px}
 #lab4 .height4 h2:first-child{margin-top:0}
 #lab4 .height4 details{border-bottom:1px solid #dae8de;padding:11px 0}
 #lab4 .height4 summary{cursor:pointer;color:#235d50;font-weight:600}
 #lab4 .height4 .hshell{border:1px solid #d4e5db;border-radius:14px;background:#f5f9f6;padding:16px;margin:14px 0}
 #lab4 .height4 .hpair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:16px;align-items:center}
 #lab4 .height4 .hpair svg{max-height:190px;width:100%;height:auto;font-size:15px}
 #lab4 .height4 .hvals{display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:14px}
 #lab4 .height4 .hvals b{display:block;color:#14554d;font-size:clamp(16px,1.65vw,21px);font-variant-numeric:tabular-nums}
 #lab4 .height4 input[type=range]{width:100%;display:block;accent-color:#116960;margin:12px 0}
 #lab4 .height4 .hchoices,#lab4 .height4 .actions{display:flex;flex-wrap:wrap;gap:8px 14px;justify-content:flex-start}
 #lab4 .height4 .hchoices label{display:inline-flex;gap:5px;align-items:center;margin:4px 0}
 #lab4 .height4 .hchoices input{width:auto;accent-color:#146f69}
 #lab4 .height4 .hplots{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,375px),1fr));gap:12px;margin-top:12px}
 #lab4 .height4 .hplot{background:white;border-radius:10px;font-size:13px;padding:8px}
 #lab4 .height4 .hplot svg{width:100%;height:auto;font-size:15px}
 #lab4 .height4 [hidden]{display:none!important}
 #lab4 .height4 button:disabled{opacity:.5;cursor:default}
 @media(max-width:560px){#lab4 .height4 .hpair{grid-template-columns:1fr;gap:4px}#lab4 .height4 .hshell{padding:10px}#lab4 .height4 .hpair svg{max-height:140px}}
 </style>
 <h2>4.1　为什么先改变一个参数？</h2>
 <p>初始结构的最低效率偏低，最大 PDL 也超过了 0.15 dB。我们先用<b>控制变量法</b>，只改变中间层高度 h₂，观察性能怎样变化。</p>
 <p>固定底宽 790 nm、底层高度 180 nm、顶层高度 220 nm 和底角 82.7°。周期仍为 1064 nm。</p>
 <p class="gn"><b>为什么减少工况？</b> 每改一次尺寸就要重新计算。这里先用 63 个工况观察高度变化的趋势。第 05 环节要反复比较大量结构，先用 9 个工况筛选。第 06 环节再回到第 03 环节的 3003 个工况，统一验收。</p>
 <details><summary>选读 · 为什么先看中间层？</summary><p>中间层是折射率较高的 TiO₂。改变它的高度会改变光在结构中积累的相位，影响不同方向的能量分配。由于侧壁倾斜，顶宽也会随高度变化。先看这一层，便于观察两种偏振是否同步改善。</p></details>
 <h2>4.2　中间层越高，衍射效率就越高吗？</h2>
 <p>先预测平均效率随高度变化的趋势。再拖动滑块，至少记录三个不同高度，比较你的预测和试算结果。</p>
 <div class="hchoices" role="radiogroup" aria-label="平均效率变化预测">${heightPredictions.map((p,j)=>`<label><input type="radio" name="predict4" value="${j}" ${d.prediction===j?'checked':''}>${p}</label>`).join('')}</div>
 <div class="hshell"><div class="hpair"><div id="manualShape">${heightFigure4(d.h)}</div><div id="manualRead">${heightRead4(d.h)}</div></div>
 <label>中间层高度 h₂　<output id="hv">${d.h} nm</output><input id="height" type="range" min="900" max="1450" step="5" value="${d.h}"></label>
 <div class="actions">${[1000,1100,1200,1300].map(h=>button(h,h+' nm',true)).join('')}${button('add','记录本次试算')}</div>
 <small id="trialHint4" role="status">${trialHint4()}</small></div>
 ${d.trials.length?comparison(d.trials.map(h=>[h+' nm',rowAt4(h).slice(1)])):''}
 <h2>4.3　怎样系统地寻找合适的高度？</h2>
 <p>从 900 nm 开始，每次增加 5 nm，直到 1450 nm，共检查 <b>111 个高度</b>。播放时依次读取每个高度的 RCWA 预计算结果，观察截面和曲线怎样一起变化。</p>
 <details><summary>选读 · 为什么先用 63 个工况？</summary><p>每个高度先取 9 个波长、7 个入射角，共 63 个工况，便于快速比较。第 03 步用了 3003 个工况，平均值可能略有不同。粗网格也可能漏掉局部低谷，第 06 步还要在密网格上复核。</p></details>
 <div class="actions">${button('scan',d.scan?'重新播放扫描':'开始扫描')}<span id="heightHint" role="status">${left&&!d.scan?'还需记录 '+left+' 个不同高度。':''}</span></div>
 <div id="heightStage" class="hshell" ${d.scan?'':'hidden'}>
 <div class="hpair"><div id="scanShape"></div><div id="scanRead"></div></div>
 <div class="actions"><button type="button" class="btn btn-secondary" id="hPause" hidden>暂停</button><button type="button" class="btn btn-secondary" id="hFinish" hidden>显示完整曲线</button><b id="hCount"></b></div>
 <label>联动游标　<output id="hValue"></output><input id="hCursor" type="range" min="900" max="1450" step="5" value="${d.h}"></label>
 <div class="hplots" id="scanPlots"></div>
 <small>虚线表示 90% 效率下限和 0.15 dB 的 PDL 上限。扫描完成后，浅绿色标出同时满足三项基本要求的采样点。拖动游标可比较同一高度的读数。</small></div>
 <div id="heightDiscussion" ${d.scan?'':'hidden'}>${d.scan?heightDiscussion4():''}</div></div>`
}
function trialHint4(){
 return '已记录 '+d.trials.length+' 个不同高度。'+(d.trials.includes(d.h)?'当前高度已记录，换一个高度试试。':'')
}
function heightDiscussion4(){
 return `<h2>4.4　哪一个高度最好？</h2><div class="gn" id="reflect4">${reflect4()}</div>
 <p>拖动联动游标，或直接跳到下列高度。比较平均效率最高点与最大 PDL 最小点，再看它们是否通过初筛。</p>
 <div class="actions">${[1100,bestLoss4[0],bestMean4[0],1300].map(h=>`<button type="button" class="btn btn-secondary" data-jump-height="${h}">${h} nm</button>`).join('')}</div>
 ${comparison([1100,bestLoss4[0],bestMean4[0],1300].map(h=>[h+' nm',rowAt4(h).slice(1)]))}
 <div class="gn">平均效率在 <b>${bestMean4[0]} nm</b> 最高。最大 PDL 在 <b>${bestLoss4[0]} nm</b> 最小，但此时 TE 最低效率为 ${pct(bestLoss4[1])}%，仍低于 90%。<br>在本次扫描中，${basicH4[0][0]}–${basicH4.at(-1)[0]} nm 之间的 ${basicH4.length} 个采样高度通过基本初筛，达到进阶目标的有 ${advancedH4.length} 个。</div>
 <details><summary>AI 辅助思考 · 换一个目标，选择会变吗？</summary><p>把上表交给 AI，请它分别以平均效率最高、最大 PDL 最小和满足全部基本要求为目标推荐高度。用游标核对它推荐的高度，找出它有没有忽略某一项指标。</p></details>
 <h2>4.5　只改变一个参数够吗？</h2>
 <p>以平均效率最高的高度作为单参数方案。把它和初始高度放在同一组 63 个工况下，逐项对照进阶目标。</p>
 ${table(['评价指标','初始 1100 nm','单参数 '+bestMean4[0]+' nm','进阶目标'],[['TE 最低效率',pct(rowAt4(1100)[1])+'%',pct(bestMean4[1])+'%','≥ 95%'],['TM 最低效率',pct(rowAt4(1100)[2])+'%',pct(bestMean4[2])+'%','≥ 95%'],['最大 PDL',db4(rowAt4(1100)[4])+' dB',db4(bestMean4[4])+' dB','≤ 0.05 dB']])}
 <p>只改变 h₂ 就能明显改善性能，但在当前范围和步长下，还没有找到满足进阶目标的高度。如果同时调整底宽、三层高度和底角，能否进一步提高最低效率并降低最大 PDL？</p>
 <details><summary>数学联系 · 从一元函数到多元函数</summary><p>固定其他尺寸后，平均效率可以写成一元函数 f(h₂)。五个尺寸都可变时，它就变成多元函数 F(w, h₁, h₂, h₃, β)。回顾实验二的梯度下降法，怎样选择搜索方向？怎样检查新方案满足几何约束和性能要求？</p></details>
 <p><b>下一步</b>　借助 AI 制订五参数联合优化方案，再用独立验证判断能否通过验收。</p>`
}
function manualHeight4(){
 $('#height').value=d.h
 $('#hv').textContent=d.h+' nm'
 $('#manualShape').innerHTML=heightFigure4(d.h)
 $('#manualRead').innerHTML=heightRead4(d.h)
 $('#trialHint4').textContent=trialHint4()
}
let heightTimer4
function stopHeight4(){clearInterval(heightTimer4);heightTimer4=undefined}
function drawHeight4(index,n=111){
 const h=heightRows[index][0]
 $('#scanShape').innerHTML=heightFigure4(h)
 $('#scanRead').innerHTML=heightRead4(h)
 $('#hValue').textContent=h+' nm'
 $('#hCursor').value=h
 $('#hCount').textContent=n+' / 111'
 $('#scanPlots').innerHTML=heightPlot4(index,n,false)+heightPlot4(index,n,true)
}
function bindHeight4(){
 if(d.scan)drawHeight4((d.h-900)/5)
 const cursor=$('#hCursor')
 cursor.oninput=ev=>{ev.stopPropagation();if(!cursor.disabled)drawHeight4((+cursor.value-900)/5)}
 $('#heightDiscussion').onclick=ev=>{
  const h=ev.target.closest('[data-jump-height]')?.dataset.jumpHeight
  if(h){drawHeight4((+h-900)/5);$('#heightStage').scrollIntoView({block:'center'})}
 }
}
function startHeight4(){
 if(!d.scan&&d.trials.length<3){$('#heightHint').textContent='请先记录三个不同的高度，还差 '+(3-d.trials.length)+' 个。';return}
 stopHeight4()
 const stage=$('#heightStage'),discussion=$('#heightDiscussion'),pause=$('#hPause'),finish=$('#hFinish'),cursor=$('#hCursor')
 let j=0
 stage.hidden=false;discussion.hidden=true;pause.hidden=false;finish.hidden=false;cursor.disabled=true
 pause.textContent='暂停'
 $('#heightHint').textContent='正在播放预计算数据'
 const end=()=>{
  stopHeight4();d.scan=true;save()
  pause.hidden=true;finish.hidden=true;cursor.disabled=false
  drawHeight4(110)
  discussion.innerHTML=heightDiscussion4();discussion.hidden=false
  $('#heightHint').textContent='扫描完成，拖动游标比较不同高度。'
  const scan=$('[data-g="scan"]')
  if(scan)scan.textContent='重新播放扫描'
 }
 const advance=()=>{
  if(i!==3||stage.isConnected===false){stopHeight4();return}
  if(++j>=110)end();else drawHeight4(j,j+1)
 }
 pause.onclick=()=>{
  if(heightTimer4!==undefined){stopHeight4();pause.textContent='继续';$('#heightHint').textContent='已暂停'}
  else{heightTimer4=setInterval(advance,75);pause.textContent='暂停';$('#heightHint').textContent='正在播放预计算数据'}
 }
 finish.onclick=end
 drawHeight4(0,1)
 stage.scrollIntoView?.({block:'center'})
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)end()
 else heightTimer4=setInterval(advance,75)
}
function step(){
 switch(i){
 case 0:return introPath()
 case 1:return buildLesson4()
 case 2:return assess4()
 case 3:return heightLesson4()
 case 4:return jointLesson()
 case 5:return verifyLesson6()
 }
}
const gridStages6=[[3,3],[7,5],[19,9],[31,17],[91,33]]
function grid6(k){
 const [nx,ny]=gridStages6[k],dx=450/(nx-1),dy=160/(ny-1)
 const dots=Array.from({length:nx},(_,j)=>`<circle cx="${60+j*dx}" cy="0" r="${Math.min(4,dx*.31)}"/>`).join('')
 return `<svg viewBox="0 0 560 235" role="img" aria-label="${nx} 个波长与 ${ny} 个入射角组成的采样网格">
 <defs><g id="waveRow6">${dots}</g></defs><rect x="60" y="20" width="450" height="160" fill="#eff7f4" stroke="#adcac3"/>
 <g fill="#218078">${Array.from({length:ny},(_,j)=>`<use href="#waveRow6" y="${20+j*dy}"/>`).join('')}</g>
 <g fill="#c45c28" stroke="white">${[20,100,180].map(y=>[60,285,510].map(x=>`<circle cx="${x}" cy="${y}" r="5"/>`).join('')).join('')}</g>
 <g text-anchor="middle"><text x="29" y="25">55°</text><text x="29" y="105">51°</text><text x="29" y="185">47°</text>
 <text x="60" y="207">1525</text><text x="285" y="207">1547.5</text><text x="510" y="207">1570</text><text x="285" y="230">波长（nm）</text></g></svg>
 <div style="text-align:center"><b>${nx} × ${ny} = ${nx*ny} 个工况</b>　${k===0?'初筛':k===4?'验证网格':'加密示意'}</div>`
}
function verifyLesson6(){
 if(!d.run)return `<p>先在第 05 环节完成一次搜索，选定要验证的结构。</p><a class="btn btn-primary" href="${url(4)}">去做联合优化</a>`
 const r=d.run.at(-1),x=r.slice(1,6)
 return `<h2>6.1 为什么还需要独立验证？</h2>
 <div style="${jointGrid};align-items:center"><div><p>第 05 环节用 3 个波长和 3 个入射角筛选方案。即使这 9 个工况全部达标，相邻采样点之间会不会出现效率低谷或 PDL 峰值？</p>
 <p><b style="color:#ab4f21">橙点</b>是初筛工况，<b style="color:#116960">绿点</b>是新增工况。加密网格，看看原来的采样点之间还可以检查哪些位置。</p>
 <button type="button" class="btn btn-secondary" id="mesh6">演示网格加密</button></div>
 <div id="grid6">${grid6(0)}</div></div>
 <h2>6.2 怎样进行独立验证？</h2>
 <p>锁定<b>${modes[d.weight]}</b>的五个尺寸，停止搜索。波长每隔 0.5 nm 取一点，入射角每隔 0.25° 取一点，逐点核对 TE、TM 正一级透射效率和 PDL。</p>
 <div style="${jointGrid};align-items:center"><div>${shape(x)}</div><div>${table(['固定参数','设计值'],labels.map((t,j)=>[t,x[j].toFixed(3)+(j===4?'°':' nm')]))}</div></div>
 <details><summary style="cursor:pointer">选读 · 为什么是 3003 个工况？</summary><p>计入两端，波长有 (1570 − 1525) / 0.5 + 1 = 91 个，入射角有 (55 − 47) / 0.25 + 1 = 33 个。两者独立组合，共 91 × 33 = 3003 个工况，包含初筛的 9 个点。</p></details>
 <details><summary style="cursor:pointer">选读 · 为什么还要提高计算精度？</summary><p>加密工况可以检查原先没有采到的位置。为了减小每个位置的数值误差，验证时还把 RCWA 截断阶数从 5 提高到 9，梯形切片总数从 30 增至 50。两者都会影响最差值，若结果接近门槛，还应继续检查收敛性。</p></details>
 <p>${d.legacyRun?'旧方案请返回第 05 环节重新搜索。':d.source==='差分进化回放'?'本页使用提前计算好的 RCWA 数据，进度条显示逐点验收进度。':'由本地服务重新计算固定结构的衍射性能。'}</p>
 <div id="checkArea6">${d.verified?'<b>已完成 3003 个工况的验证</b>':d.legacyRun?'':button('verify','开始独立验证')}</div>
 ${d.verified?verdict6(r)+compare6(x)+extension6():''}`
}
function bindVerify6(){
 const b=$('#mesh6'),box=$('#grid6')
 if(!b)return
 b.onclick=()=>{
  clearInterval(clock)
  let k=0
  const next=()=>{if(i!==5||box!==$('#grid6')){clearInterval(clock);return}
   box.innerHTML=grid6(k);if(k++===4){clearInterval(clock);b.textContent='重新演示网格加密'}}
  if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){k=4;next()}else{next();clock=setInterval(next,500)}
 }
}
function reviewRows6(rows){
 const area=$('#checkArea6')
 if(!area||!globalThis.requestAnimationFrame||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return true
 area.innerHTML='<progress id="progress6" max="3003" value="0" aria-label="工况验收进度" style="width:100%"></progress><span id="status6"></span>'
 const bar=$('#progress6'),label=$('#status6')
 let n=0,hits=0
 return new Promise(resolve=>{
  function tick(){
   if(i!==5||area!==$('#checkArea6'))return resolve(false)
   const end=Math.min(n+91,rows.length)
   for(;n<end;n++)if(qualifies4(...rows[n]))hits++
   bar.value=n;label.textContent=`已核对 ${n} / 3003 个工况　其中 ${hits} 个基本达标`
   if(n===rows.length)return resolve(true)
   setTimeout(tick,45)
  }
  tick()
 })
}
function verdict6(r){
 const rows=d.verified,s=metrics(rows),base=coverage4(rows),adv=coverage4(rows,true)
 const records=[0,1,3].map((j,t)=>{
  const loss=j===3,v=s[j],k=rows.findIndex(([a,b])=>(loss?pdl4(a,b):j?b:a)===v)
  const fail=loss?v>.15:v<.9,high=loss?v<=.05:v>=.95
  const diff=loss?v-(fail ? .15:.05):((fail ? .9:.95)-v)*100
  const val=a=>loss?a.toFixed(4)+' dB':pct(a)+'%'
  return [['TE 最低效率','TM 最低效率','最大 PDL'][t],loss?'≤ 0.15 dB':'≥ 90%',loss?'≤ 0.05 dB':'≥ 95%',d.legacyRun?'—':val(r[6+j]),val(v),`${1525+k%91*.5} nm / ${47+Math.floor(k/91)*.25}°`,high?'进阶达标':(fail?'基本未达标':'基本达标')+'，比'+(fail?'基本':'进阶')+(loss?'上限高 '+diff.toFixed(4)+' dB':'下限低 '+diff.toFixed(2)+' 个百分点')]
 })
 return `<h2 id="verdict6">6.3 优化结果能否通过验收？</h2>
 <div class="gn"><strong>${grade(s)} · ${modes[d.weight]}</strong><br>基本达标率 ${base.rate}（${base.n}/3003）　进阶达标率 ${adv.rate}（${adv.n}/3003）<br>${adv.n===3003?'全部验证点的两种效率均 ≥ 95%，PDL 均 ≤ 0.05 dB。':base.n===3003?'全部工况通过基本验收，还有 '+(3003-adv.n)+' 个工况未达到进阶要求。':'有 '+(3003-base.n)+' 个工况未通过基本验收。请查看下表中的限制因素。'}</div>
 <p>圆圈标出每项指标最差的一个工况。找一找，三项指标的最差位置相同吗？</p>
 ${maps(rows)}
 ${table(['指标','基本目标','进阶目标','初筛 · 9 点','验证 · 3003 点','最差工况','判断与差距'],records)}
 <p>每个工况必须同时满足三项要求。判断使用未格式化的数值。${button('csv','下载逐点数据',true)}</p>`
}
function compare6(x){
 const all=[data.initial,data.single,d.verified],names=['初始设计','单参数优化','联合优化'],t=results().map(r=>r[1]),colors6=['#637b90','#b96730','#147467']
 const bars=(title,v,scale,format)=>`<div style="padding:14px;border:1px solid #d7e6df;border-radius:12px"><b>${title}</b>${v.map((a,j)=>`<div style="display:grid;grid-template-columns:5.5em 1fr 6em;align-items:center;gap:6px;margin-top:9px;font-size:14px"><span>${names[j]}</span><div style="background:#eef3ef;border-radius:4px"><div style="background:${colors6[j]};height:13px;border-radius:4px;width:${100*a/scale}%"></div></div><span style="text-align:right">${format(a)}</span></div>`).join('')}</div>`
 const p=v=>pct(v)+'%',loss=t.map(a=>a[3])
 return `<h2>6.4 联合优化带来了多大的改善？</h2>
 <p>三种方案都用同一组 3003 个工况和相同的计算精度。单参数方案只把中间层高度改为 1205 nm。效率和达标率越高越好，最大 PDL 越低越好。</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:14px">${[start,[790,180,1205,220,82.7],x].map((a,j)=>`<div style="text-align:center"><b>${names[j]}</b>${shape(a)}</div>`).join('')}</div>
 <div style="${jointGrid}">${bars('TE 最低效率',t.map(a=>a[0]),1,p)}${bars('TM 最低效率',t.map(a=>a[1]),1,p)}${bars('最大 PDL（dB）',loss,Math.max(...loss),v=>v.toFixed(4))}${bars('基本达标率',all.map(rows=>coverage4(rows).n/3003),1,p)}</div>
 <p class="gn">${[0,1].map(j=>`相对${names[j]}，联合优化的 TE 最低效率${delta5((t[2][0]-t[j][0])*100,2)} 个百分点，TM 最低效率${delta5((t[2][1]-t[j][1])*100,2)} 个百分点，最大 PDL${delta5(loss[2]-loss[j],4)} dB。`).join('<br>')}</p>
 <details><summary style="cursor:pointer">查看三种方案的完整数据与两档达标率</summary>${comparison(results())}${rates4()}</details>
 <details><summary style="cursor:pointer">AI 辅助思考 · 哪些结论有数据支持？</summary><p>把三种方案的验证数据交给 AI，请它引用具体数值解释各项改善。再追问，仅凭这三组数据，能否断定某一种策略总是最好？</p>${aiStudy4(5)}</details>`
}
function extension6(){
 return `<h2>6.5 通过验证，就可以投入实际使用了吗？</h2>
 <details><summary style="cursor:pointer">选读 · 偏振一致性优先，最大 PDL 就一定最低吗？</summary>
 <p>对同一组 3003 个验证工况，均衡设计、效率优先和偏振一致性优先三次回放的最大 PDL 分别为 ${Object.keys(modes).map(k=>db4(metrics(checks[k])[3])+' dB').join('、')}。为什么偏振一致性优先的结果反而更高？</p>
 <p>权重只决定如何比较候选结构。三次搜索的起始种群不同，30 代内找到的最好方案也未必是全局最优。试想，怎样安排多次重复搜索，才能更公平地比较三种策略？</p></details>
 <p>3003 个点全部达标，能否保证采样点之间也处处达标？如果实际制成的光栅和图纸有偏差，结论还成立吗？</p>
 <details><summary style="cursor:pointer">选读 · 制造容差</summary><p>若中间层高度偏差为 ±10 nm，或底角偏差为 ±0.5°，可以分别改变一个尺寸，再比较最低效率和最大 PDL，判断允许的加工偏差。</p></details>
 <details><summary style="cursor:pointer">选读 · 鲁棒优化</summary><p>把多种可能的尺寸偏差也纳入搜索，比较不同扰动下的最差表现，寻找对制造误差不敏感的设计。</p></details>
 <details><summary style="cursor:pointer">选读 · 从数值仿真到实际器件</summary><p>离散采样不能证明整个连续范围都达标。可在最差点附近加密采样，再结合样品的实测尺寸、材料折射率和光谱测试检查模型。</p></details>
 <p>请在实验报告中引用验证数据说明方案的优点和限制。未达标也可以提交，请指出优先改进的指标。</p>`
}

function results(){return [['初始',metrics(data.initial)],['仅调 h₂ · 1205 nm',metrics(data.single)],['我的联合设计',metrics(d.verified)]]}
function rates4(){return table(["方案","基本达标率","进阶达标率"],[data.initial,data.single,d.verified].map((rows,j)=>[results()[j][0],...[false,true].map(a=>{const c=coverage4(rows,a);return c.rate+" ("+c.n+"/"+c.total+")"})]))}
// Same 3 × 3 grid and solver settings as grating4.evaluate_grating, M=5, slices 4/22/4.
const baseline5=[[.8518543579065555,.89245211991486,.9079552454739755,.20219575992756325],[.9414377368621077,.9430396241028325,.9684361370891725,.1117378414619179]]
const jointGrid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:14px'
function jointLesson(){
 const q=questions[4]
 return `<h2>5.1 为什么需要联合优化？</h2>
 <p>只调中间层高度时，平均效率在 <b>1205 nm</b> 最高，最大 PDL 在 <b>1130 nm</b> 最小。如果底宽、三层高度和底角都能改变，能否兼顾这两个目标？</p>
 <div style="${jointGrid};align-items:center"><div id="jointSketch">${shape(start)}</div><div>
 <strong>五个设计变量　w、h₁、h₂、h₃、β</strong><p>拖动滑块，观察五个尺寸同时变化时，光栅截面怎样改变。</p>
 <label>初始结构 → 示例结构<input style="width:100%" type="range" id="jointBlend" min="0" max="100" value="0"></label>
 <div id="jointSizes">${sizes5(start)}</div><small>这里只演示几何变化，示例结构尚未评价。</small></div></div>
 <section class="quiz"><h3>想一想　${q[1]}</h3>${q[2].map((s,j)=>`<label><input type="radio" name="g4" value="${j}" ${d.answer[4]===j?'checked':''}> ${s}</label>`).join('')}<p id="countHint" role="status">${countHint5()}</p></section>
 <h2>5.2 怎样借助 AI 制定优化方案？</h2>
 <p class="gn">你提出设计要求 → AI 建议搜索策略 → 你选择策略 → 优化算法反复调用 RCWA 评价结构 → 你独立验证</p>
 <label>我的提问<textarea id="prompt" rows="3" placeholder="我想设计怎样的光栅？哪些尺寸可以改变？怎样才算达标？">${e(d.prompt)}</textarea></label>
 <button type="button" class="aid-btn" data-aid="ask" data-source="custom">使用我的提问 ↗</button> <small>请粘贴到你使用的 AI 工具中，网页不会自动发送。</small>
 <details><summary style="cursor:pointer">参考提示词 · 先自己写，再对照补充</summary>${aiStudy4(4)}<p>${e(prompt.replace('调整底宽、三层高度与底角','底宽 500–1000 nm，底层和顶层高度各 50–500 nm，中层高度 600–1800 nm，底角 75°–90°'))}</p></details>
 <h2>5.3 怎样选择优化目标？</h2>
 <p>你预测哪种策略最有可能让所有工况同时达标？先比较 AI 的建议和自己的判断，再选择一种策略。</p>
 <div class="actions">${Object.entries(modes).map(([k,t])=>button(k,t,d.weight!==k)).join('')}</div>
 <p class="gn">${modes[d.weight]} · ${{A:'兼顾最低效率、平均效率和最大 PDL。',B:'优先提高两种偏振中较低的效率，留意 PDL 是否超限。',C:'优先降低最大 PDL，留意两种偏振的最低效率。'}[d.weight]}</p>
 <label>AI 的建议与我的选择理由<textarea id="ai" rows="2" placeholder="我预测……因为……。我采纳或质疑了 AI 的哪条建议？未使用 AI 时请说明自己的依据。">${e(d.ai)}</textarea></label>
 <details><summary style="cursor:pointer">选读 · 优化器怎样比较两个方案？</summary><p>每次用 9 个工况计算最低效率、平均效率和最大 PDL。把效率写成 0 到 1 的小数，最小化 a(1 − 最低效率) + b(1 − 平均效率) + c × 最大 PDL / (5 dB)。5 dB 是评分尺度，不是验收上限。三种策略的权重 (a, b, c) 分别为 A (0.5, 0.2, 0.3)、B (0.7, 0.2, 0.1)、C (0.3, 0.2, 0.5)。各自从已有候选结构附近开始搜索，权重较大不保证该指标最终最优。</p></details>
 <h2>5.4 计算机怎样寻找更好的设计？</h2>
 <p>每一代，优化算法提出一批新结构，用 RCWA 计算衍射效率，再按所选策略保留较优方案。观察目标函数下降时，最低效率和最大 PDL 是否总是一起改善。</p>
 <details><summary style="cursor:pointer">选读 · 差分进化怎样产生新结构？</summary><p>把每个结构写成五个尺寸组成的向量。算法利用两个候选向量的差来调整另一个向量，再与原方案交换部分尺寸。满足尺寸约束且评分更低的方案可以替代原方案。曲线记录每代最优值，水平段表示暂未找到更好的方案。</p><p>每个候选结构在 1525、1547.5、1570 nm 和 47°、51°、55° 的全部 9 种组合上评价。三种策略的起始种群不同，结果差异也受初值影响。</p></details>
 <p><small>回放 30 代预先计算的搜索记录。选择策略会切换记录，提问内容不会改变算法。更换策略后需重新验证。</small></p>
 <div id="jointActions" class="actions">${jointButtons()}</div>
 <div id="history">${historyView()}</div>`
}
function sizes5(x){return x.map((v,k)=>labels[k]+' '+v.toFixed(3)+(k===4?'°':' nm')).join('　')}
function countHint5(){return d.answer[4]==null?'':(d.answer[4]===2?'答对了。':'再想一想，每增加一个参数，组合数就乘以 20。')+'20⁵ = 3 200 000。逐一试算代价很高，怎样减少试算次数？'}
function bindJoint(){
 const b=$('#jointBlend')
 b.oninput=ev=>{ev.stopPropagation();const x=start.map((v,j)=>v+([680,125,1240,300,87][j]-v)*b.value/100)
 $('#jointSketch').innerHTML=shape(x);$('#jointSizes').textContent=sizes5(x)}
}
function jointButtons(){return button('play',d.run?'重新播放':'开始优化 · 回放 30 代')+button('custom','从第 2 步尺寸实时优化',true)}
function plot5(rows,n,cols,title,limit){
 const val=(r,c)=>r[c]*(c===6||c===7?100:1)
 const vs=rows.flatMap(r=>cols.map(c=>val(r,c)))
 if(limit)vs.push(limit)
 const lo=Math.min(...vs),hi=Math.max(...vs),pad=Math.max((hi-lo)*.12,.0001)
 const X=k=>60+316*k/Math.max(rows.length-1,1),Y=v=>158-136*(v-lo+pad)/(hi-lo+2*pad)
 const ticks=[lo,(lo+hi)/2,hi],tint=['#116960','#b75322']
 return `<div style="min-width:0"><strong>${title}</strong><svg style="display:block;width:100%" viewBox="0 0 400 200" role="img" aria-label="${title.replace(/<[^>]*>/g,'')}">
 ${ticks.map(v=>`<path d="M60 ${Y(v)}H376" stroke="#d8e4e1"/><text x="54" text-anchor="end" y="${Y(v)+4}">${v.toFixed(limit===90?2:limit?3:4)}</text>`).join('')}
 ${limit?`<path d="M60 ${Y(limit)}H376" stroke="#955072" stroke-dasharray="5 4"/>`:''}
 ${cols.map((c,j)=>`<polyline fill="none" stroke="${tint[j]}" stroke-width="2.5" points="${rows.slice(0,n).map((r,k)=>X(k)+','+Y(val(r,c))).join(' ')}"/><circle cx="${X(n-1)}" cy="${Y(val(rows[n-1],c))}" r="4" fill="${tint[j]}"/>`).join('')}
 <path d="M60 10V163H376" fill="none" stroke="#7b9690"/><text x="60" y="184">${rows[0][0]}</text><text x="218" y="184" text-anchor="middle">迭代轮次</text><text x="376" y="184" text-anchor="end">${rows.at(-1)[0]}</text></svg></div>`
}
function historyView(n=d.run?.length,rows=d.run){
 if(!rows)return ''
 if(rows===d.run&&d.legacyRun)return '<p>旧记录缺少逐点 PDL，请重新播放后再比较。</p>'
 const r=rows[n-1],s=r.slice(6,10),x=r.slice(1,6)
 return `<div class="gn"><strong>${modes[d.weight]} · 第 ${r[0]} / ${rows.at(-1)[0]} 轮</strong>　9 工况初筛 · ${grade(s)}<br>${sizes5(x)}<br>最低 TE ${pct(s[0])}%　最低 TM ${pct(s[1])}%　最大 PDL ${db4(s[3])} dB　目标函数 ${r[10].toFixed(5)}</div>
 <div style="${jointGrid};grid-template-columns:repeat(auto-fit,minmax(min(100%,max(42%,300px)),1fr));margin-top:14px">
 <div style="min-width:0"><strong>当前最优结构</strong><div style="max-width:245px;margin:auto">${shape(x)}</div></div>
 ${plot5(rows,n,[10],'目标函数 · 越低越好')}
 ${plot5(rows,n,[6,7],'<span style="color:#116960">TE</span> / <span style="color:#b75322">TM</span> 最低效率（%）',90)}
 ${plot5(rows,n,[9],'最大 PDL（dB）',.15)}</div>
 <small>虚线为基本要求，最低效率 ≥ 90%，最大 PDL ≤ 0.15 dB。</small>
 ${n===rows.length?`<h2>5.5 联合优化一定更好吗？</h2>
 <p>三种结构均按相同的 9 个工况和计算精度评价。单参数方案采用第 04 环节平均效率最高的高度。这里的初筛结果不能代替最终验收。</p>
 ${comparison([['初始设计',baseline5[0]],['单参数 · 1205 nm',baseline5[1]],['联合 · '+modes[d.weight],s]])}
 <p>与单参数方案相比，联合设计的最低效率${delta5(100*(Math.min(s[0],s[1])-Math.min(...baseline5[1].slice(0,2))),2)} 个百分点，最大 PDL${delta5(s[3]-baseline5[1][3],4)} dB。</p>
 <div class="gn">如果 9 个工况都达标，两个采样点之间也一定达标吗？请固定这组尺寸，在第 06 环节用 3003 个工况独立验证。</div>`:''}`
}
function delta5(v,n){return (v>=0?'提高':'降低')+Math.abs(v).toFixed(n)}
function responses(){
 return questions.map((q,j)=>d.done[j]?q[2][d.answer[j]]:'待确认')
}
function reportIssue(){
 if(pending)return '计算进行中，请等本轮计算完成再提交。'
 if(d.legacyRun)return '旧版方案缺少逐点 PDL，请重新完成第 05 环节搜索和第 06 环节验证。'
 if(count()!==6||!d.run||!d.verified)return '请完成六个环节和独立验证。'
 if(!d.note.trim())return '请先填写设计评价与心得。'
 if(d.note.length>50000)return '设计评价与心得最多 50000 个字符。'
 if(d.prompt.length+d.ai.length+1>50000)return '第 5 步的提问与建议合计最多 49999 个字符。'
 return ''
}
function report(){
 return ['实验四　人工智能辅助光栅设计','周期 1064 nm | 1525–1570 nm × 47°–55° | 空气侧正一级透射',
 '参数顺序　w / h₁ / h₂ / h₃ / β','初始　'+dimensions(start),'第 2 步探索　'+dimensions(d.x),'平均效率趋势预测　'+(heightPredictions[d.prediction]||'未填写'),'记录高度（nm）　'+d.trials.join('、'),
 ...d.trials.map(h=>'试算 '+h+' nm（63 个工况，TE 最低 / TM 最低 / 平均 / 最大 PDL）　'+summary(rowAt4(h).slice(1))),
 '波长探索　'+d.wave+' nm',...(d.trial?['第 2 步 63 点试算　'+summary(d.trial)]:[]),
 'AI 提问　'+d.prompt,'建议与判断　'+d.ai,'策略　'+modes[d.weight]+'　'+(d.source||''),'我的方案　'+(d.run?dimensions(d.run.at(-1).slice(1,6)):'待设计'),
 '基本目标　各工况 TE、TM ≥ 90%，PDL ≤ 0.15 dB。进阶目标　各工况 TE、TM ≥ 95%，PDL ≤ 0.05 dB。','独立验证　TE 最低 / TM 最低 / 平均效率 / 最大 PDL（dB）',...(d.verified?results().map(([k,v],j)=>k+'　'+summary(v)+'　'+coverageText4([data.initial,data.single,d.verified][j])):['待验证']),
 ...responses().map((answer,j)=>titles[j]+'　'+answer),'设计评价与心得　'+d.note].join('\n')
}
function tasks5(){
 return [[d.answer[4]===2,'回答组合数问题','[name="g4"]'],[!!d.prompt.trim(),'填写我的提问','#prompt'],[!!d.ai.trim(),'记录建议与选择理由','#ai'],[!!d.run,'完成联合优化','#jointActions button'],[!!d.done[4],'确认本环节','[data-g="check"]']]
}
function list5(){
 return tasks5().map(([done,name,selector],j)=>done?`<span style="color:#176655">✓ ${name}</span>`:`<button type="button" data-task5="${j}" style="background:none;border:0;color:#93461b;font:inherit;text-decoration:underline;cursor:pointer;padding:0">待办 · ${name}</button>`).join('')
}
function refresh5(){if(i===4&&$('#tasks5'))$('#tasks5').innerHTML=list5()}
function reflect4(){
 const p=heightPredictions[d.prediction]
 return `<b>回顾预测</b>　${p?'你的选择是“'+p+'”。':'你没有填写预测。'}在这 111 个采样高度中，平均效率先升高后降低，在 ${bestMean4[0]} nm 达到 ${pct(bestMean4[3])}%。${d.prediction===2?'预测与扫描结果一致。再看最大 PDL 的最低点在哪里。':'比较峰值两侧的曲线，为什么增加中间层高度不一定能提高效率？'}`
}
function preflight7(){
 const missing=titles.slice(0,6).flatMap((t,j)=>d.done[j]?[]:[`<a href="${url(j)}">补做「${t}」${j===4?'（'+tasks5().filter(a=>!a[0]).map(a=>a[1]).join('、')+'）':''}</a>`])
 if(!d.run&&d.done[4])missing.push(`<a href="${url(4)}">完成联合优化</a>`)
 if(!d.verified&&d.done[5])missing.push(`<a href="${url(5)}">完成独立验证</a>`)
 if(d.legacyRun)missing.push(`<a href="${url(4)}">${reportIssue()}</a>`)
 if(!d.note.trim())missing.push('<button type="button" data-reflect7 style="color:#89451c;cursor:pointer;border:0;background:none;text-decoration:underline;font:inherit;padding:0">填写第 5 部分的总结与反思</button>')
 if(d.note.length>50000||d.prompt.length+d.ai.length+1>50000)missing.push(reportIssue())
 return `<b>提交前检查　${count()} / 6 个环节已确认</b>${missing.length?'<div style="display:grid;justify-items:start;gap:5px;margin-top:6px">'+missing.join('')+'</div>':'　内容已齐，可以保存报告。'}`
}
function finalView(){
 const x=d.run?.at(-1).slice(1,6),s=d.verified&&metrics(d.verified),runs=d.run
 const params=[start,d.x,[790,180,1205,220,82.7],x]
 const cards=s?[['最低 TE',pct(s[0])+'%'],['最低 TM',pct(s[1])+'%'],['最大 PDL',db4(s[3])+' dB'],['基本达标率',coverage4(d.verified).rate]]:[]
 const chapter=(j,t)=>`<h3 class="rtitle"><span>0${j}</span>${t}</h3>`
 const record=(t,value)=>`<div><strong>${t}</strong><div class="rtext">${e(value||'尚未填写')}</div></div>`
 return `<article class="report7">
 <style>
 #lab4 .report7{line-height:1.8;overflow-wrap:anywhere}
 #lab4 .report7 .rtitle{display:flex;align-items:center;gap:12px;border-top:1px solid #d6e5dd;padding-top:24px;margin:32px 0 14px;font-size:21px;break-after:avoid}
 #lab4 .report7 .rtitle span{font:600 15px system-ui;color:#116960;background:#e6f3ed;border-radius:8px;padding:6px 9px}
 #lab4 .report7 .rhero{padding:20px clamp(14px,3vw,28px);border-radius:16px;background:linear-gradient(110deg,#103f3e,#196557);color:white}
 #lab4 .report7 .rstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,146px),1fr));gap:12px;margin-top:14px}
 #lab4 .report7 .rstats div{border-left:2px solid #80c8ae;padding-left:12px;color:#d6f4e9;font-size:14px}
 #lab4 .report7 .rstats b{display:block;color:white;font-size:21px}
 #lab4 .report7 .rtext{white-space:pre-wrap;padding:12px 15px;border-radius:10px;background:#f3f7f5;margin:6px 0 15px;max-height:300px;overflow:auto}
 #lab4 .report7 .rpair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;align-items:start}
 #lab4 .report7 .rpair>*{min-width:0}
 #lab4 .report7 .rprint{display:none}
 #lab4 .report7 .gt{overflow-wrap:normal}
 #lab4 .report7 summary{cursor:pointer}
 @media print{
 #lab4 .report7 .noprint,#lab4 .report7 details,#lab4 .report7 #receipt{display:none!important}
 #lab4 .report7 .rprint{display:block;white-space:pre-wrap}
 #lab4 .report7 .rhero,#lab4 .report7 .rhero *{color:black!important;background:white!important}
 #lab4 .report7 .rtext,#lab4 .report7 .gt{max-height:none;overflow:visible}
 #lab4 .report7 table{min-width:0;width:100%;font-size:10pt}
 #lab4 .report7 th,#lab4 .report7 td{padding:4px;white-space:normal}
 #lab4 .report7 .rpair{grid-template-columns:1fr 1fr}
 #lab4 .report7 .rpair,#lab4 .report7 .gt,#lab4 .report7 .maps{break-inside:avoid}
 }
 </style>
 <div class="rhero"><div>实验四　/　光通信器件设计</div><div style="font-size:23px;font-weight:650">${x?modes[d.weight]:'三层梯形光栅'} · ${s?grade(s):'待验证'}</div>
 ${s?`<div class="rstats">${cards.map(([t,v])=>`<div>${t}<b>${v}</b></div>`).join('')}</div>`:''}</div>
 <div id="preflight7" class="gn noprint" role="status">${preflight7()}</div>
 ${chapter(1,'实验目的与设计要求')}
 <p>设计周期为 1064 nm 的三层梯形光栅，用正一级透射光分离不同波长的信号。光从空气侧入射，基底为半无限 SiO₂。波长 1525–1570 nm，入射角 47°–55°，顶宽至少 100 nm。</p>
 ${table(['验收等级','TE 和 TM 正一级效率','PDL','工况达标率'],[['基本','均 ≥ 90%','≤ 0.15 dB','100%'],['进阶','均 ≥ 95%','≤ 0.05 dB','100%']])}
 ${chapter(2,'光栅结构与设计参数')}
 <div class="rpair"><div><b>${x?'联合优化方案':'初始结构'}</b>${shape(x||start)}</div>
 <div>${table(['参数','初始','单参数','联合优化'],labels.map((t,j)=>[t+(j===4?' (°)':' (nm)'),...[params[0],params[2],x].map(a=>a?a[j].toFixed(3):'—')]))}
 <small>单参数方案取平均效率最高的扫描高度。第 02 环节自由探索的尺寸单独记录。</small></div></div>
 <details><summary>查看波长探索与自由搭建记录</summary>入射角 51°，波长 ${d.wave} nm。<br>${sizes5(d.x)}${d.trial?'<br>第 2 步 63 点试算（TE 最低 / TM 最低 / 平均效率 / 最大 PDL）　'+summary(d.trial):''}</details>
 ${chapter(3,'优化过程与结果分析')}
 <p>单参数扫描用 63 个工况观察趋势，联合优化用 9 个工况筛选候选方案，最后在相同的 3003 个工况下比较三种设计。</p>
 ${d.scan?`<div class="rpair">${heightPlot4((bestMean4[0]-900)/5,111,false)}${heightPlot4((bestLoss4[0]-900)/5,111,true)}</div><p>${reflect4()}</p>`:'<p>完成第 04 环节后显示高度扫描曲线。</p>'}
 ${d.trials.length?`<details><summary>手动试算记录 · ${d.trials.length} 个高度</summary>${comparison(d.trials.map(h=>[h+' nm',rowAt4(h).slice(1)]))}</details>`:''}
 ${runs&&!d.legacyRun?`<h4>${modes[d.weight]} · ${e(d.source||'联合优化')}</h4><div class="rpair">${plot5(runs,runs.length,[10],'目标函数随迭代的变化')}${plot5(runs,runs.length,[9],'最大 PDL（dB）',.15)}</div>`:''}
 ${s?`<h4>独立验证 · 91 个波长 × 33 个入射角</h4>${comparison(results())}${rates4()}<p>与初始结构相比，联合设计的最低效率${delta5(100*(Math.min(s[0],s[1])-Math.min(...metrics(data.initial).slice(0,2))),2)} 个百分点，最大 PDL${delta5(s[3]-metrics(data.initial)[3],4)} dB。</p>${maps(d.verified)}`:'<p>完成第 06 环节后显示验收结果和热力图。</p>'}
 ${chapter(4,'AI 辅助设计记录')}
 ${record('我的提问',d.prompt)}${record('AI 的建议与我的选择理由',d.ai)}
 <div class="noprint"><a href="${url(4)}">返回第 05 环节核对记录</a>${aiStudy4(6)}</div>
 ${chapter(5,'实验总结与反思')}
 ${d.previousNote4?`<details class="noprint"><summary>查看上一方案的心得草稿（不计入本次报告）</summary><p>${e(d.previousNote4.label)}</p><div class="rtext">${e(d.previousNote4.text)}</div></details>`:''}
 <label class="noprint">设计评价与心得<textarea id="note" rows="6" placeholder="引用数据说明哪项指标改善最多。你如何验证 AI 的建议？如果存在加工偏差，下一步准备怎样检查？">${e(d.note)}</textarea></label>
 <div id="printNote7" class="rprint">${e(d.note||'尚未填写')}</div>
 <details><summary>查看六个环节的随堂判断</summary>${table(['环节','我的回答'],responses().map((a,k)=>[titles[k],e(a||'待确认')]))}</details>
 <div class="noprint"><p id="saveHint7">${e(reportIssue()||'已完成提交前检查。')}</p>
 <div class="actions">${button('submit','保存报告到本机')}${button('download','下载文字报告',true)}${button('print','打印 / 保存 PDF',true)}</div>
 <p id="receipt" role="status">${d.final?'报告已保存到本机 · '+new Date(d.final).toLocaleString()+'。':d.reportDirty?'报告内容已更新，请重新核对并保存。':'草稿保存在当前浏览器。'}</p>
 <small>${globalThis.courseAPI?.student?'正式提交请使用页面上方的「提交报告给教师」。本机保存不会发送给教师。':'当前为本机练习。正式提交请先从实验总览登录。'}</small></div></article>`
}
function quiz(){
 const q=questions[i]
 if(i===5&&!d.verified)return ''
 if(i===4)return `<section class="quiz"><h3>本环节任务清单</h3><div id="tasks5" style="display:grid;justify-items:start;gap:6px;margin:12px 0">${list5()}</div>${button('check',d.done[i]?'重新批阅':'确认提交并批阅')}<p role="status" id="feedback">${feedback||(d.done[i]?'已确认。':'')}</p></section>`
 return `<section class="quiz"><h3>随堂判断　·　${q[1]}</h3>${q[2].map((s,j)=>`<label><input type="radio" name="g4" value="${j}" ${d.answer[i]===j?'checked':''}> ${s}</label>`).join('')}${button('check',d.done[i]?'重新批阅':'确认提交并批阅')}<p role="status" id="feedback">${feedback||(d.done[i]?'回答正确，已确认。'+q[4]:'')}</p></section>`
}
export function optics(page){
 clearInterval(clock);frame5=0;i=page==='extension'?5:Math.max(0,ids.indexOf(page));feedback='';message=''
 return `<div id="lab4" class="course-page"><div class="course-heading"><div><a class="back-link" href="#/home">${icon('back',15)}实验总览</a><div class="course-title-row"><span class="experiment-pill">实验四</span><span class="course-category">光通信 · 工程设计</span></div><h1>人工智能辅助光栅设计</h1><p>从分离光信号出发，设计一块高效率、低偏振敏感性的透射光栅。</p></div><div class="course-progress"><div class="progress-text">实验进度<strong id="count4"></strong></div><div class="progress-track"><span id="bar4"></span></div></div></div><nav class="chapter-nav" aria-label="实验四学习步骤"></nav><section class="panel" id="work4"></section><div class="stage-navigation">${i?`<a href="${url(i-1)}">← ${titles[i-1]}</a>`:'<span></span>'}<a class="next-step" href="${i===6?'#/home':url(i+1)}">${titles[i+1]||'实验总览'} →</a></div></div>`
}
function progress(){
 $('#count4').textContent=count()+' / 6 已确认';$('#bar4').style.width=count()/6*100+'%'
 $('.chapter-nav').innerHTML=titles.map((t,j)=>`<a class="chapter ${j===i?'current':''} ${d.done[j]?'done':''}" href="${url(j)}" ${j===i?'aria-current="step"':''}>${j===6?'':`<span>${'0'+(j+1)}</span>`}${t}${j!==6&&d.done[j]?' ✓':''}</a>`).join('')
 const nav=$('.chapter-nav');nav.scrollLeft=Math.max(0,nav.querySelector('.current').offsetLeft-nav.offsetLeft-nav.clientWidth/2)
}
function aiStudy4(step){
 const tips=[
  "如果 AI 把光栅比作分拣器，你会怎样解释它按什么来分？让 AI 补全这个比喻，再拖动波长滑块，观察光束落在哪个接收位置。",
  "从截面图里找出两侧的小直角三角形。可以请 AI 提醒你底角的对边和邻边分别是哪一段，再自己算顶宽，与图中数值核对。",
  "给 AI 出一道题，让它编两组平均效率相同、最低效率不同的数据。再看自己的 TE、TM 结果，哪项指标最值得警惕？",
  "把扫描结果中的几个高度和对应指标列给 AI，请它分别按平均效率和最大 PDL 排序。回到曲线上找出两个最优点，位置重合吗？",
  "先自己写一版设计要求，让 AI 扮演接手任务的工程师，只追问还缺哪些参数范围、单位和验收条件。补齐后再运行设计。",
  "把粗采样和加密采样的结果并排列出。请 AI 解释最差效率为什么可能改变，再核对两次验证使用的结构尺寸是否一致。",
  "请 AI 扮演验收人员，找出报告中缺少依据的一项判断。用独立验证得到的最低效率、最大 PDL 和工况达标率回应它。"
]
 const notice=step===tips.length-1?'<div class="ai-use-notice" style="border-top:1px solid #cbded3;margin-top:10px;padding-top:10px"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实记录使用的工具、用途和核验过程。未使用 AI 时，使用次数填 0。</div>':''
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8"><span>${tips[step]}</span>${notice}<button type="button" data-aid="ask" class="aid-btn">使用本节提示提问 ↗</button></div>`
}
function show(){
 stopHeight4()
 if(!$('#work4'))return
 progress()
 $('#work4').innerHTML=`${i>=1&&i<=5?task4(true):''}${i===0?pulseLesson():i<=5?'':'<h2>'+(i===6?'光栅设计实验报告':questions[i][0])+'</h2>'}${i===6?finalView():step()}<p class="${pending?'gn':'bad'}" role="status" id="msg4">${pending||message}</p>${i===6?'':quiz()}`
 if(i===0){bindPulse();bindPower4()}
 paint(i===2?data.initial:d.verified)
 if(i===2)bindAssess4()
 if(i===3)bindHeight4()
 if(i===4)bindJoint()
 if(i===5&&d.run)bindVerify6()
 if(document.querySelector('#lab4')?.hasAttribute?.('data-submitted'))globalThis.courseAPI?.lockOptics?.()
}
function resetRun(){
 if(d.run&&d.note.trim()){
   d.previousNote4={label:modes[d.weight]+' · '+sizes5(d.run.at(-1).slice(1,6)),text:d.note}
   d.note=''
 }
 delete d.legacyRun;delete d.run;delete d.verified;delete d.source;invalidate(4,5)
}
function validCalculation4(action,v,x){
 const stats=s=>s.length===4&&s.every(Number.isFinite)&&s.every((n,j)=>n>=0&&(j===3||n<=1.000001))
 if(!Array.isArray(v))return false
 if(action==='trial')return stats(v)
 if(action==='verify')return v.length===3003&&v.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isFinite(n)&&n>=0&&n<=1.000001))
 return v.length===9&&v.every((r,j)=>{
   if(!Array.isArray(r)||r.length!==11||!r.every(Number.isFinite)||r[0]!==j||!stats(r.slice(6,10)))return false
   const dims=r.slice(1,6)
   return top(dims)>=100&&dims.every((n,k)=>n>=limits[k][0]&&n<=limits[k][1])&&(j?r[10]<=v[j-1][10]:dims.every((n,k)=>n===x[k]))
 })
}
function ready(){
 return [true,top(d.x)>=100,d.base,d.scan&&(d.trials.length>=3||d.done[3]),d.run&&d.ai.trim()&&d.prompt.trim(),d.verified][i]
}
async function compute(action){
 if(action==='verify'&&d.legacyRun){message='当前是旧版方案。请在第 05 步重新搜索，再验证新方案。';show();return}
 if(action==='verify'&&d.source==='差分进化回放'){
   const rows=checks[d.weight]
   if(!await reviewRows6(rows))return
   d.verified=rows;invalidate(5);save();show();$('#verdict6')?.scrollIntoView?.({block:'start'});return
 }
 if(location.protocol==='file:'){message='实时计算请双击「启动实验四.cmd」。离线学习请用第 5 步的联合搜索回放。';show();notify(message);return}
 const x=action==='verify'?d.run.at(-1).slice(1,6):d.x
 if(globalThis.courseAPI&&!globalThis.courseAPI.student){message='请登录后再使用实时计算，或选择预计算回放。';show();return}
 if(top(x)<100){message='请回到搭建光栅，先让顶宽达到 100 nm。';show();return}
 pending=action==='verify'?'正在计算 3003 个工况，通常需要几十秒，请稍候…':'正在运行本地光栅计算…'
 show()
 try{
 const res=await bridge.compute('/lab4',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,x,weight:d.weight}),signal:AbortSignal.timeout(240000)})
 if(!res.ok){
   const info=await res.json().catch(()=>({}))
   throw Error(info.message||'计算服务返回 HTTP '+res.status)
 }
 const v=await res.json()
 if(!validCalculation4(action,v,x))throw Error('返回的数据不完整或与当前结构不匹配，请重新计算。')
 if(action==='trial'){d.trial=v;markDraft7()}
 if(action==='optimize'&&(d.source!=='实时优化'||d.legacyRun||JSON.stringify(v)!==JSON.stringify(d.run))){resetRun();d.run=v;d.source='实时优化'}
 if(action==='verify'){d.verified=v;invalidate(5)}
 save()
 }catch(err){
   message=err.name==='TimeoutError'?'计算超时，请稍后重试。':'计算未完成。'+err.message
   if(!globalThis.courseAPI)message+=' 请检查本地实验四计算服务。'
 }
 finally{pending='';show()}
}
let frame5=0
function play(){
 clearInterval(clock);$('#feedback').textContent=''
 const rows=data[d.weight], box=$('#history'),bar=$('#jointActions')
 let n=0,paused=false
 bar.innerHTML=button('pause5','暂停',true)+button('finish5','直接查看结果',true)+button('play','重新播放',true)
 const draw=()=>{
   if(i!==4||box!==$('#history')){clearInterval(clock);return}
   frame5=++n
   if(n===rows.length){
     clearInterval(clock);frame5=0
     if(d.source!=='差分进化回放'||!d.run||d.legacyRun){resetRun();d.run=rows;d.source='差分进化回放';save();progress()}
     bar.innerHTML=jointButtons();refresh5()
   }
   box.innerHTML=historyView(n,rows)
 }
 const resume=()=>{clock=setInterval(draw,420)}
 const pause=$('[data-g="pause5"]')
 pause.onclick=ev=>{ev.stopPropagation();paused=!paused;clearInterval(clock);if(!paused)resume();pause.textContent=paused?'继续':'暂停'}
 $('[data-g="finish5"]').onclick=ev=>{ev.stopPropagation();n=rows.length-1;draw()}
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)n=rows.length-1
 draw();if(n<rows.length)resume()
}
export function bindOptics(render,toast){
 notify=toast;d.last=i;show()
 const root=document.querySelector('#lab4')
 const locked=()=>root.hasAttribute?.('data-submitted')
 root.oninput=ev=>{
 if(ev.target.id==='pulseBits'||ev.target.id==='demoTE4'||ev.target.id==='demoTM4')return
 const t=ev.target
 if(locked())return
 if(pending){show();return}
 if(t.name==='g4'){d.answer[i]=+t.value;if(i===4)$('#countHint').textContent=countHint5();invalidate(i);$('#feedback').textContent='';progress()}
 if(t.id==='wave'){if(d.wave!==+t.value)markDraft7();d.wave=+t.value;$('#beam').innerHTML=beam()}
 if(t.dataset.x!=null){d.x[+t.dataset.x]=+t.value;t.nextElementSibling.textContent=t.value;$('#shape').innerHTML=liveUnit4(d.x);$('#checkWidth4').innerHTML=geometry4(d.x);delete d.trial;$('#trial').textContent='';invalidate(1);if(d.source==='实时优化')resetRun();progress();$('#feedback').textContent=''}
 if(t.id==='height'){d.h=+t.value;manualHeight4()}
 if(t.name==='predict4'){d.prediction=+t.value;markDraft7();if(d.scan&&$('#reflect4'))$('#reflect4').innerHTML=reflect4()}
 if(['ai','prompt','note'].includes(t.id)){
 if(t.id==='note'){
   const check=$('.course-link input[type=checkbox]')
   if(check)check.checked=false
 }
 d[t.id]=t.value;markDraft7();if(i===4){invalidate(4);progress();$('#feedback').textContent=''}else{$('#printNote7').textContent=d.note||'尚未填写';$('#preflight7').innerHTML=preflight7();$('#saveHint7').textContent=reportIssue()||'已完成提交前检查。';$('#receipt').textContent='草稿已修改，请重新核对并保存。'}}
 refresh5(); save()
 }
 
 root.onclick=async ev=>{
 const jump=ev.target.dataset?.task5
  if(jump!=null||ev.target.hasAttribute?.('data-reflect7')){
    const field=$(jump!=null?tasks5()[+jump][2]:'#note')
    field?.scrollIntoView({block:'center'});field?.focus({preventScroll:true});return
  }
  const k=ev.target.closest('[data-g]')?.dataset.g
 if(!k||pending)return
 if(locked()&&!['download','print','csv','copy'].includes(k))return
 if(k==='copy'&&!d.prompt.trim())return toast('请先写下你的提问')
 if(i===5&&k==='check'&&!d.verified){$('#feedback').textContent='请先完成 6.2 的独立验证。';return}
 if(i===4&&frame5&&k==='check')return toast('请先完成回放或直接查看结果')
 if(i===4&&k===d.weight)return
 if(k!=='copy'){clearInterval(clock);frame5=0}
 message='';feedback=''
 if(k==='verify'&&(!d.run||d.verified))return
 if(['trial','optimize','verify','custom'].includes(k))return compute(k==='custom'?'optimize':k)
 if(k==='restore'){d.x=[...start];delete d.trial;invalidate(1);if(d.source==='实时优化')resetRun()}
 if(k==='base')d.base=true
 if(/^\d+$/.test(k)){d.h=+k;manualHeight4();save();return}
 if(k==='add'&&!d.trials.includes(d.h)){d.trials.push(d.h);invalidate(3)}
 if(k==='scan')return startHeight4()
 if(k==='copy'){try{await navigator.clipboard.writeText(d.prompt);toast('提问已复制')}catch{$('#prompt').select();toast('请手动复制选中的文字')}return}
 if(k in modes&&k!==d.weight){resetRun();d.weight=k}
 if(k==='play')return play()
 if(k==='check'){
 const q=questions[i]
 if(d.answer[i]==null)feedback=i===4?'请先回答 5.1 的组合数问题。':'请先选择一项。'
 else if(d.answer[i]!==q[3])feedback='还需修改。正确答案为「'+q[2][q[3]]+'」。'+q[4]+' 请改选后重新提交。'
 else if(!ready())feedback='回答正确。'+['','请先调整为有效结构。','请先评价初始结构。','请先记录三个不同高度并完成扫描。','请填写提问和选择理由，并完成一次搜索。','请先完成独立验证。'][i]
 else if(i===4&&d.prompt.length+d.ai.length+1>50000)feedback='请将提问与建议缩短至合计 49999 个字符以内。'
 else {
   d.done[i]=true
   globalThis.courseAPI?.confirmStep?.(4)
 }
 }
 if(k==='submit'){
 if(reportIssue())message=reportIssue()
 else {delete d.reportDirty;d.final=Date.now();if(!save()){delete d.final;message='保存失败，请下载报告。'}}
 }
 if(k==='download')return dl('实验四光栅设计.txt',report())
 if(k==='print')return window.print()
 if(k==='csv')return dl('实验四验证.csv','nm,deg,TE_fraction,TM_fraction,PDL_dB,basic_pass,advanced_pass\n'+d.verified.map(([a,b],j)=>[1525+j%91*.5,47+Math.floor(j/91)*.25,a,b,pdl4(a,b),+qualifies4(a,b),+qualifies4(a,b,true)].join(',')).join('\n'),'text/csv')
 save();show()
 if(k==='submit'&&d.final)$('#receipt').scrollIntoView({block:'nearest'})
 if(k==='check')$('#feedback').scrollIntoView({block:'nearest'})
 if(message)toast(message)
 }
}
export function backup4(){dl('实验四草稿.json',JSON.stringify(d),'application/json')}
export function opticsRecord(){return `<div class="panel record-card"><h3>实验四 · 人工智能辅助光栅设计</h3><p>${count()} / 6 已确认　${d.final?'本机已保存 '+new Date(d.final).toLocaleString():'本机草稿'}</p><a class="btn btn-secondary" href="${url(d.final?6:d.last)}">查看实验四</a></div>`}

bridge.readers[4]=(full=true)=>!full?{i,key}:({i,key,d,ready:count()===6&&!!d.note.trim()&&!!d.verified,report:report(),responses:responses(),issue:reportIssue()});
