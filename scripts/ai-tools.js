import {providers,scenario,onlineModel} from './ai-common.js';
import {callBackend} from './integration.js';
import {escapeHTML as esc} from './utils.js';
const prompts={
  1:['请以人口学家的身份，提出三个建立人口预测模型前必须回答的问题。','人口每十年观测一次，t=(年份−1790)/10。请用同一组示例解释以年或十年为单位计算增长率的区别。','请用相同的初始人口对比每十年增长固定人数和固定百分比的曲线。','如何在时间序列首尾估计人口增长率？请解释单侧差分与中心差分的区别。','个别年份增长率回升，拟合直线为什么仍然向下？请举一个简单例子。','若相对增长率是时间的一次函数，为什么不能把它直接代入常增长率的指数解？请提示如何求导验证。','请以审稿人的身份指出人口预测结论中可能缺少数据支持的地方，并建议验证方法。','怎样公平比较一次和二次拟合对人口增长率的预测效果？请区分训练年份和检验年份。'],
  2:['怎样将一个平面方向向量归一化，再比较从同一点沿不同方向移动一个单位后的函数值？','对 f(x)=x² 进行梯度下降，怎样从相邻两次迭代的位置推断步长？如何验证下一步？','请按横纵坐标分别解释为什么梯度下降在椭圆谷中可能越过横轴，并说明同步更新的重要性。','以相邻两次函数值之差为停止准则时，如何区分起点、迭代次数和记录点数？','请构造函数值保持不变但迭代位置变化的例子，并解释如何判断是否收敛。','如何设计双谷函数的多起点对照实验，区分初值和谷底高度对收敛结果的影响？','线性回归中一个远离拟合直线的点如何影响均方误差？请解释单点误差变化和总体损失变化能否不同。','请列出一份检查梯度下降实验结论是否充分的清单。'],
  3:['矩形区域上边界电势为100 V，底边接地。两侧绝缘和接地时，中心电势为何不同？','请从拉普拉斯方程推导等距网格的四点平均公式，并解释边界值的影响。','如何把三个内部节点的电势方程写成线性方程组并检验残差？','雅可比迭代为何需要同时更新？给出检查新旧数组混用的方法。','请解释如何从离散电势求电场方向及强度，并用等势线验证。','如何通过加密网格区分离散误差与迭代误差？','用网格近似曲线电极时，怎样评价边界近似对电场的影响？','如何用边界条件、残差与网格误差核对静电场实验报告？'],
  4:['光栅怎样按波长分离信号？请用衍射角和接收位置解释。','请用三角形几何关系解释底角、总高度与梯形光栅顶宽的关系。','请构造平均效率相同但最低效率不同的两组数据，说明只看平均效率的风险。','扫描光栅高度后，如何按平均效率和最大 PDL 分别排序并分析权衡？','请作为设计工程师，列出优化三层光栅前需要确认的参数范围、单位和验收指标。','请解释光栅独立验证时加密波长与角度采样可能怎样改变最低效率。','请作为验收人员，列出光栅设计报告中需要独立验证数据支持的判断。'],
  5:['请作为光学器件制造工程师，提出三个光栅交付加工前必须确认的问题。','RCWA 增加截断阶数后如何分别检查能量守恒误差和正一级效率的收敛？','请说明为什么平均效率提高不一定能弥补 PDL 超限，怎样区分可行性约束和目标权重？','如何在相同预算下比较算法首次找到可行解的评价次数和最终得分？改变预算或随机种子时如何复核结论？','所有离散采样点都达标是否能证明整个区间达标？如何设计独立验证？','如何根据尺寸扰动与效率变化决定优先控制哪个加工公差？','请质疑一项光栅优化结论，说明可以怎样用收敛记录、独立验证或公差数据回应。']
};
const button=(id,label,style='')=>'<button type="button" class="aid-btn '+style+'" data-aid="'+id+'">'+label+'</button>';
const when=at=>new Date(at).toLocaleString('zh-CN',{hour12:false});
const key=c=>'ai-v1:'+c.n+':'+c.attemptId;
let context, dialog, message, pending=Promise.resolve();
const logs=new Map();
let legacyBackend=false;
const events=c=>logs.get(key(c))||[];
function change(c,body){
  const job=pending.then(async()=>{
    if(c.locked)throw Error('实验已提交，不能继续修改。');
    let rows;
    if(c.api.student&&!legacyBackend){
      try{
        const r=await callBackend(c.api.config,'/api/student/ai',{experimentId:c.n,attemptId:c.attemptId,...body},AbortSignal.timeout(12000));
        rows=r.events;
      }catch(error){
        if(error.status!==404)throw error;
        legacyBackend=true;
      }
    }
    if(!c.api.student||legacyBackend){
      rows=events(c).slice();
      if(body.action==='record')rows.push({...body,at:Date.now()});
    }
    logs.set(key(c),rows);
    if(body.action!=='list')c.unconfirm?.();
    if(body.action==='record'&&c.panel){c.old=null;finalCheck(c)}
    return rows;
  });
  pending=job.catch(()=>{});
  return job;
}
function feedback(value){if(message)message.textContent=value}
function modal(title){
  dialog?.remove();
  dialog=document.createElement('dialog');
  dialog.className='aid-dialog';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML='<header><strong>'+title+'</strong>'+button('close','关闭')+'</header><div class="aid-body"></div><p role="status"></p>';
  document.body.append(dialog);
  dialog.showModal();
  message=dialog.querySelector('[role=status]');
  return dialog.querySelector('.aid-body');
}
function showAsk(c,source,hint){
  const el=modal('AI 辅助学习');
  const custom=document.querySelector('#prompt')?.value||document.querySelector('[data-ai-question]')?.textContent;
  const prompt=source==='custom'&&custom?.trim()?custom:(hint?'本节提示：'+hint+'\n':'')+prompts[c.n][c.step]+(source==='code'?' 请给出 MATLAB 调试思路和一个验证方法。':'')+' 请用中文引导我分析，不直接给出最终实验答案。';
  el.innerHTML='<small>实验 '+c.n+'　/　'+esc(scenario(c.n,{step:c.step,source}))+'</small><label>提问内容 · 可编辑<textarea rows="5" maxlength="5000"></textarea></label>'+
    '<div class="aid-options">'+Object.entries(providers).filter(([k])=>k!=='clipboard').map(([id,p])=>button(id,p.name)).join('')+'</div>'+
    '<p>选择工具后，系统复制问题并打开新标签页。请自行粘贴、核对并发送，仅在提交报告时核对预计次数。</p>'+
    button('native','使用豆包客户端预填 ↗')+' '+button('only','仅复制问题')+
    '<p>请勿发送个人信息、登录凭据或未经授权的数据。客户端预填会将问题传给豆包。'+(c.api.student?'教师可以查看本站记录的操作时间、环节及所选工具，不记录此处的问题正文或外部对话。未提交的操作记录连续 30 天未更新后可清理。':'访客操作仅本页可见，不作为正式记录。')+'</p><section class="aid-return"></section>';
  el.querySelector('textarea').value=prompt;
  el.onclick=async ev=>{
    const action=ev.target.closest('[data-aid]')?.dataset.aid;
    if(!action||(!Object.hasOwn(providers,action)&&!['native','only'].includes(action)))return;
    const field=el.querySelector('textarea'),value=field.value.trim();
    if(!value)return feedback('请填写提问内容。');
    const method=action==='only'?'copy':action==='native'?'app':'web';
    const provider=method==='app'?'doubao':method==='copy'?'clipboard':action;
    const id=crypto.randomUUID();
    const box=el.querySelector('.aid-return');
    const buttons=el.querySelectorAll('.aid-options button,[data-aid=native],[data-aid=only]');
    buttons.forEach(b=>b.disabled=true);
    try{
      const copy=method!=='app'&&navigator.clipboard?.writeText(value).then(()=>true,()=>false);
      if(method==='web')window.open(providers[provider].url,'_blank','noopener,noreferrer');
      if(method==='app')location.href='doubao://flow/chat/chat_page?open_new_conversation=1&input_text='+encodeURIComponent(value);
      if(method!=='copy')await change(c,{action:'record',id,step:c.step,source,method,provider});
      const copied=method==='app'||await copy;
      if(!copied){field.select();feedback('浏览器未授权复制，请手动复制上方文字。')}
      else feedback(method==='app'?'如未安装豆包，请改用网页版。':'已复制。请在外部工具中粘贴并自行发送。');
      if(!copied&&method==='copy')return;
      if(method==='copy')await change(c,{action:'record',id,step:c.step,source,method,provider});
      box.textContent=legacyBackend?'服务器尚未启用操作记录。请在提交报告时核对本页估算。':'提交报告时可统一调整预计次数。';
    }catch(e){feedback('记录未保存。'+e.message+' 请在报告中核对并补充。')}
    finally{buttons.forEach(b=>b.disabled=false)}
  };
}
function finalCheck(c){
  const panel=c.panel;
  const check=c.check;
  const old=c.old||{};
  c.unconfirm?.();
  check.checked=false;
  check.disabled=true;
  panel.innerHTML='<strong>AI 使用确认</strong><p>正在读取本次实验记录…</p>';
  function show(rows,failed=false){
    if(!panel.isConnected||c!==context)return;
    const launches=rows.filter(e=>e.method!=='copy');
    const names=[...new Set(launches.map(e=>providers[e.provider].name))];
    const reuse=old.actions===rows.length;
    const selected=new Set(reuse?old.names:names);
    const overrides=new Map((old.overrides||[]).map(m=>[m.provider,m]));
    const choices=Object.values(providers).slice(1).map(p=>p.name);
    panel.innerHTML='<strong>AI 使用确认</strong><p>'+(failed?'暂时无法读取记录，请自行估算。':legacyBackend?'服务器尚未启用操作记录，仅按本页操作估算。':'按每次打开工具预估一次。')+'请计入站外提问和追问，扣除未发送的次数。未使用请填 0。</p>'+
      '<label>预计提问次数<input name="calls" type="number" min="0" max="1000000" required></label>'+
      '<div class="aid-model-choice"><p>使用过的工具 · 可调整</p><div class="aid-options">'+choices.map(name=>'<button type="button" class="aid-btn" aria-pressed="'+selected.has(name)+'">'+name+'</button>').join('')+'</div>'+
      '<p class="aid-selected"></p><small>系统按公开型号预填，无法识别实际版本。若与所用工具不同，请展开修改。</small><details class="aid-edit"><summary>核对或修改模型与版本（选填）</summary><div></div></details><details><summary>其他在线工具（选填）</summary><input aria-label="其他工具" maxlength="100" placeholder="工具名称"></details><small>用途为本实验辅助学习。</small></div>';
    const count=panel.querySelector('[name=calls]'), other=panel.querySelector('[aria-label=其他工具]');
    count.value=reuse?old.calls:launches.length;
    other.value=reuse?old.other||'':'';
    other.parentElement.open=!!other.value;
    const editor=panel.querySelector('.aid-edit div');
    function renderModels(){
      editor.replaceChildren();
      for(const provider of new Set([...selected,other.value.trim()].filter(Boolean))){
        const item=document.createElement('div');
        item.className='aid-fields';
        const heading=document.createElement('strong');
        heading.textContent=provider;
        heading.style.gridColumn='1/-1';
        item.append(heading);
        const values=onlineModel(provider,overrides.get(provider));
        for(const [name,title] of [['model','模型名称'],['version','模型版本']]){
          const label=document.createElement('label'),field=document.createElement('input');
          label.textContent=title;
          field.dataset.modelField=name;
          field.maxLength=100;
          field.value=values[name];
          field.placeholder=onlineModel(provider)[name];
          field.oninput=()=>{values[name]=field.value;overrides.set(provider,values)};
          label.append(field);item.append(label);
        }
        editor.append(item);
      }
    }
    renderModels();
    function read(){
      const calls=count.valueAsNumber;
      const models=[...new Set([...selected,other.value.trim()].filter(Boolean))];
      return {confirmed:check.checked,ai_call_count:calls,
        ai_models_used:calls>0?models.map(name=>onlineModel(name,overrides.get(name))):[],
        ai_usage_scenarios:calls>0?['实验'+c.n+'辅助学习']:[],
        ai_remark:calls>0?'次数为学生估算，模型和版本采用公开型号默认值或学生更正，未经平台核实。':''};
    }
    function update(save){
      panel.querySelector('.aid-model-choice').hidden=!(count.valueAsNumber>0);
      const missing=count.valueAsNumber>0&&!selected.size&&!other.value.trim();
      count.setCustomValidity(missing?'请选择使用过的工具或填写其他工具名称。':'');
      check.disabled=false;
      if(save)check.checked=false;
      const ai=read();
      panel.querySelector('.aid-selected').textContent=ai.ai_models_used.map(m=>m.model+' '+m.version).join('、');
      c.save(ai,{actions:rows.length,calls:count.value,names:[...selected],other:other.value,overrides:[...overrides.values()].slice(-12)});
    }
    panel.oninput=e=>{if(e.target===other)renderModels();update(true)};
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const name=b.textContent;
      if(selected.has(name))selected.delete(name);else selected.add(name);
      renderModels();
      b.setAttribute('aria-pressed',String(selected.has(name)));
      update(true);
    };
    check.onchange=()=>{
      if(!count.reportValidity())check.checked=false;
      update(false);
    };
    c.read=read;
    update(false);
  }
  if(c.api.student)change(c,{action:'list'}).then(rows=>show(rows),()=>show(events(c),true));
  else show(events(c));
}

export function mountAI(c){
  context=c;
  document.body.classList.toggle('aid-locked',!c||!!c.locked);
  if(!c||c.locked)return;
  if(c.panel)finalCheck(c);
  const el=c.n===1?c.root.querySelector('.task-brief>div:last-child,.thought-box,.unit-note>div,.before-start,.extension-intro')||c.root.querySelector('.stage-section-heading>div'):c.host;
  if(!el||el.querySelector('.aid-launch')||c.panel)return;
  const bar=document.createElement('div');
  bar.className='aid-launch noprint';
  bar.dataset.source=c.source||'hint';
  bar.innerHTML=button('ask','AI 辅助提问 ↗','aid-primary');
  el.append(bar);
}

document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-aid]');
  if(!b)return;
  const k=b.dataset.aid;
  if(k==='close'){dialog.close();return}
  if(k!=='ask')return;
  e.stopPropagation();e.preventDefault();
  const c=context;
  if(!c||c.locked)return;
  showAsk(c,b.closest('[data-source]')?.dataset.source||'hint',b.closest('.ai-study')?.querySelector('span')?.textContent||c.root.querySelector('[data-aid-context]')?.textContent);
},true);

export function declarationForm(form,record,save){
  const panel=document.createElement('section');
  panel.className='aid-manual';
  form.prepend(panel);
  const c={panel,old:record.aiDraft,check:form.querySelector('[type=checkbox]'),save:(ai,state)=>save(state)};
  return c;
}
