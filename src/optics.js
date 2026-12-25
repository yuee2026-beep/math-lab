import {liveSolve} from './live.js';
import {icon} from './visuals.js';
import {escapeHTML as e,downloadFile as dl} from './utils.js';
import ref from './ref.js';
const ids=['intro','data','a','b','c','d','extension','summary'], titles=['实验导览','几何建模','单点求解','工况扫描','目标函数','结构优化','独立验证','实验报告']
const labels=['底宽 w','底层 h₁','中层 h₂','顶层 h₃','底角 β'], limits=[[500,1000],[50,500],[600,1800],[50,500],[75,90]], start=[790,174,1187,231,82.7],key='mojing.grating.v1'
let d={x:[...start],ai:'',notes:'',tasks:titles.map(()=>({code:'',note:'',ok:false}))}
try{d=JSON.parse(localStorage.getItem(key))||d}catch{}
let ix=0,tab='learn',rows=null,kind=0,setting='',busy=false
const url=i=>'#/experiment/4/'+ids[i],count=()=>d.tasks.filter(t=>t.ok).length
const units=[
[],
['用五个参数描述一条光栅脊','build_grating','以底面为 z = 0，向上为正。SiO₂、TiO₂、SiO₂ 的高度依次为 h₁、h₂、h₃。光从上方空气入射，先遇到 h₃。每段独立等分，在每片中点取宽度。','w(z) = w − 2z cot β　 ·　 f(z) = w(z) / Λ','请用 Python 构建周期 1063.8 nm 的三层梯形透射光栅。空气、SiO₂、TiO₂ 的折射率分别为 1、1.4484、2.085。下中上材料为 SiO₂、TiO₂、SiO₂，基底为半无限 SiO₂。按从上到下返回厚度、脊槽折射率和占空比，保持每段实际厚度。绘制三个周期，验证几何约束。','初始总高为 1592 nm，顶宽约 382.12 nm。试把中层改成 1187.5 nm，确认切片后总厚度不变。'],
['从一个波长和角度开始','rcwa_solver','TE 的电场沿 y，TM 的磁场沿 y。以空气侧法线为基准，取 1548 nm、51.05°。按减号约定选择 m = +1，使用法向功率通量归一化。','kₓ,ₘ / k₀ = sin θ − mλ / Λ　 ·　 Σ(Rₘ + Tₘ) = 1','复用切片，建立一维 RCWA。入射为空气，出射为半无限 SiO₂。先解释 TE/TM 矩阵、TM 逆规则和本征模式，再用稳定散射矩阵或增强透射矩阵递推。返回各级功率、方向及守恒误差。保留 −M 至 M 阶，卷积差频覆盖 ±2M。','各偏振守恒误差应小于 10⁻⁶。把所有切片的脊、槽均改成基底材料，与平面菲涅耳解比较。非零级应消失。'],
['找出效率最低的工况','evaluate_grating','波长和角度独立取样。先用 3 × 3 网格核对中心点，再用 9 × 7 寻找低谷。两个偏振的效率图使用同一色标。','Δηᵢⱼ = |ηᵀᴱᵢⱼ − ηᵀᴹᵢⱼ|','调用已验证的求解器，遍历 1529–1567 nm 与 47.8°–54.3° 的笛卡尔积，含端点。绘制 TE、TM 和绝对差热力图，横轴波长，纵轴角度，导出 CSV 和极值坐标。','检查是否有 9 个独立工况。最大偏振差和最低效率出现在同一点吗？'],
['把性能要求写成损失函数','objective','ηmin 取全部工况和两种偏振的最小值，η̄ 对全部效率求算术平均。Dmax 要先在相同工况下求差，再取绝对值的最大值。','L = 0.5(1 − ηmin) + 0.2(1 − η̄) + 0.3Dmax','请把统计函数与 RCWA 分开。若顶宽小于 100 nm，直接返回大于 1 的惩罚值。允许调整三项权重，用小数输入效率，并编写单元测试。','测试数据为 (0.96, 0.95)、(0.94, 0.96)、(0.98, 0.97)。最低值 0.94，平均值 0.96，最大差 0.02。'],
['从全局搜索到局部精修','optimize_grating','先用 DE 搜索多个候选，再用 SLSQP 提高最差效率。将 t 作为所有工况的共同下界。保留尺寸约束和至少 100 nm 的顶宽。','最大化 t　 ·　 ηTE, ηTM ≥ t　 ·　 |ηTE − ηTM| ≤ 0.01','使用 SciPy differential_evolution，rand1bin、popsize=5、maxiter=30、seed=42，关闭 polish。用 3×3、M=5、约30片记录每代最优参数与损失。再用 9×7 和更高精度，归一化设计变量，用 SLSQP 最小化 −t，限制 0≤t≤1，逐点约束两种效率及偏振差。复用相同计算，报告终止原因与最大约束违反量。','用相同网格重算初始、DE 和 SLSQP 三组设计。比较耗时和指标，不能只依据优化器的成功标志。'],
['让优化结果经得起复算','validate_grating','固定结构，关闭优化器。以 1 nm 和 0.25° 为步长验证 39 × 27 个工况。分别改变截断阶数和切片数。','基本：最低 90% · 最大差 3 个百分点　/　进阶：95% · 1 个百分点','请在独立网格复算两种偏振并保存 CSV，绘制热力图、典型光谱。对中心和最差点，固定切片数，取 M=5、9、13、17、21 比较，再固定 M 改变切片数。记录能量守恒和相邻结果变化。','若低谷出现在新工况，把该点加入优化，再选别的验证点。遇到能量不守恒时，核对法向能流，禁止事后强制归一化。']]
const btn=(id,title,pri=false)=>`<button type="button" class="btn btn-${pri?'primary':'secondary'}" data-four="${id}">${title}</button>`
function geom(){
 const [w,a,b,c,t]=d.x,H=a+b+c,k=1/Math.tan(t*Math.PI/180),top=w-2*H*k
 if(top<=0)return '<p class="warn4">顶宽为负或零。请增大底角或底宽。</p>'
 let y=z=>245-z*155/H,poly=(x,l,h,color)=>`<polygon points="${[[l,-1],[l,1],[h,1],[h,-1]].map(([z,s])=>[x+s*(w/2-z*k)*145/1063.8,y(z)].join(',')).join(' ')}" fill="${color}" stroke="#286454" />`
 return `<svg viewBox="0 0 500 320" role="img" aria-label="空气侧入射、三层光栅脊和半无限基底示意图"><defs><marker id="ray4" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#bc7139"/></marker></defs><rect width="500" height="320" fill="#f2f7ee"/><rect y="245" width="500" height="75" fill="#b6dacf"/><g font-size="13" fill="#245346">${[105,250,395].map(x=>poly(x,0,a,'#b6dacf')+poly(x,a,a+b,'#efd396')+poly(x,a+b,H,'#b6dacf')).join('')}<path d="M0 245H500M250 12V90" stroke="#407565" stroke-dasharray="4 3"/><path d="M160 17L250 89M250 246L219 305" stroke="#bc7139" stroke-width="2.6" marker-end="url(#ray4)"/><text x="94" y="22">入射光</text><text x="216" y="48">θ</text><text x="365" y="29">空气</text><text x="286" y="289">半无限 SiO₂ 基底</text><text x="150" y="290">m = +1</text><path d="M250 65V76M250 70H395M395 65V76" stroke="#608676"/><text x="267" y="60">Λ = 1063.8 nm</text><text x="250" y="${y(a+b/2)+4}" text-anchor="middle">TiO₂</text></g></svg><div class="gstats"><span>总高 <b>${H.toFixed(1)} nm</b></span><span class="${top<100?'warn4':''}">顶宽 <b>${top.toFixed(2)} nm</b></span><span>底部占空比 <b>${(100*w/1063.8).toFixed(1)}%</b></span></div>`
}

const params=()=>`<div class="gparams">${labels.map((l,i)=>`<label>${l}<input type="range" data-p="${i}" min="${limits[i][0]}" max="${limits[i][1]}" step="${i===4?.01:.1}" value="${d.x[i]}"><output>${d.x[i]}${i===4?'°':' nm'}</output></label>`).join('')}${btn('reset','恢复初始参数')}</div>`
function intro(){return `<div class="ggrid"><section class="panel gpanel"><div class="section-kicker">01 / 实验导览</div><h2>同一条光栅，能让两种偏振都高效透射吗？</h2><p>让光从空气斜射到三层梯形光栅。改变光栅脊的形状，把能量集中到二氧化硅基底中的正一级透射光。</p><div id="shape">${geom()}</div><p class="gmuted">剖面示意 · 横纵比例不同　<span style="color:#46816d">■ SiO₂  1.4484</span>　<span style="color:#a87526">■ TiO₂  2.085</span></p></section><aside class="panel gpanel"><div class="section-kicker">设计要求</div><h2>宽波段，低偏振差</h2><p>波长　1529–1567 nm<br>空气侧入射角　47.8°–54.3°<br>目标　TE 和 TM 的 +1 级透射效率</p><table><tr><th>全域指标</th><th>基本</th><th>进阶</th></tr><tr><td>双偏振最低效率</td><td>≥ 90%</td><td>≥ 95%</td></tr><tr><td>最大差（百分点）</td><td>≤ 3</td><td>≤ 1</td></tr></table><p>实验四仅在当前浏览器保存草稿，不向 iLAB 提交成绩。请及时下载备份。在 Jupyter 中用 Python 完成六个任务。网页提供 AI 提示词和对照计算，记录你的代码与判断。</p><div class="gbar"><a class="btn btn-primary" href="${url(1)}">开始建模 ${icon('arrow',16)}</a><a class="back-link" href="./assets/lecture.pdf" target="_blank">查看讲义 PDF ↗</a></div></aside></div>`}
function output(){
 if(!rows)return ''
 let pct=v=>(100*v).toFixed(3),get=(r,j)=>[r[2],r[6],Math.abs(r[2]-r[6])][j],ext=[0,1,2].map(j=>rows.reduce((a,b)=>(get(a,j)-get(b,j))*(j===2?-1:1)<0?a:b))
 let worst=Math.min(ext[0][2],ext[1][6]),gap=get(ext[2],2)
 let vs=rows.flatMap(r=>kind===2?[get(r,2)]:[r[2],r[6]]),lo=Math.min(...vs),hi=Math.max(...vs),nw=new Set(rows.map(r=>r[0])).size
 return `<p>${setting}</p><table><tr><th>指标</th><th>数值</th><th>波长 / 入射角</th></tr>${ext.map((r,j)=>`<tr><td>${['最低 TE','最低 TM','最大偏振差'][j]}</td><td>${pct(get(r,j))}${j===2?' 个百分点':'%'}</td><td>${r[0].toFixed(2)} / ${r[1].toFixed(3)}°</td></tr>`).join('')}</table><p>最大能量误差 ${Math.max(...rows.flatMap(r=>[r[5],r[9]])).toExponential(2)} · 平均效率 ${pct(rows.reduce((v,r)=>v+r[2]+r[6],0)/(2*rows.length))}%</p>${rows.length>1?`<div class="gbar">${['TE','TM','偏振差'].map((l,j)=>btn('map'+j,l,j===kind)).join('')}</div><p>54.3° ↑　${kind===2?'偏振差（百分点）':'一级效率（%）'} · 浅至深 ${pct(lo)} – ${pct(hi)}</p><div class="heat4" style="grid-template-columns:repeat(${nw},1fr)">${[...rows].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(r=>`<i title="${r[0]} nm · ${r[1]}° · ${pct(get(r,kind))}" style="background:hsl(154 34% ${94-65*(get(r,kind)-lo)/(hi-lo||1)}%)"></i>`).join('')}</div><p>47.8°　 1529 nm → 1567 nm</p>`:`<p>零级 TE / TM　${pct(rows[0][3])}% / ${pct(rows[0][7])}%<br>总反射 TE / TM　${pct(rows[0][4])}% / ${pct(rows[0][8])}%</p>`}${nw===39?`<p>本次网格：${worst>=.95&&gap<=.01?'达到进阶目标':worst>=.90&&gap<=.03?'达到基本目标':'未达基本目标'}</p>`:''}${btn('csv','导出 CSV')}`
}
function tool(){
 if(ix===1)return `<div id="shape">${geom()}</div><div style="background:#e9f5ef;border-radius:12px;padding:14px;margin:10px 0;color:#144d40"><strong>实时一级透射效率</strong> · 1548 nm / 51.05° · M = 9<div id="live4" role="status" style="font-size:16px;line-height:1.8;font-variant-numeric:tabular-nums"></div></div>${params()}`
 if(ix===4)return `<p>用左侧测试数据，输入算出的损失。</p><input aria-label="损失函数值" id="loss4" type="number" step=".001" placeholder="输入 L"> ${btn('check','核对答案',true)}<p id="feedback4"></p>`
 if(ix===5)return `<p>建议顺序：DE → SLSQP。用 NumPy、SciPy 在本机运行，保留随机种子和每代最优结构。</p>${params()}<p>把候选结构调到目标尺寸，转到独立验证。</p><a class="btn btn-primary" href="${url(6)}">验证候选结构</a>`
 return `<p>当前参数　${d.x.join(' / ')}　<a class="back-link" href="${url(1)}">调整</a></p><div class="gbar"><select id="grid4">${(ix===2?[5,9,13,17,21]:ix===3?[3,9]:[39,9,3]).map(n=>`<option value="${n}" ${ix===2&&n===9?'selected':''}>${ix===2?'M = '+n:n+' × '+({3:3,9:7,39:27}[n])}</option>`).join('')}</select>${btn('run','运行对照计算',true)}</div><div id="out4" aria-live="polite">${output()}</div>`
}
function task(){
 let [title,fn,body,eq,prompt,hint]=units[ix],t=d.tasks[ix]
 return `<div class="ggrid"><article class="panel gpanel"><div class="section-kicker">任务 0${ix} / PYTHON</div><h2>${title}</h2><div class="gbar">${btn('learn','原理与提示',tab==='learn')}${btn('edit','编程与记录',tab==='edit')}</div>${tab==='learn'?`<p>${body}</p><div class="geq">${eq}</div><h3>AI 参考提示词</h3><p id="prompt4">请编写 Python 函数 ${fn}()。${prompt}</p>${btn('copy','复制提示词')}<details ${ix===4?'open':''}><summary>自查与思考</summary><p>${hint}</p></details>`:`<p>在本机运行 Python，再粘贴代码和观察。右侧对照计算使用固定求解器。</p><div class="gbar">${btn('import','导入 .py')}${btn('py','下载代码')}<input type="file" id="file4" accept=".py,.txt" hidden></div><textarea aria-label="Python 代码" spellcheck="false" data-k="code" class="python4" placeholder="def ${fn}(...):">${e(t.code)}</textarea><label>实验观察<textarea data-k="note" placeholder="记录运行结果、异常和核查依据">${e(t.note)}</textarea></label>${btn('save','保存本任务',true)}`}</article><aside class="panel gpanel"><div class="section-kicker">${['','交互剖面','单点计算','扫描结果','单元测试','候选结构','验证网格'][ix]}</div>${tool()}</aside></div>`
}
function summary(){return `<section class="panel gpanel"><div class="section-kicker">08 / 实验报告</div><h2>汇总代码与实验观察</h2><p>本地预览不提交成绩。请附上三组结构对比表、效率热力图、典型光谱、收敛与守恒检查，说明最差工况及达标结论。</p>${units.slice(1).map(([title],i)=>`<details><summary>${title} · ${d.tasks[i+1].ok?'已保存':'待完成'}</summary><pre>${e(d.tasks[i+1].code)}</pre><p>${e(d.tasks[i+1].note)}</p><a class="back-link" href="${url(i+1)}">回到任务</a></details>`).join('')}<label>AI 使用声明<textarea data-k="ai" placeholder="使用的工具、提示词、采纳或修改的建议及验证方法">${e(d.ai)}</textarea></label><label>结果与结论<textarea data-k="notes" placeholder="初始、DE、SLSQP 的指标对比及改进方向">${e(d.notes)}</textarea></label><div class="gbar">${btn('report','导出实验报告',true)}${btn('all','下载 Python 合集')}${btn('backup','备份草稿')}${btn('restore','导入草稿')}<input type="file" hidden id="restore4" accept=".json"></div></section>`}

export function optics(step){
 let j=ids.indexOf(step);if(ix!==j){tab='learn';rows=null;ix=j}
 return `<div class="course-page page-enter gr4"><div class="course-heading"><div><a class="back-link" href="#/home">${icon('back',15)}实验总览</a><div class="course-title-row"><span class="experiment-pill">实验四</span><span class="course-category">光学建模 · 逆向设计</span></div><h1>三层梯形透射光栅的逆向设计</h1><p>从几何结构出发，用 Python 和 RCWA 探索双偏振衍射效率。</p></div><div class="course-progress"><div class="progress-text"><span>编程任务</span><strong>${count()}<small> / 6 已保存</small></strong></div><div class="progress-track"><span style="width:${count()/6*100}%"></span></div><span class="progress-caption">草稿仅保存在本机</span></div></div><nav class="chapter-nav">${titles.map((l,i)=>`<a class="chapter ${ix===i?'current':''} ${d.tasks[i].ok?'done':''}" href="${url(i)}"><span>${d.tasks[i].ok?'✓':'0'+(i+1)}</span>${l}</a>`).join('')}</nav><div class="course-content">${ix===0?intro():ix===7?summary():task()}</div><div class="stage-navigation"><a class="back-link" href="${ix?url(ix-1):'#/home'}">← ${titles[ix-1]||'实验总览'}</a><a class="next-step" href="${ix<7?url(ix+1):'#/records'}">${titles[ix+1]||'学习记录'} →</a></div></div>`
}
export const opticsRecord=()=>`<div class="panel gpanel"><a class="back-link" href="${url(7)}">实验四 · 光栅优化　${count()} / 6 已保存　查看记录 →</a></div>`
export const backup4=()=>dl('grating.json',JSON.stringify(d),'application/json')
export function bindOptics(render,toast){
 const $=s=>document.querySelector(s),root=$('.gr4'),t=d.tasks[ix]
 function persist(){try{localStorage.setItem(key,JSON.stringify(d));return true}catch{toast('保存失败，请备份草稿');return false}}
 let timer
 function refreshLive(){
  const box=$('#live4')
  if(!box)return
  clearTimeout(timer)
  box.textContent='计算中…'
  timer=setTimeout(()=>{
   if(!box.isConnected)return
   try{
    const r=liveSolve(d.x),pct=v=>(100*v).toFixed(3)
    box.innerHTML='<b>TE '+pct(r[2])+'%　 TM '+pct(r[6])+'%</b>　偏振差 '+pct(Math.abs(r[2]-r[6]))+' 个百分点'
   }catch(err){box.textContent=err.message}
  },120)
 }
 refreshLive()
 root.oninput=ev=>{
 const a=ev.target,{p,k}=a.dataset
 if(p!==undefined){d.x[p]=+a.value;a.nextElementSibling.textContent=a.value+(p==='4'?'°':' nm');if($('#shape'))$('#shape').innerHTML=geom();rows=null;refreshLive()}
 if(k){if(ix===7)d[k]=a.value;else {t[k]=a.value;t.ok=false;$('.gr4 .progress-text strong').innerHTML=count()+'<small> / 6 已保存</small>';$('.gr4 .progress-track span').style.width=count()/6*100+'%';$('.gr4 .current span').textContent='0'+(ix+1)}}
 persist()}
 root.onchange=async ev=>{let a=ev.target;if(!a.files?.length)return;try{let s=await a.files[0].text();if(a.id==='file4'){t.code=s;t.ok=false}else{let v=JSON.parse(s);if(!Array.isArray(v.x)||v.x.length!==5||!v.x.every((x,i)=>Number.isFinite(x)&&x>=limits[i][0]&&x<=limits[i][1])||!Array.isArray(v.tasks)||v.tasks.length!==8||!v.tasks.every(z=>typeof z.code==='string'&&typeof z.note==='string')||typeof v.ai!=='string'||typeof v.notes!=='string')throw Error();if(!confirm('使用导入的实验四备份替换当前草稿？'))return;d=v;rows=null}persist();render()}catch{toast('请检查文件格式')}}
 root.onclick=async ev=>{
 let a=ev.target.closest('[data-four]')?.dataset.four;if(!a)return
 if(['learn','edit'].includes(a)){tab=a;render()}
 if(a==='reset'){d.x=[...start];rows=null;persist();render()}
 if(a==='copy'){try{await navigator.clipboard.writeText($('#prompt4').innerText);toast('提示词已复制')}catch{toast('请选中提示词复制')}}
 if(a==='check')$('#feedback4').textContent=Math.abs(+$('#loss4').value-.044)<1e-8?'正确！L = 0.044':'再算一次：最小值 0.94，均值 0.96，最大差 0.02。'
 if(a==='save'){if(!t.code.trim())return toast('请先输入 Python 代码');t.ok=true;if(persist()){render();toast('已保存本任务')}}
 if(a==='import')$('#file4').click()
 if(a==='restore')$('#restore4').click()
 if(a==='py')dl(units[ix][1]+'.py',t.code)
 if(a==='backup')backup4()
 if(a==='all')dl('grating.py',units.slice(1).map(([l],i)=>'# '+l+'\n'+d.tasks[i+1].code).join('\n\n'))
 if(a==='report')dl('实验四报告.html','<!doctype html><meta charset=utf-8><style>body{max-width:850px;margin:auto;padding:30px;font:16px/1.8 sans-serif;color:#245d48}pre,p{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>实验四 · 光栅优化</h1>当前结构 (nm, °) '+d.x.join(' / ')+units.slice(1).map(([l],i)=>'<h2>'+l+'</h2><pre>'+e(d.tasks[i+1].code)+'</pre><p>'+e(d.tasks[i+1].note)+'</p>').join('')+'<h2>AI 使用声明</h2><p>'+e(d.ai)+'</p><h2>结论</h2><p>'+e(d.notes)+'</p>','text/html;charset=utf-8')
 if(a==='csv')dl('rcwa.csv','nm,angle,TE,TE0,R_TE,error_TE,TM,TM0,R_TM,error_TM,gap\n'+rows.map(r=>[...r,Math.abs(r[2]-r[6])].join(',')).join('\n'),'text/csv')
 if(a.startsWith('map')){kind=+a.at(-1);$('#out4').innerHTML=output()}
 if(a==='run'&&busy)return toast('上一组计算即将停止，请稍后重试');if(a==='run'&&!busy){
 let [w,h,j,k,b]=d.x;if(w-2*(h+j+k)/Math.tan(b*Math.PI/180)<100)return toast('请先调整结构，顶宽至少 100 nm')
 let v=+$('#grid4').value,n=ix===2?1:v,m=n===1?v:n===3?5:9,q=$('#out4'),x=[...d.x]
 busy=true;q.innerHTML='<p>正在计算…</p>'
 try{
 let initial=x.every((r,i)=>r===start[i]),data=initial?ref[n+'_'+m]:null
 if(!data&&n===1)data=[liveSolve(x,m)]
 if(!data){
   const ny=n===3?3:n===9?7:27
   data=[]
   for(let j=0;j<ny;j++)for(let i=0;i<n;i++){
    if(!q.isConnected)return
    if(data.length%3===0){
     q.textContent='正在计算 '+data.length+' / '+(n*ny)+'，离开本页可停止扫描'
     await new Promise(resolve=>setTimeout(resolve,0))
    }
    data.push(liveSolve(x,m,1529+38*i/(n-1),47.8+6.5*j/(ny-1),n===3?30:50))
   }
  }
 if(!q.isConnected)return
 rows=data;kind=0;setting=(initial?'初始结构预计算':'本机计算')+' · M = '+m+' · 约 '+(n===3?30:50)+' 片 · '+data.length+' 个工况';q.innerHTML=output()
 }catch{q.innerHTML='<p>计算未完成，请检查几何参数或减小扫描网格后重试。</p>'}finally{busy=false}
 }
 }
}