import {prepare} from './platform.js';
const bridge=await prepare();
const localStorage=bridge.store;

const $=s=>document.querySelector(s), labels=['底宽 w','底层 h₁','中层 h₂','顶层 h₃','底角 β'],limits=[[500,1000],[50,500],[600,1800],[50,500],[75,90]]
const fmt=x=>x.toFixed(2),pct=x=>fmt(100*x),dimensions=x=>x.map((v,j)=>v.toFixed(j===4?5:3)+(j===4?'°':' nm')).join(' · ')
const top=x=>x[0]-2*(x[1]+x[2]+x[3])/Math.tan(x[4]*Math.PI/180)
const metrics=rows=>[0,1].map(j=>Math.min(...rows.map(r=>r[j]))).concat(rows.reduce((a,r)=>a+r[0]+r[1],0)/(2*rows.length),Math.max(...rows.map(r=>Math.abs(r[0]-r[1]))))
const grade=([a,b,,g])=>Math.min(a,b)>=.95&&g<=.01?'进阶达标':Math.min(a,b)>=.9&&g<=.03?'基本达标':'未达标'
const summary=s=>s.map((v,k)=>pct(v)+(k===3?' 个百分点':'%')).join(' / ')+' · '+grade(s)
function table(head,rows){return `<div class="gt"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(t=>`<td>${t}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`}
function comparison(rows){return table(['方案','TE 最低','TM 最低','平均效率','最大差（百分点）','判断'],rows.map(([name,s])=>[name,...s.map((v,k)=>pct(v)+(k===3?'':'%')),grade(s)]))}
const rules=`<div class="gn">基本目标　TE、TM 最低效率均 ≥ 90%，最大偏振差 ≤ 3 个百分点。<br>进阶目标　两者均 ≥ 95%，最大偏振差 ≤ 1 个百分点。</div>`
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
 const vals=rows.map(r=>100*(j===2?Math.abs(r[0]-r[1]):r[j])),a=j===2?0:Math.floor(Math.min(...vals)),b=j===2?Math.max(1,Math.ceil(Math.max(...vals))):100
 const extreme=j===2?Math.max(...vals):Math.min(...vals),k=vals.indexOf(extreme)
 return `<div><b>${title}${j===2?'（百分点）':'（%）'}</b><div class="heat"><span><small>55°</small><small>47°</small></span><canvas width="364" height="132" data-map="${j}" aria-label="${title}热力图"></canvas></div><div class="grow"><small>1525 nm</small><small>1570 nm</small></div><div class="grow">${a}<i style="background:linear-gradient(90deg,#f9f4d5,${j===2?'#a63943':'#06565e'})"></i>${b}</div><p>${j===2?'最大':'最低'} ${fmt(extreme)}　·　${1525+k%91*.5} nm / ${47+Math.floor(k/91)*.25}°</p></div>`
 }).join('')}</div><p id="read4">横轴为波长，纵轴为入射角。移动指针或点按色块可查看同一工况下的三个数值。</p>`
}
function paint(rows){
 document.querySelectorAll('#lab5 canvas').forEach((c,j)=>{
 const ctx=c.getContext('2d'),v=rows.map(r=>100*(j===2?Math.abs(r[0]-r[1]):r[j])),a=j===2?0:Math.floor(Math.min(...v)),b=j===2?Math.max(1,Math.ceil(Math.max(...v))):100
 v.forEach((s,k)=>{const t=(s-a)/(b-a);ctx.fillStyle='rgb('+[249,244,213].map((u,l)=>Math.round(u+( (j===2?[166,57,67]:[6,86,94])[l]-u)*t)).join(',')+')';ctx.fillRect(k%91*4,(32-Math.floor(k/91))*4,4,4)})
 c.onpointermove=c.onpointerdown=ev=>{const x=Math.min(90,Math.max(0,Math.floor(ev.offsetX/c.clientWidth*91))),y=32-Math.min(32,Math.max(0,Math.floor(ev.offsetY/c.clientHeight*33))),[p,q]=rows[91*y+x];$('#read4').textContent=`${1525+x*.5} nm · ${47+y*.25}°　TE ${pct(p)}%　TM ${pct(q)}%　偏振差 ${pct(Math.abs(p-q))} 个百分点`}
 })
}

const key='mojing.grating5.pages.v1',names=['随机搜索','梯度下降','差分进化'],colors=['#116960','#bf602c','#5058a0']
const titles=['结构建模','RCWA 求解','目标函数','算法对比','独立验证','工程复核','实验报告']
const heads=['怎样用五个参数描述一块光栅？','保留多少个空间谐波才够？','怎样让算法重视最差工况？','相同的计算预算，哪种算法表现更好？','锁定尺寸后，密集采样还能达标吗？','加上真实厚度和镀膜，结论会变吗？','光栅优化实验报告']
const questions=[
['固定底宽和高度，增大底角会怎样？','顶宽减小','顶宽增大',1,'底角越接近 90°，两侧向内收缩得越少。'],
['能量守恒误差很小，能说明正一级效率已经收敛吗？','不能，还要比较截断阶数','能，功率守恒就够了',0,'总功率守恒时，各级次之间的功率分配仍可能随截断阶数变化。'],
['若希望提高最差工况的效率，应优先增加哪一项？','平均效率权重','最低效率权重',1,'最低效率项直接惩罚表现最差的偏振与工况。'],
['一轮搜索中损失最低，能证明算法总是最好吗？','不能，还要更换初值、种子和预算','能，已经比较了三种算法',0,'一次试验只能比较这次设置下找到的候选。'],
['3003 个点都通过，能保证整个连续区间都通过吗？','能','不能',1,'有限采样仍可能漏掉窄峰或窄谷。'],
['单参数扰动全部通过，能否保证多项同时偏差也通过？','不能，还需联合扰动检验','可以',0,'多项误差可能叠加，单因素分析只反映局部敏感性。']]
let d={x:[790,180,1100,220,82.7],w:[50,20,30],n:48,notes:[],done:[],ans:[],pick:0,angle:2},busy=false,msg='',i
try{Object.assign(d,JSON.parse(localStorage.getItem(key)))}catch{}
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
const baseline=()=>d.base?table(['阶数 M','TE 最低 %','TM 最低 %','平均 %','最大差 / 百分点','守恒误差'],d.base.map(r=>[r[0],...r.slice(1,5).map(pct),r[5].toExponential(2)])):''
const compare=()=>d.opt?chart(d.opt.map(o=>o.h),names,'求解次数 · 历史最低损失 J',1,d.n)+table(['算法','最终 J','w','h₁','h₂','h₃','β (°)','用于验证'],d.opt.map((o,j)=>[names[j],o.loss.toFixed(6),...o.x.map(fmt),j===d.pick?'已选中':i===6?'—':btn('pick'+j,'选择',true)]))+comparison(d.opt.map((o,j)=>[names[j],o.s])):''
const verify=()=>d.verify?comparison([['搜索 · 9 点',choice().s],['复核 · 3003 点',metrics(d.verify)]])+maps(d.verify):''
const tol=()=>d.tol?comparison(d.tol.flatMap((s,j)=>s?[[j?labels[(j-1)%5]+(j>5?' +':' −')+(j%5?'10 nm':'0.2°'):'标称结构',s]]:[]))+(d.tol.includes(null)?'<p>超出设计范围或违反顶宽约束的扰动已跳过，共 '+d.tol.filter(x=>!x).length+' 项。</p>':''):''
function device(){
 if(!d.device)return ''
 return comparison(d.device.map((v,j)=>[j?'14 层增透膜':'裸衬底',metrics(v)]))+`<label>入射角　<select id="angle">${[47,49,51,53,55].map((v,j)=>`<option value="${j}" ${j===d.angle?'selected':''}>${v}°</option>`).join('')}</select></label><div class="plots">${d.device.map((v,k)=>`<div><h3>${k?'镀膜后':'裸衬底'} · 效率（%）</h3>${chart([0,1].map(p=>v.slice(d.angle*31,d.angle*31+31).map(r=>100*r[p])),['TE','TM'],'波长 / nm',1525,1570)}</div>`).join('')}</div>`
}
function body(){
 const x=choice()?.x
 const selected=x?`<div class="gn">${names[d.pick]}　·　${dims(x)}</div>`:'<p>请先在「算法对比」中运行搜索并选定方案。</p>'
 if(i===0)return `<p>沿用实验四的三层梯形光栅。先调节底角，观察顶宽，再尝试仅改变中层高度。哪些尺寸组合无法加工？</p>
 <div class="split"><div class="scene" id="shape">${shape(d.x)}</div><div>${controls()}</div></div>
 <div class="gn">顶宽 = w − 2(h₁ + h₂ + h₃) / tan β　≥ 100 nm<br>周期 1064 nm，空气槽。SiO₂ 和 TiO₂ 的折射率分别取 1.4484 和 2.085。</div>
 <p>从空气侧入射，在 1525–1570 nm 和 47°–55° 的所有波长与角度组合上，考察正一级透射效率。初步设计采用半无限石英基底。</p>${rules}`
 if(i===1)return `<p>严格耦合波分析（RCWA）将梯形沿高度切成薄片，把每片的周期介电常数展开成傅里叶级数。保留 −M 到 M 阶，共 2M + 1 个空间谐波。</p>
 <div class="gn">${dims(d.x)}<br>波长取 1525、1547.5、1570 nm，入射角取 47°、51°、55°。三层分别切成 6、37、7 片。</div>
 <details><summary>展开推导与 Python 求解流程</summary><p>以脊中心为原点，占空比为 f。对一个周期内的矩形脊积分，得到 εₚ = δₚ₀ + (n² − 1) f sinc(pf)，其中 sinc(u) = sin(πu)/(πu)。构造 Aᵢⱼ = εᵢ₋ⱼ，把 n² 换成 n⁻² 得到 B。差频需覆盖 ±2M。</p>
 <p>K 的对角元为 sin θ − mλ/Λ。以 k₀z 为坐标，TE 的电场和 TM 的磁场分别满足 u″ = Qu，Q_TE = K² − A，Q_TM = B⁻¹(KA⁻¹K − I)。解 QW = W diag(μ)，以 exp(−k₀√μ Δz) 传播，逐界面匹配切向场，按法向功率流归一化。</p>
 <pre>from grating5 import evaluate_grating, coarse
v, err = evaluate_grating(${JSON.stringify(d.x)}, coarse, 9, (6,37,7))
print(v.min(axis=0), err.max())</pre>在本地 math-lab 目录中运行，可对照 grating5.py 的 build_matrices 和 solve_modes。</details>
 <div class="actions">${btn('base','查看四组截断阶数')}</div>${baseline()}${note(1,'比较 M = 7 和 9 时的效率变化，为什么还需要检查切片数？')}`
 if(i===2)return `<p>把最低效率、平均效率和偏振差组合成一个要最小化的损失。效率均以 0 到 1 的小数代入。拖动滑块，观察各项对初始结构评分的影响。</p>
 <div class="split"><div class="scene" id="score">${score()}</div><div>${['最低效率 a','平均效率 b','最大偏振差 c'].map((t,j)=>`<label>${t}<span class="grow"><input type="range" min="0" max="100" value="${d.w[j]}" data-w="${j}"><output>${d.w[j]}</output></span></label>`).join('')}</div></div>${rules}
 <h3>向 AI 提问</h3><p>请将下列问题复制到所使用的 AI 工具。核对它是否同时考虑了几何约束和偏振差，并记录判断依据。</p><pre>三层光栅参数为 ${dims(d.x)}，顶宽至少 100 nm。请用 Python 写出评价双偏振正一级效率的损失函数，权重为 ${d.w.join('、')}。解释如何处理不可行解，并设计一个能发现偏振差计算错误的测试。</pre>${note(2,'记录 AI 的建议、你的检查结果和选择权重的理由。')}`
 if(i===3)return `<p>从同一组尺寸出发，随机搜索在邻域内抽样，梯度下降用单边差分估计方向，差分进化用 8 个个体进行变异、交叉与选择。每次求解都计算 9 个工况，差分探测也计入预算。</p>
 <div class="gn">${dims(d.x)}<br>权重 ${d.w.join(' / ')}　·　M = 5　·　30 片　·　随机种子 42</div>
 <div class="actions"><label>每种算法的求解次数　<select id="budget">${[24,48,96].map(n=>`<option ${n===d.n?'selected':''}>${n}</option>`).join('')}</select></label>${btn('opt','回放三种算法')}</div>
 ${compare()}${note(3,'比较下降速度和最终损失。说明方案选择及其依据。')}`
 if(i===4)return selected+`<p>保持尺寸不变，将波长步长缩小至 0.5 nm，角度步长缩小至 0.25°。用 M = 9 和 50 片重新计算 91 × 33 个工况。密网格包含原来的 9 点，采样和求解精度都会影响结果。</p>${rules}<div class="actions">${x?btn('verify','读取 3003 个工况'):''}${d.verify?btn('csv','下载工况 CSV',true):''}</div>${verify()}${note(4,'指出最差波长和角度，并判断方案达到哪一级目标。')}`
 if(i===5)return selected+`<p>保留空气侧从光栅入射的方向，将基底改为 858 μm 石英，背面出射到空气。比较裸衬底和背面镀膜两种情况。这里采用相干传播，M = 5、30 片，31 个波长 × 5 个角度仅用于抽样比较，可能漏掉厚基底的干涉条纹。</p>
 <details><summary>14 层增透膜参数</summary>从基底向空气依次交替使用 TiO₂ 和 SiO₂，厚度依次为 723、458、646、302、301、434、290、276、191、188、139、168、191、471 nm。</details>
 <div class="actions">${x?btn('device','比较镀膜前后光谱'):''}</div>${device()}
 <h3>哪一项加工偏差影响最大？</h3><p>在镀膜结构上，每次只改变一个参数。尺寸偏差为 ±10 nm，底角偏差为 ±0.2°。用 9 个工况对照标称结构。</p>
 <div class="actions">${x?btn('tol','查看制造误差'):''}</div>${tol()}${note(5,'结合光谱和扰动结果，说明是否建议加工，以及还应补做哪些验证。')}`
 return `<div id="report"><p id="saved">已确认 ${count()} / 6　·　${d.final?'本机已保存 '+esc(d.final):'本机草稿'}</p>
 <h3>初始结构与收敛性</h3>${dims(d.x)}${baseline()}<h3>目标函数与算法</h3>权重 ${d.w.join(' / ')}　每种算法 ${d.n} 次${compare()}${selected}
 <h3>独立验证</h3>${verify()}<h3>有限衬底与加工误差</h3>${device()}${tol()}
 ${titles.slice(0,6).map((t,j)=>`<h3>${t}　${d.done[j]?'✓':'待确认'}</h3>${esc(responses5()[j])}<pre>${esc(d.notes[j])}</pre>`).join('')}</div>
 ${note(6,'总结设计取舍，并说明本次验证的局限。')}<div class="actions">${btn('submit','保存报告到本机')}${btn('download','下载报告',true)}${btn('print','打印 / 保存 PDF',true)}</div>`
}
function responses5(){
 return questions.map((q,j)=>d.ans[j]==null?'未作答':q[d.ans[j]+1])
}
function reportText5(){
 const rows=['实验五 · 光栅逆向设计与工程优化（预计算回放）','已确认 '+count()+' / 6','初始结构 '+dims(d.x),
 '权重 '+d.w.join(' / ')+'　每种算法 '+d.n+' 次','各项依次为 TE 最低、TM 最低、平均效率、最大偏振差']
 const line=(label,v)=>rows.push(label+'　'+v.map((p,k)=>pct(p)+(k===3?' 个百分点':'%')).join(' / ')+'　'+grade(v))
 d.base?.forEach(([m,a,b,c,g,e])=>line('M='+m+' 守恒误差 '+e.toExponential(2),[a,b,c,g]))
 d.opt?.forEach((o,j)=>line(names[j]+(j===d.pick?'（选定）':'')+' J='+o.loss.toFixed(6)+' '+dims(o.x),o.s))
 if(d.verify)line('独立验证 '+d.verify.length+' 点',metrics(d.verify))
 d.device?.forEach((v,j)=>line((j?'14 层增透膜':'裸衬底')+' '+v.length+' 点',metrics(v)))
 d.tol?.forEach((v,j)=>{
  const label=j?labels[(j-1)%5]+(j>5?' +':' −')+(j%5?'10 nm':'0.2°'):'标称结构'
  if(v)line(label,v)
  else rows.push(label+' 超出设计范围或违反顶宽约束，已跳过')
 })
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
 return `<h3>J = a(1 − η最低) + b(1 − η平均) + c Δ最大</h3><p>最低值取遍所有工况和两种偏振。Δ最大取同一工况 TE、TM 效率绝对差的最大值。</p>归一化权重　${[a,b,c].map(fmt).join(' / ')}<br>${r?'初始结构 J（M = 9，50 片，与搜索精度不同） = '+(a*(1-Math.min(r[1],r[2]))+b*(1-r[3])+c*r[4]).toFixed(6):'先完成 RCWA 求解，即可查看初始损失。'}`
}
function aiStudy5(step){
 const tips=[
  "试着把三个层高写成总高度，让 AI 检查你推导的顶宽公式里角度和弧度有没有混用。改变一次底角，看看预测和截面图是否一致。",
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
function render(){
 i=Math.max(0,titles.findIndex((_,j)=>location.hash==='#'+(j+1)))
 const q=questions[i]
 $('#side').innerHTML=titles.map((t,j)=>`<a href="#${j+1}" class="course-nav-item ${i===j?'selected':''}"><span class="course-number">0${j+1}</span>${t}</a>`).join('')
 $('#lab5').innerHTML=`<div class="course-heading"><div><div class="course-title-row"><span class="experiment-pill">实验五</span><span class="course-category">光通信 · 光栅优化强化版</span></div><h1>人工智能辅助的光栅逆向设计与工程优化</h1><p>从实验四的三层光栅出发，构建目标函数，比较算法，再验证设计能否经受加工偏差。</p></div>
 <div class="course-progress"><div class="progress-text">实验进度<strong>${count()} / 6</strong></div><div class="progress-track"><span style="width:${count()*100/6}%"></span></div></div></div>
 <nav class="chapter-nav">${titles.map((t,j)=>`<a class="chapter ${i===j?'current':''} ${d.done[j]?'done':''}" href="#${j+1}">${j===6?'':`<span>${d.done[j]?'✓':'0'+(j+1)}</span>`}${t}</a>`).join('')}</nav>
 <section class="panel">${location.protocol==='file:'?'<div class="gn">当前为离线阅读模式。请双击同目录的「启动实验五.cmd」进入计算版。两种模式的记录分开保存。</div>':''}<h2>${heads[i]}</h2>${aiStudy5(i)}
 <div class="gn">网页版 · RCWA 预计算回放　支持三种算法和三档预算。可拖动滑块探索几何及评分，回放前请恢复默认尺寸和权重。自定义求解需使用本机计算版。<br>${btn('defaults','恢复默认尺寸和权重',true)}</div><div id="storageError" role="alert" class="bad">${storageError}</div><div id="status" role="status" class="${busy?'gn':'bad'}">${esc(msg)}</div>${body()}
 ${q?`<div class="quiz"><h3>随堂检查 · ${q[0]}</h3>${[0,1].map(j=>`<label><input type="radio" name="answer" value="${j}" ${d.ans[i]===j?'checked':''}>${q[j+1]}</label>`).join('')}${btn('check',d.done[i]?'已确认 · 再次检查':'检查并确认完成')}<p id="feedback" role="status">${d.done[i]?q[4]:''}</p></div>`:''}</section>
 <div class="stage-navigation">${i?`<a href="#${i}">← ${titles[i-1]}</a>`:'<span></span>'}<a class="next-step" href="#${i===6?1:i+2}">${titles[i+1]||'回到结构建模'} →</a></div>`
 if(d.verify)paint(d.verify)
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
onhashchange=()=>{if(!busy)msg='';render();scrollTo(0,0)}
document.oninput=({target:t})=>{
 if(busy)return
 if(!t.closest('#lab5')||t.id==='angle')return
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
 const a=e.target.dataset.act
 if(!a||busy)return
 msg=''
 if(a==='defaults'){
  if(d.x.join()!=='790,180,1100,220,82.7'){clearFrom(0);d.x=[790,180,1100,220,82.7]}
  if(d.w.join()!=='50,20,30'){clearFrom(2);d.w=[50,20,30]}
 }else if(a==='check'){
  let q=questions[i],ok=[top(d.x)>=100,d.base,d.w.some(Boolean),d.opt,d.verify,d.device&&d.tol][i]
  let why=d.ans[i]!==q[3]?(d.ans[i]==null?'请先选择答案。':'请复核计算依据。'+q[4]):!ok?'请先完成本页计算或修正参数。':i&&!d.notes[i]?.trim()?'请记录实验观察结果。':''
  if(why){$('#feedback').textContent=why;return}
  if(!d.done[i])globalThis.courseAPI?.confirmStep?.(5)
  d.done[i]=true
 }else if(a.startsWith('pick')){clearFrom(4);d.pick=+a.slice(-1)}
 else if(a==='print'){print();return}
 else if(a==='csv'){download('实验五工况.csv','波长(nm),角度(°),TE,TM,绝对差\n'+d.verify.map(([p,q],k)=>[1525+k%91*.5,47+Math.floor(k/91)*.25,p,q,Math.abs(p-q)].join(',')).join('\n'));return}
 else if(a==='download'){download('实验五报告.txt',reportText5());return}
 else if(a==='submit'){
  if(count()===6&&d.notes[6]?.trim())d.final=new Date().toLocaleString()
  else msg='请确认全部六个环节并填写总结。'
 }else{
  if(location.protocol==='file:')msg='请双击「启动实验五.cmd」使用本机计算。'
  else if(d.x.join()!=='790,180,1100,220,82.7'||(a!=='base'&&d.w.join()!=='50,20,30'))msg='该组合没有预计算数据，请点击上方「恢复默认尺寸和权重」。'
  else if(['base','opt'].includes(a)&&top(d.x)<100)msg='顶宽不足 100 nm，请先调整结构。'
  else if(a==='opt'&&!d.w.some(Boolean))msg='请先设置非零权重。'
  else{
   busy=true;msg='正在读取 RCWA 预计算数据…';render()
   $('#status').scrollIntoView({block:'center'})
   try{
    const file=a==='base'?'base':a==='opt'?'opt'+d.n:d.n+'-'+d.pick
    const r=await fetch(new URL('./rcwa5-'+file+'.json',import.meta.url))
    if(!r.ok)throw Error('HTTP '+r.status)
    const raw=await r.json()
    const result=['base','opt'].includes(a)?raw:raw[a]
    if(!result)throw Error('数据不完整')
    d.mode='RCWA 预计算回放'
    if(a==='opt'){clearFrom(4);d.pick=result.findIndex(o=>o.loss===Math.min(...result.map(v=>v.loss)))}
    d[a]=result;d.final=null;msg=''
   }catch(err){msg='读取失败，请检查网络后重试。'+err.message}
   busy=false
  }
 }
 save();render()
 if(msg)$('#status').scrollIntoView({block:'center'})
}
render()

bridge.readers[5]=(full=true)=>!full?{i,key}:({i,key,d,ready:count()===6&&!!d.notes[6]?.trim()&&!!d.base&&!!choice()&&!!d.verify&&!!d.device&&!!d.tol,report:reportText5(),responses:responses5(),issue:reportIssue5(),lock:lock5});
bridge.attach(bridge.config,bridge.student,5);