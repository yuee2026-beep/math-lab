import {mountAI,declarationForm} from './ai-tools.js'
import {studentAccess} from './student-access.js'
import {sessionToken as readSessionToken,loadConfig,readPortalCallback,authenticateTicket,clearSession,restoreSession,integrationReady,sendActivity,submitSnapshot} from './integration.js'
import {courses,stepName,snapshot} from './course.js'

// Older Workers require a trailing zero for PDL. Only adapt the outgoing
// request, preserving the two efficiency weights in the report and draft.
function submissionForServer(packet,progress){
  if(packet.experimentId!==5 || progress.lab5WeightCount===2 || packet.results.weights.length!==2) return packet
  return {...packet,results:{...packet.results,weights:[...packet.results.weights,0]}}
}
// The draft namespace stays bound to the original identity until navigation.
const projectURL='https://www.ilab-x.com/details/page?id=14447'
export function identityNotice(api){
  const {student,notice,config}=api
  const managed=config.environment==='production'
  const name=student?[student.displayName,student.username].filter(Boolean).join(' · 账号 '):''
  const original=student?readSessionToken():null
  let shown=false,dialog,warning='',checking,lastCheck=Date.now()
  function link(){
    const a=document.createElement('a')
    a.href=projectURL
    a.target='_blank'
    a.rel='noopener noreferrer'
    a.className='ilab-open'
    a.textContent='前往 iLAB 登录 ↗'
    return a
  }
  function prompt(){
    if(!managed||dialog?.open)return
    if(!dialog){
      dialog=document.createElement('dialog')
      dialog.className='ilab-login'
      dialog.setAttribute('aria-labelledby','ilab-login-title')
      dialog.innerHTML='<h2 id="ilab-login-title"></h2><p role="alert"></p><p>请在 iLAB 项目页点击「我要做实验」，打开新生成的链接。进入后核对姓名和账号，在新打开的标签页继续。</p><footer></footer>'
      const stay=document.createElement('button')
      stay.type='button'
      stay.textContent=student?'留在本页备份草稿':'仅在本机练习'
      stay.onclick=()=>dialog.close()
      dialog.querySelector('footer').append(link(),stay)
      document.body.append(dialog)
    }
    dialog.querySelector('h2').textContent=student?'登录已失效，请重新验证':notice?'iLAB 身份验证未完成':'尚未登录，无法提交实验'
    dialog.querySelector('[role=alert]').textContent=student?
      '计时和提交已暂停。请先备份草稿，再用原账号登录。同一设备和浏览器中已保存的草稿会按账号恢复，未同步的用时不会补记。':
      (notice?notice+' ':'')+'本机练习不记录正式用时，不能提交。访客草稿不会自动转入学生账号。'
    dialog.showModal()
  }
  function paint(){
    if(!managed)return
    const banner=document.querySelector('.connection-banner')
    const course=document.querySelector('.course-link')
    const panel=banner||course
    if(!panel)return
    const ok=student&&!api.expired
    const target=banner?banner.querySelector('span'):course.querySelector('strong')
    if(!target)return
    target.textContent=ok?(warning||'已登录')+' · '+name:
      (student?'登录已失效 · '+name:notice?'身份验证未完成 · '+notice:'未登录 · 仅限本机练习')+' · 不计时，不能提交'
    panel.classList.toggle('ilab-warning',!ok||!!warning)
    if(!ok&&!panel.querySelector('.ilab-open')){
      const old=panel.querySelector('a[href*="ilab-x.com/details"]')
      if(old)old.replaceWith(link())
      else panel.append(link())
    }
    if(course&&banner)course.querySelector('strong').textContent=target.textContent
    if(api.expired){
      document.querySelectorAll('.avatar').forEach(el=>el.setAttribute('aria-label','登录已失效'))
      document.querySelectorAll('[data-progress-message],.platform-state').forEach(el=>el.textContent='登录已失效，请先备份并从 iLAB 重新进入。')
      document.querySelectorAll('.course-link [type=submit], [data-action="submit-final"], [data-action="confirm-submit"]').forEach(el=>{el.disabled=true;el.textContent='登录已失效，无法提交'})
    }
    if(!student&&!shown&&(notice||course||document.body.dataset.experiment||location.hash.startsWith('#/experiment/'))){
      shown=true
      prompt()
    }
  }
  function expire(){
    if(api.expired||!student)return
    api.expired=true
    api.access?.stop()
    paint()
    prompt()
  }
  function valid(){
    if(managed&&student&&(!original||readSessionToken()!==original))expire()
    return !api.expired
  }
  async function verify(force=false){
    if(!student||document.hidden||!valid()||checking||(!force&&Date.now()-lastCheck<60000))return
    lastCheck=Date.now()
    checking=true
    try{
      const current=await restoreSession(config)
      if(!current||current.id!==student.id)return expire()
      warning=''
    }catch{
      warning='暂时无法核验登录，请检查网络'
    }finally{checking=false;paint()}
  }
  if(managed&&student){
    document.addEventListener('visibilitychange',()=>verify())
    window.addEventListener('online',()=>verify(true))
    window.addEventListener('focus',()=>verify())
    setInterval(()=>verify(),180000)
  }
  return {paint,expire,valid,verify,prompt}
}

export async function prepare(){
  const callback=readPortalCallback(location.href)
  const fromPortal=callback.ticket!==null
  if(fromPortal)clearSession()
  history.replaceState(null,'',callback.cleanUrl)
  let config
  try{config=await loadConfig()}catch(error){
    const panel=document.createElement('div')
    panel.className='course-link ilab-warning'
    panel.innerHTML='<strong>无法加载登录配置，实验尚未开始。请检查网络，再从 iLAB 项目页进入。</strong> <a class="ilab-open" href="'+projectURL+'" rel="noreferrer">返回 iLAB</a>'
    document.body.prepend(panel)
    throw error
  }
  let student=null,notice=''
  if(integrationReady(config)){
    const previous=readSessionToken()
    try{
      student=fromPortal?await authenticateTicket(config,callback.ticket):await restoreSession(config)
      if(previous&&!student)notice='登录已过期，请使用原账号重新进入。'
    }catch(e){
      notice=e.name==='TimeoutError'?'身份验证超时，请检查网络后重试。':
        e instanceof TypeError||e instanceof SyntaxError?'暂时无法连接登录服务，请检查网络后重试。':e.message
    }
  }
  const scope=student?'course:'+config.environment+':'+student.id+':':''
  const api={student,config,notice,fromPortal,readers:{},scope,route(){},attach,reset,compute,confirmStep(n){if(active===n)event("save")},lockOptics}
  globalThis.courseAPI=api
  api.identity=identityNotice(api)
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
    if(student&&!api.identity.valid())throw Error('登录已失效，请重新验证。')
    if(token && student)headers.set('Authorization','Bearer '+token)
    const result=await fetch(path,{...options,headers})
    if(result.status===401&&student&&token===readSessionToken()){clearSession();api.identity.expire()}
    return result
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
  // Keep verified receipts even when localStorage is full.
  const receipts=new Map()
  const receiptKey=(n,id)=>scope+'receipt:'+n+':'+id
  function currentAttempt(n){
    const raw=api.store.getItem('attempt:'+n)
    if(raw===null)return null
    const r=JSON.parse(raw)
    if(typeof r?.id!=='string'||!r.id)throw Error('实验记录编号无效。')
    if(!r.receipt){
      const key=receiptKey(n,r.id)
      let receipt=receipts.get(key)
      try{receipt ||= sessionStorage.getItem(key)}catch{}
      if(receipt)Object.assign(r,{receipt,localWarning:true})
    }
    return r
  }
  function message(v){if(status)status.textContent=v}
  let phase, workButton, counter, lastCount=0;
  function beginWork(){
    if(!active || !phase || !/^lab[2-5]-[1-7]$/.test(phase) || !student || record?.receipt)return;
    phase+='-work';
    if(workButton){workButton.textContent='实践计时中';workButton.disabled=true}
    event('start');
  }
  function event(kind){
    if(!active||!record||record.receipt||!student||api.expired)return queue
    const step=phase,id=record.id
    queue=queue.catch(()=>{}).then(()=>sendActivity(config,id,kind,step))
    queue.then(result=>{
      if(record?.id===id && Number.isInteger(result.progress))lastCount=result.progress;
      if(counter && record?.id===id && Number.isInteger(result.progress))
        counter.textContent='已计时 '+result.progress+' 步 · 提交至少需要 10 步';
    },()=>{});
    queue.catch(e=>{if(!submitting&&record?.id===id&&!record.receipt)message('过程记录未同步 · '+e.message)})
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
    renderCourse()
    api.identity.paint()
  }
  function renderCourse(){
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
    const aiContext={n,step:index,root:el,host,api};
    if(api.expired){message('请保留草稿，用同一账号重新进入。');return}
    if(!student){mountAI({...aiContext,attemptId:'guest'});message(notice||(config.environment==='production'?'请从 iLAB 项目页重新进入。访客草稿不会自动转入学生账号。':'练习仅保存在本机。请先从实验总览登录，再开始需要提交的实验。'));return}
    try{
      record=currentAttempt(n)
      if(!record){record={id:crypto.randomUUID()};save(n,record)}
    }catch{
      record=null;active=null;last=null
      mountAI(null)
      message('无法读取或保存本机实验记录，已暂停计时和提交。请先备份草稿，检查浏览器存储并刷新，或查看学习记录核对已有提交。')
      return
    }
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
      mountAI(null);
      if(n===4)lockOptics()
      if(n===5)reader().lock()
      message('已提交给教师 · 回执 '+record.receipt+(n===4||n===5?'。本次设计与报告已锁定，可下载数据或新建记录。':n===2||n===3?'。本次答案已锁定，可继续探索参数。':'。后续修改仅保存在本机。'))
      if(record.localWarning)status.textContent+=' 本机未能保存回执，请保留回执号并在学习记录中核对，无需重复提交。'
      if(n===3)el.querySelectorAll('[data-text],[data-meta],[data-act^="ans"],[data-act="grade"],[data-act="done"]').forEach(control=>control.disabled=true)
      if(n===2)el.querySelectorAll('[data-text], [name=verdict2], [data-lab=edit], [data-lab=finish], [data-lab=grade]').forEach(control=>control.disabled=true)
      let again=document.createElement('button')
      again.textContent='新建实验记录'
      again.onclick=()=>{if(confirm('保留已提交报告，清空当前实验的本机草稿并重新开始？')){
        if(currentAttempt(n)?.id!==record.id)return message('其他页面已更换实验记录，请刷新页面。')
        api.store.removeItem(reader().key)
        if(n===2)api.store.removeItem('mojing.vector.matlab.v2')
        api.store.removeItem('attempt:'+n)
        location.replace(n===3?'lab3.html#step1':n===5?'lab5.html#1':'lab'+n+'.html#/experiment/'+n+'/intro')
        location.reload()
      }}
      host.append(again);return
    }
    Object.assign(aiContext,{attemptId:record.id});
    if(!summary){mountAI(aiContext);message('阅读与实践分别计时。读完本节后点击“开始实践”或直接操作实验。完成后请到报告页提交。');return}
    const form=document.createElement('form')
    for(const type of ['change','click','input'])form.addEventListener(type,e=>e.stopPropagation())
    form.innerHTML='<label><input type="checkbox" required> 我已核对报告及 AI 使用声明</label> <button type="submit">提交报告给教师</button>'
    host.append(form)
    host.append(status)
    const button=form.querySelector('[type=submit]')
    const box=status
    box.tabIndex=-1
    function notify(text){
      box.textContent=text
      box.focus()
      box.scrollIntoView({block:'nearest'})
    }
    form.addEventListener('invalid',event=>{
      const field=event.target
      notify(field.type==='checkbox'?'请勾选“我已核对报告及 AI 使用声明”。':field.validationMessage||'请核对 AI 使用次数和工具。')
    },true)
    message('请先核对下方报告。未使用 AI 请填 0。提交后当前记录锁定。')
    const draftRecord=record
    const fields=declarationForm(form,record,aiDraft=>{
      try{
        const current=currentAttempt(n)
        if(current?.id!==draftRecord.id||current.receipt)return
        draftRecord.aiDraft=aiDraft
        save(n,{...current,aiDraft})
      }catch{message('AI 声明未能保存到本机，请在离开页面前备份。')}
    })
    mountAI(Object.assign(fields,aiContext))
    form.onsubmit=async e=>{
      e.preventDefault()
      if(submitting)return
      const r=draftRecord
      if(r.receipt)return
      function ensureCurrent(){
        if(!api.identity.valid())throw Error("登录已失效，请重新验证。")
        const current=currentAttempt(n)
        if(active!==n||record?.id!==r.id||current?.id!==r.id||current.receipt)
          throw Error('当前记录已在其他页面提交或更换，请刷新并核对学习记录。')
        if(!form.isConnected)throw Error('报告页面已变化，请重新核对后提交。')
      }
      function working(label){
        button.textContent=label
        box.textContent=label
      }
      let sent=false
      try{
        if(!fields.read)return notify('正在读取 AI 使用记录，请稍后核对声明。')
        const ai=fields.read(),calls=ai.ai_call_count
        if(!form.elements.calls.value||!Number.isSafeInteger(calls)||calls<0||calls>1000000)return notify('请填写 0 到 1000000 之间的整数。')
        if(calls&&(!ai.ai_models_used.length||ai.ai_models_used.some(m=>!m.model||!m.version)||!ai.ai_usage_scenarios.length))return notify('请核对使用过的工具。')
        if(!calls&&(ai.ai_models_used.length||ai.ai_usage_scenarios.length))return notify('次数为 0 时请清空模型和场景。')
        if(!ai.confirmed)return notify('请勾选“我已核对报告及 AI 使用声明”。')
        ensureCurrent()
        const state=reader()
        if(state.issue)return notify(state.issue)
        if(!state.ready)return notify('请先完成并确认各必做环节，再提交报告。')
        const packet=structuredClone(snapshot(n,state,r.id,crypto.randomUUID(),ai))
        if(new TextEncoder().encode(JSON.stringify({snapshot:packet})).length>3000000)
          return notify('报告、插图和程序合计超过 3 MB，请缩短后再提交。')
        if(!confirm('确认提交实验'+('一二三四五'[n-1])+'《'+packet.title+'》给教师评阅？\n将提交当前报告、实验结果及 AI 使用声明。提交成功后本次记录将锁定。'))
          return notify('已取消，报告尚未发送，可以继续修改。')
        submitting=true
        button.disabled=true
        working('正在核对学习记录…')
        const signature=JSON.stringify({...packet,snapshotId:''})
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature)))).join('-')
        ensureCurrent()
        if(r.hash===hash&&r.snapshotId)packet.snapshotId=r.snapshotId
        Object.assign(r,{hash,snapshotId:packet.snapshotId})
        try{save(n,r)}catch{throw Error('无法保存本次提交编号，请先备份草稿并检查浏览器存储。')}
        await queue.catch(()=>{})
        const progress=await sendActivity(config,r.id,'heartbeat')
        if(!Number.isInteger(progress.progress))throw Error('无法读取学习步数，请刷新重试。')
        if(progress.progress<10)throw Error('仅记录到 '+progress.progress+' 个有效步骤，请回到实验各节阅读并实际操作，至少完成 10 步。')
        ensureCurrent()
        if(!fields.read().confirmed)throw Error('报告或声明已修改，请重新核对。')
        const outgoing=submissionForServer(packet,progress)
        working('正在提交并核对回执…')
        sent=true
        const receipt=await submitSnapshot(config,outgoing)
        delete r.aiDraft
        r.receipt=receipt.receiptId
        const key=receiptKey(n,r.id)
        try{
          if(currentAttempt(n)?.id===r.id)save(n,r)
        }catch{
          receipts.set(key,r.receipt)
          try{sessionStorage.setItem(key,r.receipt)}catch{}
          r.localWarning=true
        }
        button.textContent='已提交'
        box.textContent='已提交给教师 · 回执 '+r.receipt
        if(active===n && record?.id===r.id){last=null;route()}
      }catch(err){
        if(r.receipt)return notify('已提交给教师 · 回执 '+r.receipt+'。请在学习记录中核对，无需重复提交。')
        if(!sent){
          const detail=err.name==='TimeoutError'?'学习记录同步超时，请检查网络后重试。':err.name==='TypeError'&&/fetch/i.test(err.message)?'学习记录同步失败，请检查网络后重试。':err.message
          return notify('报告尚未发送。'+detail)
        }
        const rejected=err.status>=400&&err.status<500&&err.status!==408
        notify(err.status===409?'本次记录已提交，请查看学习记录。':(rejected?'提交未通过。':'提交结果尚未确认，请先核对学习记录再决定是否重试。')+err.message)
      }finally{
        submitting=false
        if(!r.receipt){button.disabled=false;button.textContent='提交报告给教师'}
      }
    }
  }
  return api
}
