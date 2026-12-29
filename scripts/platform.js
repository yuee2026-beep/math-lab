import {studentAccess} from './student-access.js'
import {loadConfig,readPortalCallback,authenticateTicket,clearSession,restoreSession,integrationReady,sendActivity,submitSnapshot} from './integration.js'
import {courses,stepName,snapshot} from './course.js'

export async function prepare(){
  const callback=readPortalCallback(location.href)
  if(callback.ticket)clearSession()
  history.replaceState(null,'',callback.cleanUrl)
  const config=await loadConfig()
  let student=null,notice=''
  if(integrationReady(config)){
    try{student=callback.ticket?await authenticateTicket(config,callback.ticket):await restoreSession(config)}
    catch(e){notice=e.message}
  }
  const scope=student?'course:'+config.environment+':'+student.id+':':''
  const api={student,config,notice,fromPortal:Boolean(callback.ticket),readers:{},scope,route(){},attach,reset,compute,confirmStep(n){if(active===n)event("save")},lockOptics}
  globalThis.courseAPI=api
  if(student && location.hash!=='#/records'){
    api.access=studentAccess(config)
    await api.access.enter()
  }
  const storage=window.localStorage
  api.store={
    getItem:k=>storage.getItem(scope+k),
    setItem(k,v){storage.setItem(scope+k,v)},
    removeItem(k){storage.removeItem(scope+k)}
  }
  async function compute(path,options){
    const headers=new Headers(options.headers)
    const token=sessionStorage.getItem('math-lab.student.session')
    if(token && student)headers.set('Authorization','Bearer '+token)
    return fetch(path,{...options,headers})
  }
  let last,active,host,record,queue=Promise.resolve(),status,submitting=false
  function lockOptics(){
    document.querySelectorAll('#work4 input,#work4 textarea,#work4 button[data-g]:not([data-g="csv"],[data-g="download"],[data-g="print"],[data-g="copy"])').forEach(el=>el.disabled=true)
  }
  function reset(n){
    if(!student)return
    api.store.removeItem('attempt:'+n)
    last=null
    setTimeout(route,0)
  }
  function save(n,r){api.store.setItem('attempt:'+n,JSON.stringify(r))}
  function message(v){if(status)status.textContent=v}
  let phase, workButton, counter, lastCount=0;
  function beginWork(){
    if(!active || !phase || !/^lab[2-5]-[1-7]$/.test(phase) || !student || record?.receipt)return;
    phase+='-work';
    if(workButton){workButton.textContent='实践计时中';workButton.disabled=true}
    event('start');
  }
  function event(kind){
    if(!active||!record||record.receipt||!student)return queue
    const step=phase,id=record.id
    queue=queue.catch(()=>{}).then(()=>sendActivity(config,id,kind,step))
    queue.then(result=>{
      if(record?.id===id && Number.isInteger(result.progress))lastCount=result.progress;
      if(counter && record?.id===id && Number.isInteger(result.progress))
        counter.textContent='已计时 '+result.progress+' 步 · 提交至少需要 10 步';
    },()=>{});
    queue.catch(e=>{if(record?.id===id)message('过程记录未同步 · '+e.message)})
    return queue
  }
  function attach(c,s,n){
    api.single=n
    api.route=route
    if(n)window.addEventListener('hashchange',route)
    window.addEventListener('lab-resume',()=>event('start'))
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
    document.addEventListener('visibilitychange',()=>event(document.hidden?'stop':'start'))
    function recordInteraction(e){
      if(document.hidden || !active || !e.target.closest || e.target.closest('.course-link,nav,header,a'))return;
      const root=document.querySelector(({2:'#lab2',3:'#main',4:'#lab4',5:'#lab5'})[active]);
      if(!root?.contains(e.target))return;
      if(e.type==='input'||e.type==='change'||e.target.closest('button,canvas'))beginWork();
    }
    for(const type of ['click','input','change'])document.addEventListener(type,recordInteraction,true);
    window.addEventListener('pagehide',()=>{if(!document.hidden)event('stop')})
    setInterval(()=>{if(!document.hidden)event('heartbeat')},90000)
    document.addEventListener('click',e=>{
      const b=e.target.closest('button')
      if(active!==5&&b&&/确认完成|记录本节|检查并确认|更新本节/.test(b.textContent))event('save')
    },true)
    route()
  }
  function route(){
    const n=api.single||Number(location.hash ? location.hash.split('/')[2] : document.body.dataset.experiment)
    const reader=api.readers[n]
    const el=document.querySelector(n===2?'#lab2':n===4?'#lab4':n===3?'#main':'#lab5')
    const index=reader&&reader(false).i
    const key=n+':'+index
    if(last===key&&host?.isConnected)return
    if(active&&active!==n)event('stop')
    const changed=last!==key;
    host?.remove();active=null;status=null;counter=null;workButton=null
    if(!reader||!el){last=null;return}
    active=n
    if(changed)phase=stepName(n,index)
    const summary=index===courses[n].length-1+(n===2?1:0)
    host=document.createElement('section')
    host.className='course-link'
    host.innerHTML='<a href="./index.html#/home">实验总览</a>　<a href="./index.html#/records">成绩与教师反馈</a>　<strong></strong><p role="status"></p>'
    status=host.querySelector('p')
    host.querySelector('strong').textContent=student?(config.environment==='mock'?'本机模拟 · ':'已登录 · ')+student.displayName:'本地练习'
    if(api.single)document.body.prepend(host)
    else el.prepend(host)
    if(!student){message(notice||'练习仅保存在本机。请先从实验总览登录，再开始需要提交的实验。');return}
    record=JSON.parse(api.store.getItem('attempt:'+n)||'null')||{id:crypto.randomUUID()}
    save(n,record)
    if(!record.receipt){
      counter=document.createElement('span');counter.textContent='请完成至少 10 个有用时的学习步骤';
      host.append(counter);
      if(index<courses[n].length-1){
        workButton=document.createElement('button');workButton.type='button';
        workButton.textContent=phase.endsWith('-work')?'实践计时中':'开始实践';
        workButton.disabled=phase.endsWith('-work');
        workButton.onclick=beginWork;
        host.append('　',workButton);
      }
      if(changed&&!document.hidden)event('start')
      else if(!changed)counter.textContent='已计时 '+lastCount+' 步 · 提交至少需要 10 步'
    }
    last=key
    if(n===2||n===3||n===4||n===5)el.toggleAttribute?.('data-submitted',!!record.receipt)
    if(record.receipt){
      if(n===4)lockOptics()
      if(n===5)reader().lock()
      message('已提交给教师 · 回执 '+record.receipt+(n===4||n===5?'。本次设计与报告已锁定，可下载数据或新建记录。':n===2||n===3?'。本次答案已锁定，可继续探索参数。':'。后续修改仅保存在本机。'))
      if(n===3)el.querySelectorAll('[data-text],[data-meta],[data-act^="ans"],[data-act="grade"],[data-act="done"]').forEach(control=>control.disabled=true)
      if(n===2)el.querySelectorAll('[data-text], [name=verdict2], [data-lab=edit], [data-lab=finish], [data-lab=grade]').forEach(control=>control.disabled=true)
      let again=document.createElement('button')
      again.textContent='新建实验记录'
      again.onclick=()=>{if(confirm('保留已提交报告，清空当前实验的本机草稿并重新开始？')){
        api.store.removeItem(reader().key)
        if(n===2)api.store.removeItem('mojing.vector.matlab.v2')
        api.store.removeItem('attempt:'+n)
        location.replace(n===3?'lab3.html#step1':n===5?'lab5.html#1':'lab'+n+'.html#/experiment/'+n+'/intro')
        location.reload()
      }}
      host.append(again);return
    }
    if(!summary){message('阅读与实践分别计时。读完本节后点击“开始实践”或直接操作实验。完成后请到报告页提交。');return}
    const form=document.createElement('form')
    for(const type of ['change','click','input'])form.addEventListener(type,e=>e.stopPropagation())
    form.innerHTML='<label>AI 使用次数 <input name="calls" type="number" min="0" max="1000000" required></label> <label>模型 <input name="model" maxlength="100"></label> <label>版本 <input name="version" maxlength="100" placeholder="不详可填未知"></label> <select name="deployment" aria-label="部署方式"><option>公有云服务</option><option>私有化部署</option><option>混合服务</option><option>本地运行</option></select> <label>使用场景 <input name="scenario" maxlength="200"></label><label><input type="checkbox" required> 我已核对报告及 AI 使用声明</label> <button>提交报告给教师</button>'
    host.append(form)
    message('请先核对下方报告。未使用 AI 请填 0。提交后当前记录锁定。')
    const confirmation=form.querySelector('input[type=checkbox]')
    const draftRecord=record
    const aiFields=['calls','model','version','deployment','scenario']
    if(n===2||n===3){
      confirmation.checked=false
      for(const name of aiFields){
        const value=draftRecord.aiDraft?.[name]
        if(typeof value==='string')form.elements[name].value=value
      }
    }
    form.addEventListener('input',e=>{
      if(e.target===confirmation)return
      confirmation.checked=false
      if((n!==2&&n!==3)||!aiFields.includes(e.target.name)||draftRecord.receipt)return
      try{
        const current=JSON.parse(api.store.getItem('attempt:'+n)||'null')
        if(current?.id!==draftRecord.id||current.receipt)return
        draftRecord.aiDraft=Object.fromEntries(aiFields.map(name=>[name,form.elements[name].value]))
        save(n,{...current,aiDraft:draftRecord.aiDraft})
      }catch{message('AI 声明未能保存到本机，请在离开页面前备份。')}
    })
    form.onsubmit=async e=>{
      e.preventDefault()
      if(submitting)return
      const data=Object.fromEntries(new FormData(form)),calls=Number(data.calls)
      if(!Number.isSafeInteger(calls)||calls<0||calls>1000000||!String(data.calls??'').trim())return message('AI 使用次数须为 0 到 1,000,000 的整数。')
      if(!calls && [data.model,data.version,data.scenario].some(value=>value?.trim()))return message('AI 使用次数为 0，请清空模型、版本和场景，或填写实际使用次数。')
      if(calls&&(!data.model.trim()||!data.version.trim()||!data.scenario.trim()))return message('请填写模型、版本和使用场景。')
      const ai={confirmed:true,ai_call_count:calls,ai_models_used:calls?[{model:data.model,version:data.version,deployment:data.deployment}]:[],ai_usage_scenarios:calls?[data.scenario]:[]}
      const r=record,box=status
      try{
        submitting=true
        form.querySelector('button').disabled=true
        const state=reader()
        if(state.issue){box.textContent=state.issue;return}
        if(!state.ready){box.textContent='请先完成并确认各必做环节，再提交报告。';return}
        const packet=snapshot(n,state,r.id,crypto.randomUUID(),ai)
        if(new TextEncoder().encode(JSON.stringify({snapshot:packet})).length>3000000){
          box.textContent='报告、插图和程序合计超过 3 MB，请缩短后再提交。';return
        }
        const signature=JSON.stringify({...packet,snapshotId:''})
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature)))).join('-')
        if(r.hash===hash)packet.snapshotId=r.snapshotId
        Object.assign(r,{hash,snapshotId:packet.snapshotId});save(n,r)
        box.textContent='正在核对学习记录和回执…'
        await queue.catch(()=>{})
        const progress=await sendActivity(config,r.id,'heartbeat')
        if(progress.progress<10)throw Error('仅记录到 '+progress.progress+' 个有效步骤，请回到实验各节阅读并实际操作，至少完成 10 步。')
        const receipt=await submitSnapshot(config,packet)
        delete r.aiDraft
        r.receipt=receipt.receiptId
        if(JSON.parse(api.store.getItem('attempt:'+n)||'null')?.id===r.id)save(n,r)
        if(active===n && record?.id===r.id){last=null;route()}
      }catch(err){
        const rejected=err.status>=400 && err.status<500 && err.status!==408
        const reason=err.status===409?'本次记录已提交，请查看成绩与教师反馈。':rejected?'提交未通过。':'提交未确认，请核对学习记录后重试。'
        box.textContent=reason+err.message
      }
      finally{submitting=false;form.querySelector('button').disabled=false}
    }
  }
  return api
}
