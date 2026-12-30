import {prepare} from './platform.js';
const bridge=await prepare();
const localStorage=bridge.store;

const $=s=>document.querySelector(s), labels=['底宽 w','底层 h₁','中层 h₂','顶层 h₃','底角 β'],limits=[[500,1000],[50,500],[600,1800],[50,500],[75,90]]
const fmt=x=>x.toFixed(2),pct=x=>fmt(100*x),dimensions=x=>x.map((v,j)=>v.toFixed(3)+(j===4?'°':' nm')).join(' · ')
const gratingTopWidth=x=>x[0]-2*(x[1]+x[2]+x[3])/Math.tan(x[4]*Math.PI/180)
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
 <details class="opt-read"><summary style="cursor:pointer;font-weight:600">选做 · 进阶设计挑战</summary><p>尝试使所有工况下 TE、TM 效率均 ≥ 95%，PDL ≤ 0.05 dB。先预测哪个指标最难，再请 AI 建议调整方向，最后用第 05 步的数据检验，再在第 06 步复核实际器件。</p></details>`
 return fold?`<details style="border:1px solid #c8ded6;background:#f6faf7;border-radius:12px;padding:12px 16px;margin-bottom:20px"><summary style="cursor:pointer;color:#18574a;font-weight:600">查看设计任务书</summary>${content}</details>`:content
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



function table(head,rows){return `<div class="gt"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(t=>`<td>${t}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`}
function comparison(rows){return table(['方案','TE 最低','TM 最低','平均效率','最大 PDL（dB）','判断'],rows.map(([name,s])=>[name,...s.map((v,k)=>k===3?db4(v):pct(v)+'%'),grade(s)]))}
const rules=`<div class="gn">基本目标　TE、TM 最低效率均 ≥ 90%，最大 PDL ≤ 0.15 dB。<br>进阶目标　两者均 ≥ 95%，最大 PDL ≤ 0.05 dB。两档目标都要求全部工况通过。</div>`
function shape(x){
 let z=0,H=x[1]+x[2]+x[3],scale=Math.min(255/H,.26),w=t=>Math.max(0,x[0]-2*t/Math.tan(x[4]*Math.PI/180))*scale/2
 const layers=x.slice(1,4).map((h,k)=>{
 const a=w(z),b=w(z+h),y=306-z*scale,t=y-h*scale;z+=h
 return `<path d="M${185-a} ${y}H${185+a}L${185+b} ${t}H${185-b}Z" fill="${['#8fc0ca','#287872','#aed8de'][k]}" stroke="white"/> <path d="M${185+(a+b)/2} ${(y+t)/2}L320 ${[287,191,96][k]}h15" stroke="#71877d" fill="none"/><text x="341" y="${[292,196,101][k]}">${['h₁  SiO₂','h₂  TiO₂','h₃  SiO₂'][k]}</text>`}).join('')
 return `<svg viewBox="0 0 440 375" role="img" aria-label="单周期三层梯形截面"><path d="M32 13l67 63m-16 -3l16 3 -4 -16" stroke="#cc6b32" fill="none" stroke-width="3"/><text x="115" y="26">空气侧入射</text><rect x="0" y="306" width="440" height="43" fill="#d5e8ec"/>${layers}<text x="185" y="333" text-anchor="middle">半无限 SiO₂ 基底</text><text x="185" text-anchor="middle" y="369">底宽 ${x[0].toFixed(3)} nm　·　β ${x[4].toFixed(3)}°</text></svg><p class="${gratingTopWidth(x)<100?'bad':'gn'}">顶宽 ${gratingTopWidth(x).toFixed(3)} nm　${gratingTopWidth(x)<100?'尺寸无效，请增大底角或底宽':'满足顶宽 ≥ 100 nm'}</p>`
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
 document.querySelectorAll('#lab5 canvas').forEach((c,j)=>{
 const ctx=c.getContext("2d"),v=rows.map(r=>j===2?pdl4(...r):100*r[j]),a=j===2?0:i===2?85:Math.floor(Math.min(...v)),b=j===2?Math.max(.05,Math.ceil(Math.max(...v)*20)/20):100
 v.forEach((s,k)=>{const t=(s-a)/(b-a);ctx.fillStyle='rgb('+[249,244,213].map((u,l)=>Math.round(u+( (j===2?[166,57,67]:[6,86,94])[l]-u)*t)).join(',')+')';ctx.fillRect(k%91*4,(32-Math.floor(k/91))*4,4,4)})
 if(i===4||i===6)limits4(ctx,v,j)
 if(i===4&&ctx.arc){
  const k=v.indexOf(j===2?Math.max(...v):Math.min(...v))
  ctx.beginPath();ctx.arc(4*(k%91)+2,130-4*Math.floor(k/91),7,0,2*Math.PI)
  ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke()
  ctx.strokeStyle='#632740';ctx.lineWidth=2;ctx.stroke()
 }
 c.onpointermove=c.onpointerdown=ev=>{const x=Math.min(90,Math.max(0,Math.floor(ev.offsetX/c.clientWidth*91))),y=32-Math.min(32,Math.max(0,Math.floor(ev.offsetY/c.clientHeight*33))),[p,q]=rows[91*y+x];$('#read4').textContent=`${1525+x*.5} nm · ${47+y*.25}°　TE ${pct(p)}%　TM ${pct(q)}%　PDL ${db4(pdl4(p,q))} dB`}
 })
}

const key='mojing.grating5.pages.pdl.v2',names=['随机搜索','梯度下降','差分进化'],colors=['#116960','#bf602c','#5058a0']
const titles=['设计回顾','RCWA 求解','目标函数','算法对比','独立验证','工程复核','实验报告']
const heads=['1.1　回顾实验四：我们已经完成了什么？','保留多少个空间谐波才够？','怎样让算法重视最差工况？','相同的计算预算，哪种算法表现更好？','锁定尺寸后，密集采样还能达标吗？','加上真实厚度和镀膜，结论会变吗？','我的光栅优化报告']
const questions=[
['固定底宽和高度，增大底角会怎样？','顶宽减小','顶宽增大',1,'底角越接近 90°，两侧向内收缩得越少。'],
['能量守恒误差很小，能说明正一级效率已经收敛吗？','不能，还要比较截断阶数','能，功率守恒就够了',0,'总功率守恒时，各级次之间的功率分配仍可能随截断阶数变化。'],
['若希望提高最差工况的效率，应优先增加哪一项？','平均效率权重','最低效率权重',1,'最低效率项直接惩罚表现最差的偏振与工况。'],
['一轮搜索中损失最低，能证明算法总是最好吗？','不能，还要更换初值、种子和预算','能，已经比较了三种算法',0,'一次试验只能比较这次设置下找到的候选。'],
['3003 个点都通过，能保证整个连续区间都通过吗？','能','不能',1,'有限采样仍可能漏掉窄峰或窄谷。'],
['单参数扰动全部通过，能否保证多项同时偏差也通过？','不能，还需联合扰动检验','可以',0,'多项误差可能叠加，单因素分析只反映局部敏感性。']]
let d={mode:'PDL-dB-v2',x:[790,180,1100,220,82.7],w:[50,20,30],n:48,notes:[],done:[],ans:[],pick:0,angle:2},busy=false,msg='',i
try{Object.assign(d,JSON.parse(localStorage.getItem(key)))}catch{}
if(d.ans[0]==null||d.quiz12){
 d.quiz12=true
 questions[0]=['3003 个数值模拟工况全部达标，能否直接批量生产？','A. 已经满足所有指标，可以直接生产。','B. 只要增加采样点，就能保证实际器件达标。',2,'采样验收只覆盖指定模型和工况。还要检查求解收敛性、背面反射与制造公差，并用样品实测确认。','C. 还要检查计算精度、实际器件结构和加工偏差的影响。']
}
const option12=(q,j)=>q[j===2?5:j+1]
let storageError=''
function save(){
 try{localStorage.setItem(key,JSON.stringify(d));storageError=''}
 catch{d.final=null;storageError='本机保存失败，请先下载报告备份。'}
 if($('#storageError'))$('#storageError').textContent=storageError
}
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const btn=(a,t,b=false)=>`<button class="btn btn-${b?'secondary':'primary'}" data-act="${a}" ${busy?'disabled':''}>${t}</button>`
const note=(j,t)=>`<label>${t}<textarea rows="3" data-note="${j}">${esc(d.notes[j])}</textarea></label>`
const choice=()=>d.opt?.[d.pick]
const dims=x=>labels.map((l,j)=>l+' '+(+x[j].toFixed(5))+(j===4?'°':' nm')).join('　')
const count=()=>d.done.filter(Boolean).length
function chart(lines,legend,axis,l,r){
 let vals=lines.flat(),a=Math.min(...vals),b=Math.max(...vals),pad=Math.max(.00001,(b-a)*.08)
 a-=pad;b+=pad
 return `<div class="chart scene">${legend.map((t,k)=>`<b style="color:${colors[k]}">━ ${t}　</b>`).join('')}<svg viewBox="0 0 660 250">${[0,.25,.5,.75,1].map(u=>`<path d="M84 ${202-183*u}H634" stroke="#ceddd6"/><text x="76" y="${207-183*u}" text-anchor="end">${(a+u*(b-a)).toFixed(b<1?5:2)}</text>`).join('')}${lines.map((v,k)=>`<polyline stroke="${colors[k]}" stroke-width="2.7" fill="none" points="${v.map((y,j)=>[84+550*j/(v.length-1),202-183*(y-a)/(b-a)].join(',')).join(' ')}"/>`).join('')}<text x="84" y="234">${l}</text><text x="360" y="234" text-anchor="middle">${axis}</text><text x="634" y="234" text-anchor="end">${r}</text></svg></div>`
}
const baseline=()=>d.base?table(['阶数 M','TE 最低 %','TM 最低 %','平均 %','最大 PDL / dB','守恒误差'],d.base.map(r=>[r[0],...r.slice(1,4).map(pct),db4(r[4]),r[5].toExponential(2)])):''
const compare=()=>d.opt?chart(d.opt.map(o=>o.h),names,'求解次数 · 历史最低损失 J',1,d.n)+table(['算法','最终 J','w','h₁','h₂','h₃','β (°)','用于验证'],d.opt.map((o,j)=>[names[j],o.loss.toFixed(6),...o.x.map(fmt),j===d.pick?'已选中':i===6?'—':btn('pick'+j,'选择',true)]))+comparison(d.opt.map((o,j)=>[names[j],o.s])):''
const verify=()=>d.verify?comparison([['搜索 · 9 点',choice().s],['复核 · 3003 点',metrics(d.verify)]])+`<p class="gn">${coverageText4(d.verify)}<br>按未舍入数值逐点验收。辅助参考：最大效率绝对差 ${pct(Math.max(...d.verify.map(([p,q])=>Math.abs(p-q))))} 个百分点，不参与评分。</p>`+maps(d.verify):''
const tol=()=>d.tol?comparison(d.tol.flatMap((s,j)=>s?[[j?labels[(j-1)%5]+(j>5?' +':' −')+(j%5?'10 nm':'0.2°'):'标称结构',s]]:[]))+(d.tol.includes(null)?'<p>超出设计范围或违反顶宽约束的扰动已跳过，共 '+d.tol.filter(x=>!x).length+' 项。</p>':''):''
function device(){
 if(!d.device)return ''
 return comparison(d.device.map((v,j)=>[j?'14 层增透膜':'裸衬底',metrics(v)]))+`<label>入射角　<select id="angle">${[47,49,51,53,55].map((v,j)=>`<option value="${j}" ${j===d.angle?'selected':''}>${v}°</option>`).join('')}</select></label><div class="plots">${d.device.map((v,k)=>`<div><h3>${k?'镀膜后':'裸衬底'} · 效率（%）</h3>${chart([0,1].map(p=>v.slice(d.angle*31,d.angle*31+31).map(r=>100*r[p])),['TE','TM'],'波长 / nm',1525,1570)}</div>`).join('')}</div>`
}
// Experiment 4 stays read-only. Use the platform's scoped store when signed in.
const original5=[790,180,1100,220,82.7]
import {samples as sampleFour5,checks as checkFour5} from './gratingData.js?v=pdl4-1'
const reference5={x:sampleFour5.A.at(-1).slice(1,6),rows:checkFour5.A,initial:sampleFour5.initial,strategy:'均衡设计'}
const strategies5={A:'均衡设计',B:'效率优先',C:'偏振一致性优先'}
function importFour5(record,remote=false){
 if(!record||record.legacyRun||(!remote&&record.pdlVersion!==1))return null
 const last=Array.isArray(record.run)?record.run.at(-1):null
 const x=remote?record.finalDimensions:Array.isArray(last)?last.slice(1,6):null
 if(!Array.isArray(x)||x.length!==5||!x.every((v,k)=>Number.isFinite(v)&&v>=limits[k][0]&&v<=limits[k][1])||gratingTopWidth(x)<100)return null
 const rows=remote?record.verification:record.verified
 const valid=Array.isArray(rows)&&rows.length===3003&&rows.every(r=>Array.isArray(r)&&r.length===2&&r.every(v=>Number.isFinite(v)&&v>=0&&v<=1.000001))
 return {x:[...x],rows:valid?rows.map(r=>[...r]):null,source:remote?'平台提交记录':'本机记录',strategy:Object.hasOwn(strategies5,record.weight)?strategies5[record.weight]:'联合优化'}
}
let mine5=null,reason5='未找到实验四优化记录。',teacher5=false
try{
 const saved=localStorage.getItem('mojing.grating.design.v2')
 if(saved){mine5=importFour5(JSON.parse(saved));if(!mine5)reason5='实验四记录中没有可用的优化参数。'}
}catch{reason5='无法读取本机的实验四记录。'}
const active5=()=>!teacher5&&mine5?mine5:reference5
async function submitted5(api,request){
 const signal=AbortSignal.timeout(9000)
 for(let page=1;;page++){
  const {submissions,pagination}=await request(api.config,'/api/submissions?page='+page+'&limit=100',undefined,signal)
  for(const row of submissions){
   if(row.experimentId!==4||row.student?.id!==api.student.id)continue
   const {submission:s}=await request(api.config,'/api/submissions/'+encodeURIComponent(row.id),undefined,signal)
   if(s?.student?.id!==api.student.id||s.snapshot?.experimentId!==4)continue
   const plan=importFour5(s.snapshot.results,true)
   if(plan)return plan
  }
  if(!submissions.length||!pagination||page*100>=pagination.total)return null
 }
}
async function syncFour5(){
 const api=globalThis.courseAPI
 if(mine5||!api?.student)return
 reason5='正在查找你的实验四提交记录。'
 try{
  const {callBackend}=await import('./integration.js')
  mine5=await submitted5(api,callBackend)
  reason5='没有找到可用的实验四方案。'
 }catch{reason5='暂时无法读取平台记录。'}
 if(i===0&&!busy)refreshReview5()
}
function performance5(rows){
 if(!rows)return ['—','—','—','—','待验证']
 const m=metrics(rows),c=coverage4(rows)
 return [pct(m[0])+'%',pct(m[1])+'%',db4(m[3])+' dB',c.rate+'（'+c.n+'/3003）',grade(m)]
}
function review5(){
 const a=active5(),own=a===mine5,label=own?'我的实验四方案':'教师参考方案'
 const before=performance5(reference5.initial),after=performance5(a.rows)
 return `<div class="pick5"><button type="button" data-review="mine" aria-pressed="${own}" ${mine5?'':'disabled'}>我的实验四方案</button><button type="button" data-review="teacher" aria-pressed="${!own}">教师参考方案</button></div>
 <p role="status">${mine5?'':reason5}已载入<b>${label}</b> · ${own?a.source:'方案 A'} · ${a.strategy} · ${a.rows?'3003 个工况 · '+after[4]:'尚无完整独立验证数据，请返回实验四第 06 环节验证。'}</p>
 <div class="twins5"><figure><figcaption>初始结构</figcaption>${shape(original5)}</figure><figure><figcaption>${label}</figcaption><div id="morph5">${shape(a.x)}</div></figure></div>
 <label class="blend5">观察截面变化 <input type="range" id="blend5" min="0" max="100" value="100" aria-label="从初始结构过渡到优化结构"><output>100%</output></label>
 <small>滑块仅演示尺寸变化。下表始终比较初始结构与最终方案。</small>
 <details><summary>查看五个设计参数</summary>${table(['设计参数','初始结构',label],labels.map((l,j)=>[l+(j===4?' (°)':' (nm)'),original5[j],a.x[j].toFixed(3)]))}</details>
 <h3>优化后，哪些指标达到了设计要求？</h3>
 ${table(['性能指标','初始结构',label,'基本要求'],['TE 最低效率','TM 最低效率','最大 PDL','基本达标率','验收结果'].map((t,j)=>[t,before[j],'<b>'+after[j]+'</b>',['≥ 90%','≥ 90%','≤ 0.15 dB','100%','全部工况同时达标'][j]]))}
 ${a.rows?`<details class="heat5"><summary>查看优化方案的三张热力图与最差工况</summary>${maps(a.rows)}<p>${coverageText4(a.rows)}</p></details>`:''}`
}
function refreshReview5(){
 const el=$('#review5')
 if(el){$('#eng12').innerHTML=engineering12();el.innerHTML=review5();if(active5().rows)paint(active5().rows)}
}

let scene12=0,offset12=[0,0,0]
const stages12=['理想模型','有限厚度基底','添加增透膜','引入加工偏差']
const controls12=[['底宽 w',10,1,'nm'],['中层高度 h₂',10,1,'nm'],['底角 β',.2,.01,'°']]
const film12=[482,169,182,115,232,182,396,274,445,252,432,126,533,710]
const filmId5=film12.join(',')
if(d.filmId5!==filmId5){
 if(d.device||d.tol||d.done[5]){
  delete d.device;delete d.tol;d.done[5]=false;d.final=null
  msg='增透膜厚度已更新。请在第 06 步重新比较光谱和制造误差，并复核原有笔记。'
 }
 d.filmId5=filmId5
}
const words12=[
 ['光进入基底后去了哪里？','实验四把石英基底看作半无限介质。正一级透射光进入基底后继续传播，模型中没有背面反射。','实际加工的石英基底可能无限厚吗？'],
 ['背面多了一个界面','石英与空气的交界面会反射一部分光。返回的光再次遇到光栅，经过不同路径的光可能发生干涉，改变最终的透射效率。','进入石英基底的光功率，等于从器件背面射出的光功率吗？'],
 ['让不同界面的反射光相互抵消','在基底背面交替沉积 TiO₂ 和 SiO₂。合适的折射率和厚度可以使反射光部分抵消，从而减少反射。','同一组膜层对所有波长、入射角和两种偏振的效果都相同吗？'],
 ['图纸尺寸与加工尺寸','拖动滑块，比较虚线标出的设计轮廓与实线标出的加工轮廓。每次只改变一个参数，观察顶宽和侧壁怎样变化。','如果只能优先控制一项加工误差，你会选择哪一项？']
]
function ridge12(x,c,y,k,outline=false){
 const half=z=>(x[0]/2-z/Math.tan(x[4]*Math.PI/180))*k
 const pt=(z,r)=>[c+r*half(z),y-k*z].join(',')
 let z=0
 return (outline?[x[1]+x[2]+x[3]]:x.slice(1,4)).map((h,j)=>{
  const a=z;z+=h
  return `<polygon points="${pt(a,-1)} ${pt(a,1)} ${pt(z,1)} ${pt(z,-1)}" fill="${outline?'none':['#9acdd2','#257d78','#acd6db'][j]}" stroke="${outline?'#b85623':'#145953'}" stroke-width="${outline?2.5:1}" ${outline?'stroke-dasharray="6 4"':''}/>`
 }).join('')
}
function tolerance12(){
 const x=active5().x
 const change=m=>x.map((v,j)=>v+m*([offset12[0],0,offset12[1],0,offset12[2]][j]))
 const real=change(1)
 let factor=8
 while(factor>1&&(gratingTopWidth(change(factor))<5||change(factor)[4]>90||change(factor)[0]>=1064))factor--
 const k=218/Math.max(...[x,change(factor)].map(v=>v[1]+v[2]+v[3]))
 return `<svg viewBox="0 0 600 300" role="img" aria-label="设计与加工后的单周期截面叠加图"><rect x="90" y="253" width="420" height="32" fill="#d1e9eb"/>${ridge12(change(factor),300,253,k)}${ridge12(x,300,253,k,true)}
 <path d="M20 63h40" stroke="#b85623" stroke-width="3" stroke-dasharray="6 4"/><text x="70" y="69">设计轮廓</text><path d="M20 97h40" stroke="#145953" stroke-width="3"/><text x="70" y="103">加工轮廓</text><text x="421" y="69">偏差放大 ${factor} 倍</text><text x="300" y="276" text-anchor="middle">石英基底</text></svg>
 <div class="read12">实际顶宽　${fmt(gratingTopWidth(x))} → <b>${fmt(gratingTopWidth(real))} nm</b>　${gratingTopWidth(real)<100?'低于 100 nm 下限':real[4]>90?'底角超过设计范围':'按真实偏差计算'}</div>`
}
function device12(){
 if(scene12===3)return tolerance12()
 const x=active5().x,coated=scene12===2,finite=scene12>0,k=Math.min(.1,102/(x[1]+x[2]+x[3]))
 const ray=(d,color,w=3)=>`<path d="${d}" stroke="${color}" fill="none" stroke-width="${w}" opacity=".32"/><path class="flow12" d="${d}" stroke="${color}" stroke-width="${w}" fill="none" marker-end="url(#${color.slice(1)})"/>`
 return `<svg viewBox="0 0 640 366" role="img" aria-label="${stages12[scene12]}光路示意"><defs>${['#ba552b','#08786e','#8551a0'].map(c=>`<marker id="${c.slice(1)}" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L7 3L0 6Z" fill="${c}"/></marker>`).join('')}<linearGradient id="fade12" x2="0" y2="1"><stop stop-color="#cfe6ec"/><stop offset="1" stop-color="#f6faf7"/></linearGradient></defs>
 <rect x="24" y="144" width="550" height="${finite?132:204}" fill="${finite?'#cfe6ec':'url(#fade12)'}"/>
 ${[-4,-3,-2,-1,0,1,2,3,4].filter(j=>Math.abs(j*1064*k)+x[0]*k/2<273).map(j=>ridge12(x,299+j*1064*k,144,k)).join('')}
 <text x="32" y="27">空气</text><text x="443" y="25">空气侧入射</text>
 ${ray('M442 31L299 144','#ba552b')}
 <text x="40" y="177">${finite?'石英基底':'半无限石英基底'}</text>
 ${finite?`<path d="M24 209l16 -4 16 8 16 -8 16 8 16 -4H574" fill="none" stroke="#f6faf7" stroke-width="9"/><path d="M582 145h12m-6 0v130m-6 0h12" stroke="#456970" fill="none"/><text transform="translate(613 209) rotate(90)" text-anchor="middle">858 μm</text>
 ${coated?film12.map((v,j)=>`<rect x="24" y="${276+j*1.6}" width="550" height="1.6" fill="${j%2?'#aadce0':'#257d78'}"/>`).join(''):''}
 ${ray('M299 144L225 276','#08786e')}${ray('M225 276L151 144L77 276','#8551a0',coated?1.5:3)}
 ${ray('M225 276L139 352','#08786e')}<text x="36" y="343">出射光</text><text x="39" y="245">反射</text>
 <text x="345" y="253">正一级透射光</text><text x="345" y="327">${coated?'14 层增透膜':'背面界面'} · 空气</text>`:
 ray('M299 144L194 337','#08786e')+'<text x="316" y="233">正一级透射光</text><text x="316" y="263">向基底深处传播</text>'}</svg>`
}
function sceneBody12(){
 const [h,p,q]=words12[scene12]
 return `<h3>${h}</h3><p>${p}</p><div class="optic12" id="optic12">${device12()}</div>
 ${scene12<3?`<small>橙色为入射光，绿色为透射光${scene12?'，紫色为反射光。折线处省略部分基底厚度':'。图中仅画出目标透射级次'}。光路和线宽仅作示意，不表示计算结果。</small>`:
 controls12.map(([l,m,step,u],j)=>`<label class="adjust12">${l}<input type="range" min="${-m}" max="${m}" step="${step}" value="${offset12[j]}" data-offset="${j}"><output>${offset12[j]} ${u}</output></label>`).join('')+'<button class="btn btn-secondary" data-scene="reset">恢复设计尺寸</button>'}
 ${scene12===2?`<details><summary>放大查看 14 层增透膜</summary><p>从空气向石英基底编号，条带高度按膜厚比例绘制。奇数层为 SiO₂（浅蓝），偶数层为 TiO₂（深绿），总厚度 ${(film12.reduce((a,b)=>a+b,0)/1000).toFixed(3)} μm。</p><center>石英基底 · 第 14 层</center><div class="stack12">${[...film12].reverse().map((v,j)=>`<div title="第 ${14-j} 层 · ${j%2?'SiO₂':'TiO₂'} · ${v} nm" style="height:${v*.052}px;background:${j%2?'#aadce0':'#257d78'}"></div>`).join('')}</div><center>第 1 层 · 空气</center><p>空气 → 石英基底（nm）　${film12.join('、')}</p></details>`:''}
 <p class="gn"><b>想一想</b>　${q}</p>`
}
function slices12(n){
 const x=active5().x,H=x[1]+x[2]+x[3],k=Math.min(134/H,118/x[0])
 const width=z=>x[0]-2*z/Math.tan(x[4]*Math.PI/180)
 return `<figure><svg viewBox="0 0 170 175" aria-hidden="true"><rect x="8" y="151" width="154" height="14" fill="#c8e4e6"/>${n?Array.from({length:n},(_,j)=>{
 const z=H*(j+.5)/n,w=k*width(z)
 return `<rect x="${85-w/2}" y="${151-k*H*(j+1)/n}" width="${w}" height="${k*H/n}" fill="${z<x[1]||z>x[1]+x[2]?'#acd6db':'#257d78'}" stroke="white" stroke-width=".5"/>`
 }).join('')+ridge12(x,85,151,k,true):ridge12(x,85,151,k)}</svg><figcaption>${n?n+' 片':'原始梯形'}</figcaption></figure>`
}
function engineering12(){
 return `<h2>1.2　通过数值验证，就可以加工了吗？</h2>
 <p>工厂正在等你的设计图纸。交付之前，先把 1.1 中选定的光栅放到实际器件中，看看哪些条件发生了变化。</p>
 <div class="nav12">${stages12.map((t,j)=>`<button type="button" data-scene="${j}" aria-pressed="${j===scene12}">0${j+1}　${t}</button>`).join('')}</div>
 <div id="step12">${sceneBody12()}</div>
 <h3>预测一下，哪项加工误差最值得优先控制？</h3><p>在底宽和中层高度各偏差 ±10 nm、底角偏差 ±0.2° 的条件下，哪一项最可能降低最低效率？第 06 步将用计算数据检验你的判断。</p>
 <div class="predict12">${controls12.map(([label],j)=>`<label><input name="predict12" type="radio" value="${j}" ${d.predict12===j?'checked':''}> ${label}</label>`).join('')}</div>
 <small id="saved12" role="status">${prediction12()}</small>
 <h3>如果尺寸完全准确，计算就一定可靠吗？</h3>
 <p>求解器用一叠矩形薄片近似连续的侧壁。比较下图中矩形边缘与设计轮廓的距离。</p>
 <div class="cuts12">${[0,9,45].map(slices12).join('')}</div>
 <p>切片越多，几何近似通常越细。但电磁场也只保留有限个空间谐波。怎样判断这两种近似对正一级效率的影响已经足够小？第 02 步将用 RCWA 检验。</p>
 ${aiStudy5(0)}`
}
function prediction12(){
 const label=controls12[d.predict12]?.[0]
 return label?'1.2 加工预测 · 优先控制'+label:'尚未选择，可在 1.2 记录预测。'
}
function compare12(){
 const t=d.tol
 if(!t?.[0]||d.predict12==null)return ''
 const low=r=>Math.min(r[0],r[1])
 const impacts=[1,3,5].map((k,j)=>t[k]&&t[k+5]?{label:controls12[j][0],drop:low(t[0])-Math.min(low(t[k]),low(t[k+5]))}:null)
 if(impacts.includes(null))return '部分扰动超出设计范围，无法完整比较三项预测。'
 const worst=Math.max(...impacts.map(r=>r.drop))
 return '在第 06 步选定的镀膜结构上，按 9 个工况下最低效率的降幅比较，'+impacts.map(r=>r.label+' '+pct(r.drop)+' 个百分点').join('，')+'。'+(worst>0?'降幅最大的是'+impacts.filter(r=>r.drop===worst).map(r=>r.label).join('、')+'。':'三项均未降低最低效率。')+'请核对本次结构与 1.1 的方案是否相同。'
}

function body(){
 const x=choice()?.x
 const selected=x?`<div class="gn">${names[d.pick]}　·　${dims(x)}</div>`:'<p>请先在「算法对比」中运行搜索并选定方案。</p>'
 if(i===0)return `<p>实验四的任务是为光纤通信系统设计一块三层透射光栅。调整底宽、三层高度和底角后，正一级透射效率和偏振相关损耗发生了怎样的变化？</p>
 <div id="review5">${review5()}</div>

 <details><summary>选读 · 回顾三层梯形光栅的几何模型</summary><p>下方滑块用于实验五的初始结构探索，不会改写上方方案或实验四的记录。</p>
 <div class="split"><div class="scene" id="shape">${shape(d.x)}</div><div>${controls()}</div></div>
 <div class="gn">顶宽 = w − 2(h₁ + h₂ + h₃) / tan β　≥ 100 nm<br>周期 1064 nm，空气槽。SiO₂ 和 TiO₂ 的折射率分别取 1.4484 和 2.085。</div></details><section id="eng12">${engineering12()}</section>`
 if(i===1)return `<p>严格耦合波分析（RCWA）将梯形沿高度切成薄片，把每片的周期介电常数展开成傅里叶级数。保留 −M 到 M 阶，共 2M + 1 个空间谐波。</p>
 <div class="gn">${dims(d.x)}<br>波长取 1525、1547.5、1570 nm，入射角取 47°、51°、55°。三层分别切成 6、37、7 片。</div>
 <details><summary>展开推导与 Python 求解流程</summary><p>以脊中心为原点，占空比为 f。对一个周期内的矩形脊积分，得到 εₚ = δₚ₀ + (n² − 1) f sinc(pf)，其中 sinc(u) = sin(πu)/(πu)。构造 Aᵢⱼ = εᵢ₋ⱼ，把 n² 换成 n⁻² 得到 B。差频需覆盖 ±2M。</p>
 <p>K 的对角元为 sin θ − mλ/Λ。以 k₀z 为坐标，TE 的电场和 TM 的磁场分别满足 u″ = Qu，Q_TE = K² − A，Q_TM = B⁻¹(KA⁻¹K − I)。解 QW = W diag(μ)，以 exp(−k₀√μ Δz) 传播，逐界面匹配切向场，按法向功率流归一化。</p>
 <pre>from grating5 import evaluate_grating, coarse
v, err = evaluate_grating(${JSON.stringify(d.x)}, coarse, 9, (6,37,7))
print(v.min(axis=0), err.max())</pre>在本地 math-lab 目录中运行，可对照 grating5.py 的 build_matrices 和 solve_modes。</details>
 <div class="actions">${btn('base','查看四组截断阶数')}</div>${baseline()}${note(1,'比较 M = 7 和 9 时的效率变化，为什么还需要检查切片数？')}`
 if(i===2)return `<p>把最低效率、平均效率和偏振相关损耗 PDL组合成一个要最小化的损失。效率均以 0 到 1 的小数代入。拖动滑块，观察各项对初始结构评分的影响。</p>
 <div class="split"><div class="scene" id="score">${score()}</div><div>${['最低效率 a','平均效率 b','最大 PDL c'].map((t,j)=>`<label>${t}<span class="grow"><input type="range" min="0" max="100" value="${d.w[j]}" data-w="${j}"><output>${d.w[j]}</output></span></label>`).join('')}</div></div>${rules}
 <h3>向 AI 提问</h3><p>复制下面的问题到你使用的 AI 工具。核对它是否同时考虑了几何约束和偏振相关损耗 PDL，再记录你的判断。</p><pre>三层光栅参数为 ${dims(d.x)}，顶宽至少 100 nm。请用 Python 写出评价双偏振正一级效率的损失函数，用最大 PDL 除以 5 dB 作为偏振项，权重为 ${d.w.join('、')}。解释如何处理不可行解，并设计一个能发现偏振相关损耗 PDL 计算错误的测试。</pre>${note(2,'记录 AI 的建议、你的检查结果和选择权重的理由。')}`
 if(i===3)return `<p>从同一组尺寸出发，随机搜索在邻域内抽样，梯度下降用单边差分估计方向，差分进化用 8 个个体进行变异、交叉与选择。每次求解都计算 9 个工况，差分探测也计入预算。</p>
 <div class="gn">${dims(d.x)}<br>权重 ${d.w.join(' / ')}　·　M = 5　·　30 片　·　随机种子 42</div>
 <div class="actions"><label>每种算法的求解次数　<select id="budget">${[24,48,96].map(n=>`<option ${n===d.n?'selected':''}>${n}</option>`).join('')}</select></label>${btn('opt','回放三种算法')}</div>
 ${compare()}${note(3,'比较下降速度和最终损失。你选择了哪个方案，为什么？')}`
 if(i===4)return selected+`<p>保持尺寸不变，将波长步长缩小至 0.5 nm，角度步长缩小至 0.25°。用 M = 9 和 50 片重新计算 91 × 33 个工况。密网格包含原来的 9 点，采样和求解精度都会影响结果。</p>${rules}<div class="actions">${x?btn('verify','读取 3003 个工况'):''}${d.verify?btn('csv','下载工况 CSV',true):''}</div>${verify()}${note(4,'指出最差波长和角度，并判断方案达到哪一级目标。')}`
 if(i===5)return selected+rules+`<p>保留空气侧从光栅入射的方向，将基底改为 858 μm 石英，背面出射到空气。比较裸衬底和背面镀膜两种情况。这里采用相干传播，M = 5、30 片，31 个波长 × 5 个角度仅用于抽样比较，可能漏掉厚基底的干涉条纹。</p>
 <details><summary>14 层增透膜参数</summary>从空气向石英基底依次交替使用 SiO₂ 和 TiO₂，厚度依次为 ${film12.join('、')} nm。</details>
 <div class="actions">${x?btn('device','比较镀膜前后光谱'):''}</div>${device()}
 <h3>哪一项加工偏差影响最大？</h3><div class="gn">${prediction12()}</div><p>在镀膜结构上，每次只改变一个参数。尺寸偏差为 ±10 nm，底角偏差为 ±0.2°。用 9 个工况对照标称结构。</p>
 <div class="actions">${x?btn('tol','查看制造误差'):''}</div>${tol()}<p>${compare12()}</p>${note(5,'结合光谱和扰动结果，说明是否建议加工，以及还应补做哪些验证。')}`
 return `<div id="report"><p id="saved">已确认 ${count()} / 6　·　${d.final?'本机已保存 '+esc(d.final):'本机草稿'}</p>
 ${rules}<h3>初始结构与收敛性</h3>${dims(d.x)}${baseline()}<h3>目标函数与算法</h3>权重 ${d.w.join(' / ')}　每种算法 ${d.n} 次${compare()}${selected}
 <h3>独立验证</h3>${verify()}<h3>有限衬底与加工误差</h3>${device()}${tol()}<p>${prediction12()}　${compare12()}</p>
 ${titles.slice(0,6).map((t,j)=>`<h3>${t}　${d.done[j]?'✓':'待确认'}</h3>${esc(responses5()[j])}<pre>${esc(d.notes[j])}</pre>`).join('')}</div>
 ${note(6,'总结设计取舍，并说明本次验证的局限。')}<div class="actions">${btn('submit','保存报告到本机')}${btn('download','下载报告',true)}${btn('print','打印 / 保存 PDF',true)}</div>`
}
function responses5(){
 return questions.map((q,j)=>d.ans[j]==null?'未作答':option12(q,d.ans[j]))
}
function reportText5(){
 const rows=['实验五 · 光栅逆向设计与工程优化（预计算回放）','已确认 '+count()+' / 6','初始结构 '+dims(d.x),'逐点验收：基本效率 ≥ 90%、PDL ≤ 0.15 dB；进阶效率 ≥ 95%、PDL ≤ 0.05 dB。两种偏振均须达标，要求达标率 100%。',
 '权重 '+d.w.join(' / ')+'　每种算法 '+d.n+' 次','各项依次为 TE 最低、TM 最低、平均效率、最大 PDL']
 const line=(label,v)=>rows.push(label+'　'+v.map((p,k)=>k===3?db4(p)+' dB':pct(p)+'%').join(' / ')+'　'+grade(v))
 d.base?.forEach(([m,a,b,c,g,e])=>line('M='+m+' 守恒误差 '+e.toExponential(2),[a,b,c,g]))
 d.opt?.forEach((o,j)=>line(names[j]+(j===d.pick?'（选定）':'')+' J='+o.loss.toFixed(6)+' '+dims(o.x),o.s))
 if(d.verify)rows.push(coverageText4(d.verify),'辅助指标：最大效率绝对差 '+pct(Math.max(...d.verify.map(([p,q])=>Math.abs(p-q))))+' 个百分点')
 if(d.verify)line('独立验证 '+d.verify.length+' 点',metrics(d.verify))
 if(d.device||d.tol)rows.push('增透膜（空气到石英基底，nm） '+filmId5)
 d.device?.forEach((v,j)=>line((j?'14 层增透膜':'裸衬底')+' '+v.length+' 点',metrics(v)))
 d.tol?.forEach((v,j)=>{
  const label=j?labels[(j-1)%5]+(j>5?' +':' −')+(j%5?'10 nm':'0.2°'):'标称结构'
  if(v)line(label,v)
  else rows.push(label+' 超出设计范围或违反顶宽约束，已跳过')
 })
 if(d.predict12!=null)rows.push(prediction12(),compare12())
 responses5().forEach((a,j)=>rows.push(titles[j]+(d.done[j]?'（已确认）':'（待确认）')+a,d.notes[j]||''))
 return [...rows,'总结',d.notes[6]||''].filter(Boolean).join('\n')
}
function reportIssue5(){
 if(busy)return '请等待计算完成后再提交。'
 if(d.notes.some(t=>t?.length>50000))return '单项文字请控制在 50000 字以内。'
 if(reportText5().length>500000)return '报告过长，请精简后提交。'
}
function score(){
 let sum=d.w.reduce((a,b)=>a+b)
 if(!sum)return '至少设置一个非零权重。'
 let [a,b,c]=d.w.map(v=>v/sum),r=d.base?.at(-1)
 return `<h3>J = a(1 − η最低) + b(1 − η平均) + c × 最大 PDL / (5 dB)</h3><p>最低值取遍所有工况和两种偏振。逐点计算 PDL = 10 |log₁₀(ηTE / ηTM)| dB，再取最大值。5 dB 用于评分归一化，基本验收上限是 0.15 dB。</p>归一化权重　${[a,b,c].map(fmt).join(' / ')}<br>${r?'初始结构 J（M = 9，50 片，与搜索精度不同） = '+(a*(1-Math.min(r[1],r[2]))+b*(1-r[3])+c*r[4]/5).toFixed(6):'先完成 RCWA 求解，即可查看初始损失。'}`
}
function aiStudy5(step){
 const tips=[
  "请 AI 扮演光学器件制造工程师，提出三个交付加工前必须确认的问题。哪些可以通过数值模拟回答？哪些需要实际测量？",
  "把相邻两档截断阶数的结果交给 AI，请它把能量守恒误差和正一级效率的变化分开列。哪一列能直接回答你关心的精度问题？",
  "请 AI 构造两个候选方案，一个平均效率更高，另一个最低效率更高。把自己的权重代入目标函数，算一算你更倾向于哪个方案。",
  "先让 AI 列出公平比较三种算法需要固定的条件。对照本轮的计算预算和初始设置，判断哪些结论只能用于这一次比较。",
  "如果 AI 说“所有采样点都达标，所以整个区间都达标”，你能反驳吗？请它画一个采样点之间出现窄谷的例子，再找出你最想加密检查的区域。",
  "把各项尺寸扰动引起的效率变化列给 AI，让它建议优先控制哪个加工误差。核对扰动幅度和单位，再判断排序是否合理。",
  "把报告里最有把握的一句结论交给 AI 质疑。用收敛记录、独立验证或公差数据回应，并写清还没有验证的工况。"
]
 const notice=step===tips.length-1?'<div class="ai-use-notice" style="border-top:1px solid #cbded3;margin-top:10px;padding-top:10px"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实记录使用的工具、用途和核验过程。未使用 AI 时，使用次数填 0。</div>':''
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8"><span>${tips[step]}</span>${notice}</div>`
}
const standalone5=location.protocol==='file:'||location.port==='4205'
const home5=standalone5&&location.port==='4205'?'http://127.0.0.1:4210/index.html':'./index.html'
const urls5=standalone5&&location.port!=='4205'?['实验一.html','实验二.html','实验三.html','实验四.html']:['lab1.html#/experiment/1/intro','lab2.html#/experiment/2/intro','lab3.html','lab4.html#/experiment/4/intro'].map(u=>home5.replace('index.html',u))
$('#brand5').href=home5+'#/home'
$('#workspace5').innerHTML=`<a class="nav-item" href="${home5}#/home">实验总览</a><a class="nav-item" href="${standalone5?'#7':home5+'#/records'}">学习记录</a>`
$('#side').onclick=()=>$('.sidebar').classList?.remove('is-open')
$('#menu5').onclick=()=>$('.sidebar').classList.toggle('is-open')
$('#guide5').onclick=()=>$('#guideBox5').showModal()
$('#backup5').onclick=()=>download('实验五草稿.json',JSON.stringify(d,null,2))
function render(){
 i=Math.max(0,titles.findIndex((_,j)=>location.hash==='#'+(j+1)))
 const q=questions[i]
 $('#side').innerHTML=['微分方程模型','梯度下降','有限差分','光栅优化','光栅工程优化'].map((t,j)=>`<a href="${urls5[j]||'#1'}" class="course-nav-item ${j===4?'selected':''}" ${j===4?'aria-current="page"':''}><span class="course-number">0${j+1}</span><span>实验${'一二三四五'[j]}<small>${t}</small></span><span class="nav-live-dot"></span></a>`).join('')
 $('#lab5').innerHTML=`<div class="course-heading"><div><a class="back-link" href="${home5}#/home">← 实验总览</a><div class="course-title-row"><span class="experiment-pill">实验五</span><span class="course-category">光通信 · 光栅优化强化版</span></div><h1>人工智能辅助的光栅逆向设计与工程优化</h1><p>从实验四的三层光栅出发，构建目标函数，比较算法，再验证设计能否经受加工偏差。</p></div>
 <div class="course-progress"><div class="progress-text">实验进度<strong>${count()} / 6</strong></div><div class="progress-track"><span style="width:${count()*100/6}%"></span></div></div></div>
 <nav class="chapter-nav" aria-label="实验五学习步骤">${titles.map((t,j)=>`<a class="chapter ${i===j?'current':''} ${d.done[j]?'done':''}" href="#${j+1}" ${i===j?'aria-current="step"':''}>${j===6?'':`<span>${d.done[j]?'✓':'0'+(j+1)}</span>`}${t}</a>`).join('')}</nav>
 <section class="panel">${location.protocol==='file:'?'<div class="gn">当前为离线阅读模式。请双击同目录的「启动实验五.cmd」进入计算版。两种模式的记录分开保存。</div>':''}${task4(true)}<h2>${heads[i]}</h2>${i?aiStudy5(i):''}
 ${i>0&&i<6?` <div class="gn">网页版 · RCWA 预计算回放　支持三种算法和三档预算。可拖动滑块探索几何及评分，回放前请恢复默认尺寸和权重。自定义求解需使用本机计算版。<br>${btn('defaults','恢复默认尺寸和权重',true)}</div>`:''}<div id="storageError" role="alert" class="bad">${storageError}</div><div id="status" role="status" class="${busy?'gn':'bad'}">${esc(msg)}</div>${body()}
 ${q?`<div class="quiz"><h3>随堂检查 · ${q[0]}</h3>${(q[5]?[0,1,2]:[0,1]).map(j=>`<label><input type="radio" name="answer" value="${j}" ${d.ans[i]===j?'checked':''}>${option12(q,j)}</label>`).join('')}${btn('check',d.done[i]?'已确认 · 再次检查':'检查并确认完成')}<p id="feedback" role="status">${d.done[i]?q[4]:''}</p></div>`:''}</section>
 <div class="stage-navigation">${i?`<a href="#${i}">← ${titles[i-1]}</a>`:'<span></span>'}<a class="next-step" href="${i===6?home5+'#/home':'#'+(i+2)}">${titles[i+1]||'实验总览'} →</a></div>`
 if(i===0&&active5().rows)paint(active5().rows)
 else if((i===4||i===6)&&d.verify)paint(d.verify)
 if(busy)document.querySelectorAll('#lab5 :is(input,button,select,textarea)').forEach(e=>e.disabled=true)
 $('#reset').disabled=busy
 if($('#lab5').hasAttribute?.('data-submitted'))lock5()
}
function lock5(){
 document.querySelectorAll('#lab5 :is(input,textarea,select,button):not(#angle,[data-act=csv],[data-act=download],[data-act=print]),#reset').forEach(e=>e.disabled=true)
}
function clearFrom(j){
 d.final=null
 d.done.length=Math.min(j===4?3:j,d.done.length)
 if(j<2)delete d.base
 if(j<=3)delete d.opt
 if(j<=4){delete d.verify;delete d.device;delete d.tol}
}
onhashchange=()=>{$('.sidebar').classList?.remove('is-open');if(!busy)msg='';render();scrollTo(0,0)}
document.oninput=({target:t})=>{
 if(busy)return
 if(!t.closest('#lab5')||t.id==='angle')return
 if(t.dataset.offset!=null){
  const j=+t.dataset.offset
  offset12[j]=+t.value
  t.nextElementSibling.textContent=t.value+' '+controls12[j][3]
  $('#optic12').innerHTML=tolerance12()
  return
 }
 if(t.name==='predict12'){
  d.predict12=+t.value;d.final=null
  const box=$('.course-link input[type=checkbox]')
  if(box)box.checked=false
  save();$('#saved12').textContent=prediction12()
  return
 }
 if(t.id==='blend5'){
  const ratio=+t.value/100,plan=active5()
  $('#morph5').innerHTML=shape(original5.map((v,k)=>v+(plan.x[k]-v)*ratio))
  t.nextElementSibling.textContent=t.value+'%'
  return
 }
 let {x,w,note}=t.dataset
 const confirmBox=$('.course-link input[type=checkbox]')
 if(confirmBox)confirmBox.checked=false
 d.final=null
 if(x!=null||w!=null){
  clearFrom(x!=null?0:2)
  t.nextElementSibling.textContent=t.value
  if(x!=null){d.x[x]=+t.value;$('#shape').innerHTML=shape(d.x)}
  else{d.w[w]=+t.value;$('#score').innerHTML=score()}
 }else if(note!=null){d.notes[note]=t.value;if(i<6)d.done[i]=false}
 else if(t.name==='answer'){d.ans[i]=+t.value;d.done[i]=false}
 if(i<6){
  $('#feedback').textContent=''
  $('.quiz button').textContent='检查并确认完成'
  document.querySelectorAll('#lab5 .chapter').forEach((el,j)=>{
   if(j<6){el.classList.toggle('done',!!d.done[j]);el.querySelector('span').textContent=d.done[j]?'✓':'0'+(j+1)}
  })
 }else $('#saved').textContent='已确认 '+count()+' / 6　·　本机草稿'
 $('.progress-text strong').textContent=count()+' / 6'
 $('.progress-track span').style.width=count()*100/6+'%'
 save()
}
document.onchange=({target:t})=>{
 if(!t.closest('#lab5')||busy)return
 if(t.id==='blend5'||t.dataset.offset!=null||t.name==='predict12')return
 if(t.id==='angle')d.angle=+t.value
 else if(t.id==='budget'){clearFrom(3);d.n=+t.value}
 else if(!t.matches('input[type=range]'))return
 msg='';save();render()
}
function download(name,text){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('#reset').onclick=()=>{if(!busy&&confirm('清空本浏览器的实验五记录？实验四不受影响。')){localStorage.removeItem(key);bridge.reset(5);;location.hash='1';location.reload()}}
$('#lab5').onclick=async e=>{
 if(e.target.dataset.scene!=null&&!busy){
  const k=e.target.dataset.scene
  if(k==='reset')offset12=[0,0,0]
  else scene12=+k
  document.querySelectorAll('#eng12 .nav12 button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===scene12)))
  $('#step12').innerHTML=sceneBody12()
  return
 }
 if(e.target.dataset.review&&!busy){
  teacher5=e.target.dataset.review==='teacher'
  refreshReview5()
  return
 }
 const a=e.target.dataset.act
 if(!a||busy)return
 msg=''
 if(a==='defaults'){
  if(d.x.join()!=='790,180,1100,220,82.7'){clearFrom(0);d.x=[790,180,1100,220,82.7]}
  if(d.w.join()!=='50,20,30'){clearFrom(2);d.w=[50,20,30]}
 }else if(a==='check'){
  let q=questions[i],ok=[gratingTopWidth(d.x)>=100,d.base,d.w.some(Boolean),d.opt,d.verify,d.device&&d.tol][i]
  let why=d.ans[i]!==q[3]?(d.ans[i]==null?'请先选择答案。':'再想一想。'+q[4]):!ok?'请先完成本页计算或修正参数。':i&&!d.notes[i]?.trim()?'请写下你的观察。':''
  if(why){$('#feedback').textContent=why;return}
  if(!d.done[i])globalThis.courseAPI?.confirmStep?.(5)
  d.done[i]=true
 }else if(a.startsWith('pick')){clearFrom(4);d.pick=+a.slice(-1)}
 else if(a==='print'){print();return}
 else if(a==='csv'){download('实验五工况.csv','波长(nm),角度(°),TE,TM,PDL(dB),基本达标,进阶达标,效率绝对差(百分点)\n'+d.verify.map(([p,q],k)=>[1525+k%91*.5,47+Math.floor(k/91)*.25,p,q,pdl4(p,q),+qualifies4(p,q),+qualifies4(p,q,true),100*Math.abs(p-q)].join(',')).join('\n'));return}
 else if(a==='download'){download('实验五报告.txt',reportText5());return}
 else if(a==='submit'){
  if(count()===6&&d.notes[6]?.trim())d.final=new Date().toLocaleString()
  else msg='请确认全部六个环节并填写总结。'
 }else{
  if(location.protocol==='file:')msg='请双击「启动实验五.cmd」使用本机计算。'
  else if(d.x.join()!=='790,180,1100,220,82.7'||(a!=='base'&&d.w.join()!=='50,20,30'))msg='该组合没有预计算数据，请点击上方「恢复默认尺寸和权重」。'
  else if(['base','opt'].includes(a)&&gratingTopWidth(d.x)<100)msg='顶宽不足 100 nm，请先调整结构。'
  else if(a==='opt'&&!d.w.some(Boolean))msg='请先设置非零权重。'
  else{
   busy=true;msg='正在读取 RCWA 预计算数据…';render()
   $('#status').scrollIntoView({block:'center'})
   try{
    const file=a==='base'?'base':a==='opt'?'opt'+d.n:d.n+'-'+d.pick
    const r=await fetch(new URL('./rcwa5-'+file+'.json?v=film4530',import.meta.url))
    if(!r.ok)throw Error('HTTP '+r.status)
    const raw=await r.json()
    if(['tol','device'].includes(a)&&raw.filmAirToQuartzNm?.join(',')!==filmId5)throw Error('膜层参数与回放数据不一致，请刷新页面。')
    const result=['base','opt'].includes(a)?raw:raw[a]
    if(!result)throw Error('数据不完整')
    d.mode='RCWA 预计算回放 · PDL-dB-v2'
    if(a==='opt'){clearFrom(4);d.pick=result.findIndex(o=>o.loss===Math.min(...result.map(v=>v.loss)))}
    d[a]=result;d.final=null;msg=''
   }catch(err){msg='读取失败，请检查网络后重试。'+err.message}
   busy=false
  }
 }
 save();render()
 if(msg)$('#status').scrollIntoView({block:'center'})
}
syncFour5()
render()

bridge.readers[5]=(full=true)=>!full?{i,key}:({i,key,d,ready:count()===6&&!!d.notes[6]?.trim()&&!!d.base&&!!choice()&&!!d.verify&&!!d.device&&!!d.tol,report:reportText5(),responses:responses5(),issue:reportIssue5(),lock:lock5});
bridge.attach(bridge.config,bridge.student,5);