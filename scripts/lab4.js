const bridge=globalThis.courseAPI;
const localStorage=bridge.store;
import {samples as data, checks} from './gratingData.js';
import {escapeHTML as e, downloadFile as dl} from './utils.js';
import {icon} from './visuals.js';
const ids=['intro','data','a','b','c','d','summary'], titles=['认识光通信','搭建光栅','评价性能','探索高度','AI 辅助设计','独立验证','实验报告']
const questions=[
['一根光纤，怎样把多路信号分开？','光栅在接收端起什么作用？',['放大所有信号','把不同波长的光分向不同通道','让所有光沿同一方向传播'],1,'不同波长的光经光栅后沿不同方向传播，接收器分别收集。'],
['哪些尺寸可以改变？','其他参数不变时，底角接近 90°，横截面更接近什么形状？',['矩形','三角形','圆形'],0,'侧壁逐渐竖直，顶宽接近底宽。'],
['平均效率高，就一定合格吗？','初始结构的平均效率超过 90%，能否通过基本验收？',['可以，平均值已足够','可以，只要一种偏振合格','不能，最低效率和最大偏振差都要检查'],2,'TE 和 TM 的最低效率都不足 90%，最大偏振差也超过了 3 个百分点。'],
['中间层越高，效率就越高吗？','平均效率最高和偏振差最小出现在同一高度吗？',['相同','不同'],1,'在这次扫描中，平均效率在 1205 nm 最高，偏振差在 1125 nm 最小。'],
['怎样把设计要求说给 AI？','每个参数取 20 个值，五个参数共有多少种组合（暂不排除无效结构）？',['100','100 000','3 200 000'],2,'五个选择相互独立，20 的五次方是 320 万。搜索算法可以减少试算次数。'],
['换一组更密的工况，还能达标吗？','9 个工况都合格，可以直接认定设计通过吗？',['不可以，采样点之间仍可能超限','可以，已覆盖两端'],0,'需要固定尺寸，在更密的独立网格上重新计算。有限个点也不能保证连续范围的每一点。']]
const key='mojing.grating.design.v2',start=[790,180,1100,220,82.7],labels=['底宽 w','底层 h₁','中层 h₂','顶层 h₃','底角 β'],limits=[[500,1000],[50,500],[600,1800],[50,500],[75,90]]
const modes={A:'均衡设计',B:'效率优先',C:'偏振一致性优先'},colors=['#116960','#bf602c','#5058a0','#aa4169']
const prompt='请帮我设计用于光通信的三层梯形透射光栅。空气侧入射，周期 1064 nm，半无限 SiO₂ 基底，脊从下到上为 SiO₂、TiO₂、SiO₂。波长 1525–1570 nm，角度 47°–55°，独立组合。调整底宽、三层高度与底角，使 TE 和 TM 正一级最低透射效率都达到 90%，最大偏振差不超过 3 个百分点。请建议搜索策略，说明如何验证，并区分推测和计算结果。'
let d={x:[...start],wave:1547.5,h:1100,trials:[],weight:'A',prompt,ai:'',answer:[],done:[],note:'',last:0}
try{Object.assign(d,JSON.parse(localStorage.getItem(key)))}catch{}
let i=0,pending='',message='',clock,feedback='',notify
const $=s=>document.querySelector('#lab4 '+s),url=j=>'#/experiment/4/'+ids[j],count=()=>d.done.filter(Boolean).length
const fmt=x=>x.toFixed(2),pct=x=>fmt(100*x),dimensions=x=>x.map((v,j)=>v.toFixed(j===4?5:3)+(j===4?'°':' nm')).join(' · ')
const top=x=>x[0]-2*(x[1]+x[2]+x[3])/Math.tan(x[4]*Math.PI/180)
const metrics=rows=>[0,1].map(j=>Math.min(...rows.map(r=>r[j]))).concat(rows.reduce((a,r)=>a+r[0]+r[1],0)/(2*rows.length),Math.max(...rows.map(r=>Math.abs(r[0]-r[1]))))
const grade=([a,b,,g])=>Math.min(a,b)>=.95&&g<=.01?'进阶达标':Math.min(a,b)>=.9&&g<=.03?'基本达标':'未达标'
const summary=s=>s.map((v,k)=>pct(v)+(k===3?' 个百分点':'%')).join(' / ')+' · '+grade(s)
const button=(id,t,second=false)=>['trial','custom'].includes(id)?'':`<button class="btn btn-${second?'secondary':'primary'}" data-g="${id}" ${pending?'disabled':''}>${t}</button>`
function save(){
 try{localStorage.setItem(key,JSON.stringify(d));return true}catch{notify?.('本地存储不足，请及时下载备份');return false}
}
function invalidate(...steps){for(const j of steps)d.done[j]=false;delete d.final;feedback=''}
function table(head,rows){return `<div class="gt"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(t=>`<td>${t}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`}
function comparison(rows){return table(['方案','TE 最低','TM 最低','平均效率','最大差（百分点）','判断'],rows.map(([name,s])=>[name,...s.map((v,k)=>pct(v)+(k===3?'':'%')),grade(s)]))}
const rules=`<div class="gn">基本目标　TE、TM 最低效率均 ≥ 90%，最大偏振差 ≤ 3 个百分点。<br>进阶目标　两者均 ≥ 95%，最大偏振差 ≤ 1 个百分点。</div>`
function beam(){
 const y=52+136*(d.wave-1525)/45
 const angle=Math.asin((Math.sin(51*Math.PI/180)-d.wave/1064)/1.4484)*180/Math.PI
 return `<svg viewBox="0 0 620 245" role="img" aria-label="复用光经过透射光栅按波长分离"><defs><linearGradient id="fiber"><stop stop-color="#d3e7b8"/><stop offset="1" stop-color="#6fa5a6"/></linearGradient></defs>
 <text x="25" y="68">多波长光纤</text><path d="M24 120H149" stroke="url(#fiber)" stroke-width="29" stroke-linecap="round"/>
 ${['#307fa5','#138672','#ce6b31'].map((c,j)=>`<path d="M15 ${114+j*6} H148 L269 120 L482 ${52+68*j}" stroke="${c}" stroke-width="2.6" fill="none"/><rect x="485" y="${36+68*j}" width="108" height="32" rx="8" fill="${c}" opacity=".12"/><text x="539" y="${57+68*j}" fill="${c}" text-anchor="middle">${[1525,1547.5,1570][j]} nm</text>`).join('')}
 <path d="M269 120L482 ${y}" stroke="#233e33" stroke-dasharray="6 4" stroke-width="2"/><circle cx="482" cy="${y}" r="6" fill="#233e33"/>
 <g transform="rotate(-19 270 120)"><rect x="264" y="48" width="14" height="144" rx="3" fill="#85b6ba"/>${Array.from({length:10},(_,k)=>`<rect x="253" y="${51+14*k}" width="12" height="8" fill="#265765"/>`).join('')}</g>
 <text x="222" y="223">透射光栅</text><text x="492" y="21">接收通道</text></svg>
 <div class="grow"><b>${d.wave} nm</b><span>正一级透射角　${fmt(angle)}°</span></div>`
}
function shape(x){
 let z=0,H=x[1]+x[2]+x[3],scale=Math.min(255/H,.26),w=t=>Math.max(0,x[0]-2*t/Math.tan(x[4]*Math.PI/180))*scale/2
 const layers=x.slice(1,4).map((h,k)=>{
 const a=w(z),b=w(z+h),y=306-z*scale,t=y-h*scale;z+=h
 return `<path d="M${185-a} ${y}H${185+a}L${185+b} ${t}H${185-b}Z" fill="${['#8fc0ca','#287872','#aed8de'][k]}" stroke="white"/> <path d="M${185+(a+b)/2} ${(y+t)/2}L320 ${[287,191,96][k]}h15" stroke="#71877d" fill="none"/><text x="341" y="${[292,196,101][k]}">${['h₁  SiO₂','h₂  TiO₂','h₃  SiO₂'][k]}</text>`}).join('')
 return `<svg viewBox="0 0 440 375" role="img" aria-label="单周期三层梯形截面"><path d="M32 13l67 63m-16 -3l16 3 -4 -16" stroke="#cc6b32" fill="none" stroke-width="3"/><text x="115" y="26">空气侧入射</text><rect x="0" y="306" width="440" height="43" fill="#d5e8ec"/>${layers}<text x="185" y="333" text-anchor="middle">半无限 SiO₂ 基底</text><text x="185" text-anchor="middle" y="369">底宽 ${fmt(x[0])} nm　·　β ${fmt(x[4])}°</text></svg><p class="${top(x)<100?'bad':'gn'}">顶宽 ${fmt(top(x))} nm　${top(x)<100?'尺寸无效，请增大底角或底宽':'满足顶宽 ≥ 100 nm'}</p>`
}
function controls(){return labels.map((l,j)=>`<label>${l}（${j===4?'°':'nm'}）<span class="grow"><input type="range" data-x="${j}" aria-label="${l}" min="${limits[j][0]}" max="${limits[j][1]}" step="${j===4?.1:1}" value="${d.x[j]}"><output>${d.x[j]}</output></span></label>`).join('')}
function maps(rows){
 return `<div class="maps">${['TE 正一级效率','TM 正一级效率','偏振绝对差'].map((title,j)=>{
 const vals=rows.map(r=>100*(j===2?Math.abs(r[0]-r[1]):r[j])),a=j===2?0:i===2?85:Math.floor(Math.min(...vals)),b=j===2?Math.max(1,Math.ceil(Math.max(...vals))):100
 const extreme=j===2?Math.max(...vals):Math.min(...vals),k=vals.indexOf(extreme)
 return `<div><b>${title}${j===2?'（百分点）':'（%）'}</b><div class="heat"><span><small>55°</small><small>47°</small></span><canvas width="364" height="132" data-map="${j}" aria-label="${title}热力图"></canvas></div><div class="grow"><small>1525 nm</small><small>1570 nm</small></div><div class="grow">${a}<i style="background:linear-gradient(90deg,#f9f4d5,${j===2?'#a63943':'#06565e'})"></i>${b}</div><p>${j===2?'最大':'最低'} ${fmt(extreme)}　·　${1525+k%91*.5} nm / ${47+Math.floor(k/91)*.25}°</p></div>`
 }).join('')}</div><p id="read4">横轴为波长，纵轴为入射角。移动指针或点按色块可查看同一工况下的三个数值。</p>`
}
function paint(rows){
 document.querySelectorAll('#lab4 canvas').forEach((c,j)=>{
 const ctx=c.getContext('2d'),v=rows.map(r=>100*(j===2?Math.abs(r[0]-r[1]):r[j])),a=j===2?0:i===2?85:Math.floor(Math.min(...v)),b=j===2?Math.max(1,Math.ceil(Math.max(...v))):100
 v.forEach((s,k)=>{const t=(s-a)/(b-a);ctx.fillStyle='rgb('+[249,244,213].map((u,l)=>Math.round(u+( (j===2?[166,57,67]:[6,86,94])[l]-u)*t)).join(',')+')';ctx.fillRect(k%91*4,(32-Math.floor(k/91))*4,4,4)})
 c.onpointermove=c.onpointerdown=ev=>{const x=Math.min(90,Math.max(0,Math.floor(ev.offsetX/c.clientWidth*91))),y=32-Math.min(32,Math.max(0,Math.floor(ev.offsetY/c.clientHeight*33))),[p,q]=rows[91*y+x];$('#read4').textContent=`${1525+x*.5} nm · ${47+y*.25}°　TE ${pct(p)}%　TM ${pct(q)}%　偏振差 ${pct(Math.abs(p-q))} 个百分点`}
 })
}
function curves(series,axis){
 const captions=['TE 最低','TM 最低','双偏振平均','最大偏振差']
 return `<div class="plots">${[[0,1,2],[3]].map(keys=>{
 const vals=series.flatMap(r=>keys.map(k=>100*r[1+k])),lo=Math.floor(Math.min(...vals)),hi=Math.max(lo+1,Math.ceil(Math.max(...vals)))
 return `<div><div>${keys.map(k=>`<b style="color:${colors[k]}">━ ${captions[k]} </b>`).join('')}${keys.length===1?'（百分点）':'（%）'}</div><svg viewBox="0 0 420 216">${[0,.25,.5,.75,1].map(t=>`<path d="M48 ${170-t*150}H395" stroke="#dce4dc"/><text x="40" y="${175-t*150}" text-anchor="end">${+(lo+t*(hi-lo)).toFixed(1)}</text>`).join('')}${keys.map(k=>`<polyline fill="none" stroke="${colors[k]}" stroke-width="2.6" points="${series.map((r,j)=>[48+347*j/Math.max(1,series.length-1),170-150*(r[k+1]*100-lo)/(hi-lo)].join(',')).join(' ')}"/>`).join('')}<text x="48" y="198">${series[0][0]}</text><text x="222" y="198" text-anchor="middle">${axis}</text><text x="395" y="198" text-anchor="end">${series.at(-1)[0]}</text></svg></div>`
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
 <h2 class="ps-next">1.5　怎样判断光栅设计是否合格？</h2>
 <p>不同通道的波长不同，入射角和光的偏振也可能变化。我们希望即使在最不利的条件下，目标方向仍能得到足够的光，且切换偏振时功率变化很小。</p>
 <div class="gn"><b>基本目标</b>　在 1525–1570 nm 和 47°–55° 的任意组合下，TE、TM 两种偏振的正一级透射效率都要达到 <b>90%</b>，同一工况下两者相差不超过 <b>3 个百分点</b>。</div>
 <details class="opt-read"><summary>选读 · TE 和 TM 是什么？为什么两项指标都要看？</summary><p>入射光的传播方向和光栅表面法线确定入射面。TE 的电场垂直于入射面，TM 的电场平行于入射面。光栅对二者的响应可能不同。例如，同一工况下 TE 为 96%、TM 为 91%，两者都超过 90%，但相差 5 个百分点，仍未达标。</p></details>
 <details class="opt-read"><summary>选读 · 进阶挑战</summary><p>在相同工作范围内，把两种偏振的最低效率都提高到至少 95%，并把最大偏振差控制在 1 个百分点以内。</p></details>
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
 ${tip<=H?`<circle cx="${cx}" cy="${y(end)}" r="5" fill="#af411c"/><text x="${cx}" y="${y(end)-13}" text-anchor="middle" fill="#af411c">侧壁相交</text>`:`<path d="M${cx-a(H)} ${y(H)-6}v-10m0 5h${2*a(H)}m0 5v-10" fill="none" stroke="#99501f"/><text x="${cx}" y="${y(H)-22}" text-anchor="middle">顶宽 ${fmt(top(x))} nm</text>`}`
 return `<svg viewBox="0 0 420 336" role="img" aria-label="${annotate?'从空气侧入射的单周期三层光栅':'当前尺寸对应的梯形光栅截面'}">${annotate?sub:'<rect x="12" y="292" width="396" height="41" fill="#d4e6ed"/>'}${teeth}${labels4}${info}</svg>`
}
function geometry4(x){
 const width=top(x)
 return `<div class="${width<100?'bad':'gn'}">${width<=0?'侧壁已相交，无法形成完整的梯形。':'当前顶宽 <b>'+fmt(width)+' nm</b>，'+(width<100?'小于 100 nm，未通过几何检查。':'满足顶宽 ≥ 100 nm 的要求。')}${width<100?'请增大底角或底宽，或减小总高度。':''}</div>`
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
 <p>上图保留初始结构作对照。下图可以调节<b>底宽 w、三层高度 h₁、h₂、h₃ 和底角 β</b>。先把底角调到 90°，观察侧壁和顶宽。恢复初始尺寸后，只增加中层高度，顶宽怎样变化？</p>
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
 const tests=[['TE 最低效率',pct(te)+'%','≥ 90%',te>=.9],['TM 最低效率',pct(tm)+'%','≥ 90%',tm>=.9],['双偏振平均效率',pct(avg)+'%','参考指标',null],['最大偏振差',pct(gap)+' 个百分点','≤ 3 个百分点',gap<=.03]]
 const pass=tests.every(t=>t[3]!==false)
 const k=rows.findIndex(([p,q])=>p===te&&q===tm&&Math.abs(p-q)===gap)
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
 <h2>3.1　怎样计算光栅的衍射效率？</h2>
 <p>上一步检查了光栅的形状。现在让一束光从空气侧斜射到光栅上，看看有多少光进入我们需要的方向。</p>
 <div class="scene"><svg viewBox="0 0 520 242" role="img" aria-label="入射光从左上方射到光栅，部分反射，透射光分向左下方的正一级和右下方的零级">
 <rect x="12" y="107" width="496" height="130" rx="7" fill="#deedf1"/>
 <text x="25" y="93">空气</text><text x="25" y="138">SiO₂ 基底</text>
 ${Array.from({length:15},(_,n)=>'<path d="M'+(25+n*32)+' 107l3 -14h16l3 14Z" fill="#619e9a"/>').join('')}
 <path d="M260 5V231" stroke="#7f938e" stroke-dasharray="4 5"/><text x="270" y="28">法线</text>
 <g fill="none" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
 <path d="M151 12L260 100m-17 -2l17 2 -5 -15" stroke="#234d67"/>
 <path d="M260 100L369 12m-17 2l17 -2 -5 15M260 100L328 205m-15 -8l15 8 -1 -17" stroke="#819197"/>
 <path d="M260 100L204 205m-1 -17l1 17 15 -9" stroke="#c2551f" stroke-width="5"/></g>
 <text x="78" y="32">入射光</text><text x="382" y="32">反射光</text><text x="341" y="211">零级透射</text><text x="55" y="211" fill="#a64013" font-weight="bold">正一级透射</text>
 </svg><small>示意图只画出部分光路，箭头粗细不表示功率大小。</small></div>
 <div class="gn"><b>正一级透射效率</b> = 正一级透射光功率 ÷ 入射光功率 × 100%</div>
 <details><summary>选读 · RCWA 怎样算出这些功率？</summary><p>严格耦合波分析（RCWA）把梯形沿高度分成许多薄层，在每层用一组空间谐波表示光场，再让相邻层交界处的切向电场和磁场连续。由此求出各衍射级次的光场，再计算各自携带的功率。TE 和 TM 的电场分别垂直、平行于入射面，需要分别计算。</p></details>
 <h2>3.2　为什么要检查 3003 个工况？</h2>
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
 <p>本页使用统一的初始结构。点击下方按钮，读取预先用 RCWA 算好的数据，生成热力图和验收表。</p>
 <details><summary>选读 · 查看初始尺寸与采样精度</summary><p>周期 1064 nm，底宽 790 nm，三层高度从下到上为 180、1100、220 nm，底角 82.7°。上一环节调节的尺寸不影响本次对照。采样结果反映网格点上的表现，若要排查点与点之间的窄峰或低谷，还需进一步加密采样。</p></details>
 <div class="actions">${button('base',d.base?'重新评价初始结构':'评价初始结构')}</div>
 ${d.base?`<h2>3.3　怎样读懂三张热力图？</h2>
 <p>横轴是波长，纵轴是入射角。前两张图共用色标，绿色越深，效率越高。第三张图红色越深，偏振差越大。</p>
 <p><b>试一试</b>　移动指针或点按任一张图，比较左下角和右上角。两种偏振的效率在哪里最低？那里的偏振差有多大？</p>
 ${maps(rows)}
 <div class="actions"><button type="button" class="btn btn-secondary" id="cornerLo4">查看左下角</button><button type="button" class="btn btn-secondary" id="cornerHi4">查看右上角</button></div>
 <h2>3.4　平均效率高，就一定合格吗？</h2>
 <p>初始结构的平均效率为 <b>${pct(avg)}%</b>。验收时，每一种偏振都要在全部采样点上达标，还要逐点比较两种偏振的效率。</p>
 <div class="results4"><table aria-label="初始结构基本目标验收表"><thead><tr><th>评价指标</th><th>初始结构</th><th>基本要求</th><th>判断</th></tr></thead><tbody>
 ${tests.map(([label,value,limit,ok])=>`<tr><td>${label}</td><td>${value}</td><td>${limit}</td><td class="${ok===false?'miss':''}">${ok===null?'—':ok?'达标':'未达标'}</td></tr>`).join('')}</tbody></table></div>
 <p><b>${pass?'通过':'未通过'}基本验收。</b>${k<0?'请分别查看各图的极值位置。':'两种偏振的最低效率和最大偏振差都出现在 '+(1525+k%91*.5)+' nm、'+(47+Math.floor(k/91)*.25)+'°。'}</p>
 <details><summary>选读 · 四项指标怎样统计？</summary><p>设第 j 个工况的效率分别为 Tⱼ 和 Mⱼ，均取 0 到 1 之间的小数。TE 和 TM 最低效率分别取各自的最小值。平均效率是全部 6006 个效率值的算术平均。最大偏振差为 100 × maxⱼ |Tⱼ − Mⱼ|，单位是百分点。先在同一点相减，再找最大值。</p>${aiStudy4(2)}</details>
 <details><summary>选读 · 进阶目标</summary><p>两种偏振的最低效率均达到 95%，最大偏振差不超过 1 个百分点。</p></details>
 <h2>3.5　怎样改善光栅性能？</h2>
 <p>如果只改变中间层高度 h₂，最低效率能提高吗？偏振差会同时减小吗？下一步保持其余四个尺寸不变，沿高度逐点扫描，比较两项指标的变化。</p>`:''}</div>`
}
function bindAssess4(){
 const btn=$('#scanDemo4')
 if(!btn?.addEventListener)return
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
  $('#read4').textContent=(1525+.5*x)+' nm · '+(47+.25*y)+'°　TE '+pct(p)+'%　TM '+pct(q)+'%　偏振差 '+pct(Math.abs(p-q))+' 个百分点'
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
function step(){
 switch(i){
 case 0:return introPath()
 case 1:return buildLesson4()
 case 2:return assess4()
 case 3:return `<p>保持底宽 790 nm、底层 180 nm、顶层 220 nm 和底角 82.7°。先选两个不同高度试算，再看完整曲线。预测一下，最高的梯形会表现最好吗？</p>
 <div class="gn"><label>中层高度 h₂　<output id="hv">${d.h} nm</output><input id="height" type="range" min="900" max="1450" step="5" value="${d.h}"></label><div class="actions">${[1000,1100,1200,1300].map(h=>button(h,h+' nm',true)).join('')}${button('add','记录本次试算')}${button('scan','扫描参数')}</div></div>
 ${d.trials.length?comparison(d.trials.map(h=>[h+' nm',data.scan.find(r=>r[0]===h).slice(1)])):''}
 ${d.scan?curves(data.scan,'中层高度（nm）')+'<div id="current4">'+comparison([['当前 '+d.h+' nm',data.scan.find(r=>r[0]===d.h).slice(1)]])+`</div><p>绿色与橙色曲线都不低于 90%，且右图最大差不超过 3 个百分点时，才满足基本目标。拖动滑块核对具体读数。</p>`:''}
 <small>预计算扫描 · 900–1450 nm，间隔 5 nm，每个高度取 9 × 7 个工况。第 6 步在密网格上复核。</small>`
 case 4:return `<p>每个尺寸只选 20 个值，全部组合也很难逐一试算。先向 AI 说明目标，再用物理计算检验建议。</p><label>可编辑的提问模板<textarea id="prompt" rows="4">${e(d.prompt)}</textarea></label>${button('copy','复制提问',true)} <small>粘贴到你使用的 AI 工具中。网页不会自动发送内容。</small><label>记录 AI 建议与自己的选择理由<textarea id="ai" placeholder="AI 建议优先改善哪项指标？如何验证该建议？">${e(d.ai)}</textarea></label>
 <h3>选择设计策略</h3><div class="actions">${Object.entries(modes).map(([k,t])=>button(k,t,d.weight!==k)).join('')}</div><p>${{A:'兼顾最低效率、平均效率与偏振差。',B:'给两种偏振中较低的效率更大权重。',C:'给同一工况下的偏振差更大权重。'}[d.weight]}权重表达偏好，实际结果仍要验证。</p>
 <div class="actions">${button('play','回放 30 代联合搜索') }${button('custom','从第 2 步尺寸实时优化',true)}</div><small>网页回放使用差分进化的预计算记录，每次用 9 个工况筛选。</small><div id="history">${historyView()}</div>`
 case 5:return !d.run?`<p>先在第 5 步完成一次搜索，选定要验证的结构。</p><a class="btn btn-primary" href="${url(4)}">去做联合设计</a>`:`<p>锁定五个尺寸，关闭优化器。按 0.5 nm 和 0.25° 的间隔检查 91 × 33 个工况，检验粗搜索是否漏掉了低效率区域。${d.source==='差分进化回放'?'回放方案使用独立预计算数据。':'自定义方案由本机实时复算。'}</p>${rules}<p>${modes[d.weight]}　${dimensions(d.run.at(-1).slice(1,6))}</p>${button('verify','验证 3003 个工况')}${d.verified?comparison(results())+maps(d.verified)+button('csv','下载逐点数据',true):''}<p>单参数对照固定为扫描中平均效率最高的高度。全域验证采用同一精度，未达标的设计也可以提交，请说明限制因素。</p>`
 }
}
function results(){return [['初始',metrics(data.initial)],['仅调 h₂ · 1205 nm',metrics(data.single)],['我的联合设计',metrics(d.verified)]]}
function historyView(n=d.run?.length){
 if(!d.run)return ''
 const rows=d.run.slice(0,n),r=rows.at(-1)
 return `<div class="split"><div id="profile">${shape(r.slice(1,6))}</div><div><h3>${d.source} · 第 ${r[0]} 轮</h3><p>${dimensions(r.slice(1,6))}</p><div class="gn">TE 最低 ${pct(r[6])}%　TM 最低 ${pct(r[7])}%<br>平均效率 ${pct(r[8])}%　最大差 ${pct(r[9])} 个百分点</div><p>以上为粗网格结果，最终结论见独立验证。</p></div></div>${curves(rows.map(r=>[r[0],...r.slice(6,10)]),'搜索轮次')}`
}
function responses(){
 return questions.map((q,j)=>d.done[j]?q[2][d.answer[j]]:'待确认')
}
function reportIssue(){
 if(pending)return '计算进行中，请等本轮计算完成再提交。'
 if(count()!==6||!d.run||!d.verified)return '请完成六个环节和独立验证。'
 if(!d.note.trim())return '请先填写设计评价与心得。'
 if(d.note.length>50000)return '设计评价与心得最多 50000 个字符。'
 if(d.prompt.length+d.ai.length+1>50000)return '第 5 步的提问与建议合计最多 49999 个字符。'
 return ''
}
function report(){
 return ['实验四　人工智能辅助光栅设计','周期 1064 nm | 1525–1570 nm × 47°–55° | 空气侧正一级透射',
 '参数顺序　w / h₁ / h₂ / h₃ / β','初始　'+dimensions(start),'第 2 步探索　'+dimensions(d.x),'记录高度（nm）　'+d.trials.join('、'),
 '波长探索　'+d.wave+' nm',...(d.trial?['第 2 步 63 点试算　'+summary(d.trial)]:[]),
 'AI 提问　'+d.prompt,'建议与判断　'+d.ai,'策略　'+modes[d.weight]+'　'+(d.source||''),'我的方案　'+(d.run?dimensions(d.run.at(-1).slice(1,6)):'待设计'),
 '独立验证　TE 最低 / TM 最低 / 平均效率 / 最大偏振差',...(d.verified?results().map(([k,v])=>k+'　'+summary(v)):['待验证']),
 ...responses().map((answer,j)=>titles[j]+'　'+answer),'设计评价与心得　'+d.note].join('\n')
}
function finalView(){
 return `<p>已确认 ${count()} / 6 个环节。${questions.map((_,j)=>d.done[j]?'':`<a href="${url(j)}">补做「${titles[j]}」 </a>`).join('')}</p><label>设计评价与心得<textarea id="note" placeholder="比较初始结构和优化方案。最难满足的条件是什么？下一次会怎样调整？">${e(d.note)}</textarea></label><pre id="report">${e(report())}</pre>${d.verified?maps(d.verified):''}<div class="actions">${button('submit','保存报告到本机')}${button('download','下载文字报告',true)}${button('print','打印 / 保存 PDF',true)}</div><p>${globalThis.courseAPI?.student?'正式提交请使用页面上方的「提交报告给教师」。本机保存不会发送给教师。':''}</p><p id="receipt">${d.final?'报告已保存到本机 · '+new Date(d.final).toLocaleString()+'。教师参考设计通过进阶目标，双偏振最低约 95.92%，最大差约 0.54 个百分点。':'本地报告仅保存在当前浏览器。'}</p>`
}
function quiz(){
 const q=questions[i]
 return `<section class="quiz"><h3>随堂判断　·　${q[1]}</h3>${q[2].map((s,j)=>`<label><input type="radio" name="g4" value="${j}" ${d.answer[i]===j?'checked':''}> ${s}</label>`).join('')}${button('check',d.done[i]?'重新批阅':'确认提交并批阅')}<p role="status" id="feedback">${feedback||(d.done[i]?'回答正确，已确认。'+q[4]:'')}</p></section>`
}
export function optics(page){
 clearInterval(clock);i=page==='extension'?5:Math.max(0,ids.indexOf(page));feedback='';message=''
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
  "把扫描结果中的几个高度和对应指标列给 AI，请它分别按平均效率和偏振差排序。回到曲线上找出两个最优点，位置重合吗？",
  "先自己写一版设计要求，让 AI 扮演接手任务的工程师，只追问还缺哪些参数范围、单位和验收条件。补齐后再运行设计。",
  "把粗采样和加密采样的结果并排列出。请 AI 解释最差效率为什么可能改变，再核对两次验证使用的结构尺寸是否一致。",
  "请 AI 扮演验收人员，找出报告中缺少依据的一项判断。用独立验证得到的最低效率和最大偏振差回应它。"
]
 const notice=step===tips.length-1?'<div class="ai-use-notice" style="border-top:1px solid #cbded3;margin-top:10px;padding-top:10px"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实记录使用的工具、用途和核验过程。未使用 AI 时，使用次数填 0。</div>':''
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8"><span>${tips[step]}</span>${notice}</div>`
}
function show(){
 if(!$('#work4'))return
 progress()
 $('#work4').innerHTML=`${i===0?pulseLesson():i<=2?'':'<h2>'+(i===6?'光栅设计实验报告':questions[i][0])+'</h2>'}${i<3?'':aiStudy4(i)}${i===6?finalView():step()}<p class="${pending?'gn':'bad'}" role="status" id="msg4">${pending||message}</p>${i===6?'':quiz()}`
 if(i===0){bindPulse();bindPower4()}
 paint(i===2?data.initial:d.verified)
 if(i===2)bindAssess4()
 if(document.querySelector('#lab4')?.hasAttribute?.('data-submitted'))globalThis.courseAPI?.lockOptics?.()
}
function resetRun(){delete d.run;delete d.verified;delete d.source;invalidate(4,5)}
function ready(){
 return [true,top(d.x)>=100,d.base,d.scan&&d.trials.length>=2,d.run&&d.ai.trim()&&d.prompt.trim(),d.verified][i]
}
async function compute(action){
 if(action==='verify'&&d.source==='差分进化回放'){
   d.verified=checks[d.weight];invalidate(5);save();show();return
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
 if(action==='trial')d.trial=v
 if(action==='optimize'){resetRun();d.run=v;d.source='实时优化'}
 if(action==='verify'){d.verified=v;invalidate(5)}
 save()
 }catch(err){
   message=err.name==='TimeoutError'?'计算超时，请稍后重试。':'计算未完成。'+err.message
   if(!globalThis.courseAPI)message+=' 请检查本地实验四计算服务。'
 }
 finally{pending='';show()}
}
function play(){
 resetRun();d.run=data[d.weight];d.source='差分进化回放';save();show()
 let n=1
 const draw=()=>{const box=$('#history');if(!box||!d.run||n>d.run.length){clearInterval(clock);return}box.innerHTML=historyView(n++)}
 draw();clock=setInterval(draw,130)
}
export function bindOptics(render,toast){
 notify=toast;d.last=i;show()
 const root=document.querySelector('#lab4')
 const locked=()=>root.hasAttribute?.('data-submitted')
 root.oninput=ev=>{
 if(ev.target.id==='pulseBits')return
 const t=ev.target
 if(locked())return
 if(pending){show();return}
 if(t.name==='g4'){d.answer[i]=+t.value;invalidate(i);$('#feedback').textContent='';progress()}
 if(t.id==='wave'){d.wave=+t.value;$('#beam').innerHTML=beam()}
 if(t.dataset.x!=null){d.x[+t.dataset.x]=+t.value;t.nextElementSibling.textContent=t.value;$('#shape').innerHTML=liveUnit4(d.x);$('#checkWidth4').innerHTML=geometry4(d.x);delete d.trial;$('#trial').textContent='';invalidate(1);if(d.source==='实时优化')resetRun();progress();$('#feedback').textContent=''}
 if(t.id==='height'){d.h=+t.value;$('#hv').textContent=t.value+' nm';if(d.scan)$('#current4').innerHTML=comparison([['当前 '+d.h+' nm',data.scan.find(r=>r[0]===d.h).slice(1)]])}
 if(['ai','prompt','note'].includes(t.id)){
 if(t.id==='note'){
   const check=$('.course-link input[type=checkbox]')
   if(check)check.checked=false
 }
 d[t.id]=t.value;delete d.final;if(i===4){invalidate(4);progress();$('#feedback').textContent=''}else{$('#report').textContent=report();$('#receipt').textContent='草稿已修改，请重新核对并保存。'}}
 save()
 }
 
 root.onclick=async ev=>{
 const k=ev.target.closest('[data-g]')?.dataset.g
 if(!k||pending)return
 if(locked()&&!['download','print','csv','copy'].includes(k))return
 clearInterval(clock);message='';feedback=''
 if(['trial','optimize','verify','custom'].includes(k))return compute(k==='custom'?'optimize':k)
 if(k==='restore'){d.x=[...start];delete d.trial;invalidate(1);if(d.source==='实时优化')resetRun()}
 if(k==='base')d.base=true
 if(/^\d+$/.test(k))d.h=+k
 if(k==='add'&&!d.trials.includes(d.h)){d.trials.push(d.h);invalidate(3)}
 if(k==='scan'){if(d.trials.length<2)message='请先记录两个不同的高度，再进行扫描。';else d.scan=true}
 if(k==='copy'){try{await navigator.clipboard.writeText(d.prompt);toast('提问已复制')}catch{$('#prompt').select();toast('请手动复制选中的文字')}return}
 if(k in modes&&k!==d.weight){d.weight=k;resetRun()}
 if(k==='play')return play()
 if(k==='check'){
 const q=questions[i]
 if(d.answer[i]==null)feedback='请先选择一项。'
 else if(d.answer[i]!==q[3])feedback='还需修改。正确答案为「'+q[2][q[3]]+'」。'+q[4]+' 请改选后重新提交。'
 else if(!ready())feedback='回答正确。'+['','请先调整为有效结构。','请先计算初始结构。','请先记录两个高度并扫描。','请填写提问和 AI 建议，并完成一次搜索。','请先完成独立验证。'][i]
 else if(i===4&&d.prompt.length+d.ai.length+1>50000)feedback='请将提问与建议缩短至合计 49999 个字符以内。'
 else {
   d.done[i]=true
   globalThis.courseAPI?.confirmStep?.(4)
 }
 }
 if(k==='submit'){
 if(reportIssue())message=reportIssue()
 else {d.final=Date.now();if(!save()){delete d.final;message='保存失败，请下载报告。'}}
 }
 if(k==='download')return dl('实验四光栅设计.txt',report())
 if(k==='print')return window.print()
 if(k==='csv')return dl('实验四验证.csv','nm,deg,TE,TM,gap\n'+d.verified.map(([a,b],j)=>[1525+j%91*.5,47+Math.floor(j/91)*.25,a,b,Math.abs(a-b)].join(',')).join('\n'),'text/csv')
 save();show()
 if(k==='submit'&&d.final)$('#receipt').scrollIntoView({block:'nearest'})
 if(k==='check')$('#feedback').scrollIntoView({block:'nearest'})
 if(message)toast(message)
 }
}
export function backup4(){dl('实验四草稿.json',JSON.stringify(d),'application/json')}
export function opticsRecord(){return `<div class="panel record-card"><h3>实验四 · 人工智能辅助光栅设计</h3><p>${count()} / 6 已确认　${d.final?'本机已保存 '+new Date(d.final).toLocaleString():'本机草稿'}</p><a class="btn btn-secondary" href="${url(d.final?6:d.last)}">查看实验四</a></div>`}

bridge.readers[4]=(full=true)=>!full?{i,key}:({i,key,d,ready:count()===6&&!!d.note.trim()&&!!d.verified,report:report(),responses:responses(),issue:reportIssue()});
