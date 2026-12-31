import {aiReview,aiStats,aiChoice} from '../src/ai-teacher.js';
let aiData={};
import {visitorView,resourcesView} from './metrics.js';
let metrics=null,range=7;
import { loadConfig, integrationReady } from '../src/integration.js';
import { escapeHTML as e, formatDate, downloadFile, submissionFigures, illustratedReview } from '../src/utils.js';
const root = document.querySelector('#teacher-app'), sessionKey = 'math-lab.teacher.session';
let setupCode = new URLSearchParams(location.hash.slice(1)).get('activate'), changing = false;
if (setupCode) history.replaceState(null,'',location.pathname + location.search);
let config, teacher = null, selected = null, submissions = [], page = 1, total = 0, search = '', filter = '', busy = false, view = 'queue', audit = null, auditPage = 1, noticeTimer;
const gradeDrafts = new Map();
const labels = { 'awaiting-review':'待评阅', queued:'等待回传', synced:'成绩与报告均已回传', 'needs-login':'等待学生重新进入 iLAB', unknown:'接收状态待核对', failed:'回传未完成', conflict:'平台记录冲突', 'sending-result':'正在回传成绩', 'sending-report':'正在回传报告' };
function message(text) { const box = document.querySelector('#teacher-message'); box.textContent = text; box.classList.add('visible'); clearTimeout(noticeTimer); noticeTimer = setTimeout(()=>box.classList.remove('visible'),6000); }
function token() { try { return sessionStorage.getItem(sessionKey); } catch { return null; } }
async function api(path, body, raw = false, signal) {
  const response = await fetch(config.ilab.backendBaseUrl.replace(/\/$/,'') + path, { method:body === undefined ? 'GET':'POST', credentials:'omit', headers:{ ...(token() ? {Authorization:'Bearer '+token()}:{}), ...(body === undefined ? {} : {'Content-Type':'application/json'}) }, body:body === undefined ? undefined:JSON.stringify(body), signal:signal??AbortSignal.timeout(100000) });
  if (response.status === 401 && teacher) { teacher=null; view='queue'; metrics=null; changing=false; sessionStorage.removeItem(sessionKey); render(); }
  if (raw && response.ok) return response.text();
  const data = await response.json(); if(path==='/api/teacher/ai'&&response.status===404)throw new Error('服务器尚未启用 AI 操作统计。学生声明可在各份报告中查看。'); if (!response.ok || !data.ok) throw new Error(data.message || '操作未完成。'); return data;
}
function environment() { return !config || !integrationReady(config) ? '后端尚未连接' : config.environment === 'mock' ? '本机模拟联调 · 不会上传真实 iLAB' : config.environment === 'sandbox' ? '官方沙箱 · 仅测试数据' : config.environment === 'pending' ? '项目 14447 · 等待 iLAB 授权' : 'iLAB 项目 14447'; }
function header() { return `<header class="teacher-header"><a class="brand" href="../"><span class="brand-mark">ƒ</span><span><strong>工程建模与优化实验室</strong><small>教师工作台</small></span></a><div><span class="soft-badge">${e(environment())}</span>${teacher ? `<span>${e(teacher.displayName)}</span><button class="btn btn-quiet" data-action="change-password">修改密码</button><button class="btn btn-quiet" data-action="logout">退出登录</button>` : ''}</div></header>`; }
function loginView() {
  const ready = config && integrationReady(config);
  return `${header()}<main id="teacher-main" class="teacher-login"><section><p class="eyebrow">ASSESSMENT AND FEEDBACK</p><h1>实验评阅与成绩管理</h1><p>查看五项实验的提交记录、计算结果和学习过程，评定各步骤得分与总成绩。</p><div class="teacher-login-note">发布后成绩将锁定。系统依次向 iLAB 回传成绩和报告，请在评阅详情中核对两项回执。</div></section><form id="login-form" class="panel"><span class="section-kicker">教师专用入口</span><h2>登录工作台</h2>${ready ? '<label>教师账号<input name="username" autocomplete="username" maxlength="80" required></label><label>密码<input name="password" type="password" autocomplete="current-password" maxlength="512" required></label><button class="btn btn-primary" type="submit">进入工作台</button><p>首次使用请通过管理员提供的设置链接创建密码。</p>' : '<p>当前是静态原型，实验服务尚未连接。连接后即可登录并评阅作品。</p><a class="btn btn-secondary" href="../">返回实验网站</a>'}</form></main>`;
}
function pagination() { return `<div class="teacher-pagination"><span>共 ${total} 份 · 第 ${page} 页</span><button class="btn btn-quiet" data-action="previous" ${page<=1?'disabled':''}>上一页</button><button class="btn btn-quiet" data-action="next" ${page*25>=total?'disabled':''}>下一页</button></div>`; }
function queueView() {
  return `<div class="teacher-heading"><div><p class="eyebrow">REVIEW WORKSPACE</p><h1>每一份思考，都值得回应。</h1><p>建模与优化实践 · 实验一至五</p></div><button class="btn btn-secondary" data-action="refresh">刷新记录</button></div><form id="search-form" class="teacher-filters"><label>查找学生<input name="search" placeholder="姓名或平台账号" value="${e(search)}" maxlength="100"></label><label>记录状态<select name="filter"><option value="">全部记录</option><option value="awaiting-review" ${filter==='awaiting-review'?'selected':''}>待评阅</option><option value="graded" ${filter==='graded'?'selected':''}>已评阅</option><option value="needs-sync" ${filter==='needs-sync'?'selected':''}>待回传 / 回传异常</option></select></label><button class="btn btn-primary">查询</button></form><div class="teacher-workspace"><section class="panel teacher-queue" aria-label="学生提交队列"><div class="queue-title"><h2>提交队列</h2><span>${loadingQueue||queueError?'':total+' 份'}</span></div>${loadingQueue?'<p role="status">正在读取报告…</p>':queueError?'<div class="queue-empty" role="alert"><h3>报告列表加载失败</h3><button class="btn btn-secondary" data-action="refresh">重新加载</button></div>':!submissions.length ? '<div class="queue-empty"><h3>暂无待查看的报告</h3><p>学生提交后，报告将列入评阅队列。</p></div>' : submissions.map(s=>`<button class="queue-entry ${selected?.id===s.id?'selected':''}" data-action="select" data-id="${e(s.id)}"><span><strong>${e(s.student.displayName)}</strong><small>${e(s.student.username)} · ${e(s.title)}</small></span><span class="queue-score">${s.grade ? s.grade.score+' 分':'待评阅'}</span><small>${formatDate(s.submittedAt)}</small><small>${e(labels[s.sync.state] || s.sync.state)}</small></button>`).join('')}${loadingQueue||queueError?'':pagination()}</section><section class="teacher-detail" aria-label="评阅详情">${selected ? detailView() : '<div class="panel detail-empty"><span class="empty-symbol">✎</span><h2>请选择待评阅的报告</h2><p>在左侧选择记录，阅读代码、实验观察和操作记录后填写评语。</p></div>'}</section></div>`;
}
function detailView() {
  const s=selected, snapshot=s.snapshot, ai=snapshot.aiUsage;
  const saved=gradeDrafts.get(s.id) || {};
  return `<article class="panel teacher-submission"><div class="submission-person"><div><span class="section-kicker">学生最终提交</span><h2>${e(s.student.displayName)}</h2><p>${e(s.student.username)} · ${formatDate(s.submittedAt)}</p></div><span class="soft-badge">${s.grade?'已评阅':'待评阅'}</span></div><p class="record-reference">记录编号 ${e(s.id)}</p><div class="review-tabs-note">以下为本次提交的固定快照；学生后续草稿修改不会改变它。</div><h3>实验 ${snapshot.experimentId} · ${e(snapshot.title)}</h3>${aiReview(snapshot)}${snapshot.report?'<pre class="review-code">'+e(snapshot.report)+'</pre>':''}${submissionFigures(snapshot)}${snapshot.results?'<details><summary>查看计算数据</summary><pre class="review-code">'+e(JSON.stringify(snapshot.results,null,2))+'</pre></details>':''}${snapshot.answers.map(a=>`<details class="review-answer" open><summary><span>${a.taskId.toUpperCase()}</span>${e(a.title)}</summary>${a.code?'<pre class="review-code"><code>'+e(a.code)+'</code></pre>':''}<h4>${snapshot.experimentId===4?'学生作答':'学生观察'}</h4><p class="teacher-feedback">${e(a.observation || (snapshot.experimentId===4?'请查看报告正文中的随堂判断。':'未填写观察'))}</p></details>`).join('')}</article><section class="panel teacher-marking"><span class="section-kicker">教师评阅</span><h2>${s.grade?'已发布的评阅':'给思考一个回应'}</h2>${s.grade ? `${aiChoice(snapshot,saved,s.grade)}<strong class="grade-score">${s.grade.score}<small> / 100</small></strong><p class="teacher-feedback">${e(s.grade.feedback)}</p><p>发布于 ${formatDate(s.grade.gradedAt)}。最终成绩已锁定。</p>${stepsTable(s.grade.steps)}${syncView()}` : `<form id="grade-form">${aiChoice(snapshot,saved)}${snapshot.aiReview?.flags.length?'<label class="aid-alert"><input type="checkbox" required name="reviewAI"> 我已核对 AI 使用记录及声明差异</label>':''}<div class="grade-score-field"><label>实验总分（0–100）<input name="score" type="number" min="0" max="100" step="1" value="${e(String(saved.score ?? ''))}" required></label><button class="btn btn-secondary" type="button" data-action="fill-step-scores">按总分为各步骤填入相同分数</button></div><p class="teacher-small">总分与各步骤均由教师确认。步骤采用独立百分制，列表中的用时由服务器记录。</p>${stepsTable(saved.steps)}<label>教师反馈<textarea name="feedback" rows="5" maxlength="5000" placeholder="指出建模、代码和结论中的优点，以及可以改进的地方。" required>${e(saved.feedback || '')}</textarea></label><label class="final-confirm"><input name="confirmFinal" type="checkbox" required>我已核对最终成绩和每一步评分，确认发布给学生并回传 iLAB。发布后将锁定；iLAB 已完成记录不支持修改。</label><button class="btn btn-primary" type="submit" ${busy?'disabled':''}>${busy?'正在保存与回传…':'发布最终成绩并回传 iLAB'}</button><p class="teacher-small">先保存教师评阅，再依次回传成绩、实验报告。网络失败不会丢失已保存的评阅。</p></form>`}</section>`;
}
function stepsTable(marked) {
  return `<div class="teacher-table-scroll"><table class="teacher-table"><thead><tr><th>学习步骤</th><th>记录用时</th><th>评分 / 100</th></tr></thead><tbody>${selected.snapshot.learningSteps.map(step=>`<tr><td>${e(step.title)}<small>访问 ${step.visits} 次</small></td><td>${step.timeUsed} 秒</td><td>${selected.grade ? e(String(marked.find(s=>s.id===step.id)?.score ?? '')) : `<input class="step-score" aria-label="${e(step.title)}评分" data-step="${e(step.id)}" type="number" min="0" max="100" step="1" value="${e(String(marked?.find(s=>s.id===step.id)?.score ?? ''))}" required>`}</td></tr>`).join('')}</tbody></table></div>`;
}
function syncView() {
  const sync=selected.sync;
  return `<div class="teacher-sync ${sync.state==='synced'?'complete':''}"><h3>${e(labels[sync.state] || sync.state)}</h3>${sync.message?`<p>${e(sync.message)}</p>`:''}<p>成绩回执：${e(sync.resultReceipt || '尚未确认')}<br>报告回执：${e(sync.reportReceipt || '尚未确认')}</p>${sync.state!=='synced' && sync.state!=='conflict' ? `<button class="btn btn-primary" data-action="sync" ${busy?'disabled':''}>${busy?'正在核对与回传…':'核对平台并重试回传'}</button>`:''}<button class="btn btn-secondary" data-action="download-report">下载评阅报告（TXT）</button>${selected.snapshot.figures?.length?'<button class="btn btn-secondary" data-action="download-illustrated">下载图文评阅报告</button>':''}</div>`;
}
function auditView() {
  if (!audit) return '<div class="panel detail-empty">正在读取记录…</div>';
  const tables=[['登录记录',['时间','账号','方式'],audit.logins.map(r=>[formatDate(r.at),r.display_name+' / '+r.username,r.method])],['交互记录',['时间','账号','事件','步骤'],audit.activity.map(r=>[formatDate(r.at),r.username,r.kind,r.step_id||'—'])],['提交与评阅历史',['时间','教师 / 学生','操作','记录'],audit.changes.map(r=>[formatDate(r.at),r.username,r.action,r.subject_id])]];
  return `<div class="teacher-heading"><div><p class="eyebrow">LEARNING RECORDS</p><h1>学习与评阅，有迹可循。</h1><p>按时间倒序显示登录、交互及成绩发布 / 回传记录，每类每页最多 100 条。</p></div><button class="btn btn-secondary" data-action="audit">刷新记录</button></div>${tables.map(([title,columns,rows])=>`<section class="panel audit-panel"><h2>${title}</h2><div class="teacher-table-scroll"><table class="teacher-table"><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(cell=>`<td>${e(cell)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${columns.length}">本页无记录</td></tr>`}</tbody></table></div></section>`).join('')}<div class="teacher-pagination"><span>记录第 ${auditPage} 页</span><button class="btn btn-secondary" data-action="audit-previous" ${auditPage<=1?'disabled':''}>上一页记录</button><button class="btn btn-secondary" data-action="audit-next" ${auditPage*100>=audit.pagination.total?'disabled':''}>下一页记录</button></div>`;
}
function passwordView() {
  const first=Boolean(setupCode);
  return header() + '<main id="teacher-main" class="teacher-login"><section><p class="eyebrow">ACCOUNT SECURITY</p><h1>'+ (first?'设置教师密码':'修改密码') +'</h1><p>'+ (first?'此链接仅供首次设置，生成后 10 分钟内有效。':'保存后所有设备均须重新登录。请先保存未完成的评阅。') +'</p></section>'+
    '<form class="panel" id="password-form">'+
    (first?'<label>教师账号<input name="username" value="yuee" readonly autocomplete="username"></label>':'')+
    '<label>'+ (first?'初始密码':'当前密码') +'<input type="password" autocomplete="current-password" name="password" required maxlength="512"></label>'+
    '<label>新密码<input type="password" autocomplete="new-password" name="next" required minlength="12" maxlength="128" placeholder="至少 12 位"></label>'+
    '<label>确认新密码<input type="password" autocomplete="new-password" name="repeat" required minlength="12" maxlength="128"></label>'+
    '<button class="btn btn-primary" type="submit">保存并重新登录</button> <button class="btn btn-quiet" type="button" data-action="cancel-password">取消</button><p role="alert" id="password-error"></p></form></main>';
}
// Refresh only the status strip so grading drafts and focus survive each poll.
let seatData=null, seatError=false, seatTimer, seatRequest, nextSeatCheck=0;
function seatStrip(){
  return '<section id="seat-strip" aria-label="五项实验实时席位"></section>';
}
function paintSeats(){
  const strip=document.getElementById('seat-strip');
  if(!strip)return;
  const time=seatData?new Date(seatData.measuredAt).toLocaleTimeString('zh-CN',{hour12:false}):'';
  const active=seatData?.active??'—', waiting=seatData?.waiting??'—';
  strip.innerHTML='<div class="seat-count"><span>实验中</span><strong>'+active+'</strong>'+(seatData?' / '+seatData.limit+' 人':'')+'</div>'+
    (seatData?'<progress aria-label="实验席位使用情况" max="'+seatData.limit+'" value="'+active+'"></progress>':'')+
    '<div class="seat-count"><span>排队等候</span><strong>'+waiting+'</strong> 人</div>'+
    '<small>'+(seatError?'更新失败 · '+(time?'上次成功 '+time:'正在重试'):time?'五项实验合计 · '+time+' 更新 · 每 15 秒刷新':'正在获取实验席位…')+'</small>';
  strip.classList.toggle('seat-stale',seatError);
}
function watchSeats(immediate=false){
  clearTimeout(seatTimer);
  if(!teacher||changing||setupCode||document.hidden){
    seatRequest?.abort();
    seatRequest=null;
    if(!teacher){seatData=null;seatError=false;nextSeatCheck=0}
    return;
  }
  paintSeats();
  if(seatRequest)return;
  if(!immediate && nextSeatCheck>Date.now()){
    seatTimer=setTimeout(()=>watchSeats(true),nextSeatCheck-Date.now());
    return;
  }
  const controller=seatRequest=new AbortController();
  api('/api/teacher/seats',undefined,false,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]))
    .then(result=>{if(!controller.signal.aborted){seatData=result;seatError=false}})
    .catch(()=>{if(!controller.signal.aborted)seatError=true})
    .finally(()=>{
      if(seatRequest!==controller)return;
      seatRequest=null;
      nextSeatCheck=Date.now()+15000;
      paintSeats();
      seatTimer=setTimeout(()=>watchSeats(true),15000);
    });
}
document.addEventListener('visibilitychange',()=>watchSeats(true));
function render() {
  if ((changing && teacher) || setupCode) { root.innerHTML=passwordView(); watchSeats(); return; }
  root.innerHTML=!teacher ? loginView() : `${header()}<div class="teacher-navigation"><button class="${view==='queue'?'active':''}" data-action="queue">作品评阅</button><button class="${view==='audit'?'active':''}" data-action="audit">登录与操作记录</button><button class="${view==='visits'?'active':''}" data-action="visits">访问统计</button><button class="${view==='ai'?'active':''}" data-action="ai">AI 使用统计</button><button class="${view==='resources'?'active':''}" data-action="resources">系统资源监控</button><a href="../" target="_blank" rel="noopener">打开学生实验 ↗</a></div><main id="teacher-main" class="teacher-main">${seatStrip()}${view==='ai'?aiStats(aiData.stats,aiData.recent):view==='queue'?queueView():view==='visits'?visitorView(metrics,range):view==='resources'?resourcesView(metrics):auditView()}</main>`;
  watchSeats();
}
function rememberForm() {
  const form=document.querySelector('#grade-form'); if (!form || !selected) return;
  gradeDrafts.set(selected.id,{aiSource:form.elements.aiSource.value,score:form.elements.score.value,feedback:form.elements.feedback.value,steps:[...form.querySelectorAll('[data-step]')].map(el=>({id:el.dataset.step,score:el.value}))});
}
let navigationVersion=0, queueVersion=0, detailVersion=0, loadingQueue=false, queueError=false;
async function loadQueue() {
  const version=++queueVersion, id=selected?.id;
  ++detailVersion;
  loadingQueue=true;queueError=false;
  selected=null;
  submissions=[];
  render();
  try {
    const data=await api(`/api/teacher/submissions?page=${page}&limit=25&search=${encodeURIComponent(search)}&status=${encodeURIComponent(filter)}`);
    if(version!==queueVersion || !teacher)return;
    submissions=data.submissions;
    total=data.pagination.total;
    const lastPage=Math.max(1,Math.ceil(total/25));
    if(page>lastPage){page=lastPage;return loadQueue();}
  } catch(error) {
    if(version!==queueVersion)return;
    queueError=true;
    throw error;
  } finally {
    if(version===queueVersion){loadingQueue=false;render();}
  }
  if(submissions.some(row=>row.id===id))await loadSelected(id);
}
async function loadSelected(id) {
  if(loadingQueue || !submissions.some(row=>row.id===id))return;
  const version=++detailVersion;
  selected=null;
  render();
  const {submission}=await api('/api/teacher/submissions/'+id);
  if(version!==detailVersion || !teacher || submission.id!==id)return;
  selected=submission;
  render();
}
async function syncSelected() { busy=true; render(); try { selected=(await api(`/api/teacher/submissions/${selected.id}/sync`,{})).submission; message(labels[selected.sync.state] || selected.sync.state); } finally { busy=false; await loadQueue(); } }
document.addEventListener('input',event=>{
  const form=event.target.form;
  if(form?.id==='grade-form' && event.target!==form.elements.confirmFinal)form.elements.confirmFinal.checked=false;
  if(event.target.name==='aiSource'&&form?.elements.reviewAI)form.elements.reviewAI.checked=false;
  rememberForm();
});
document.addEventListener('submit',async event=>{
  event.preventDefault(); const form=event.target;
  try {
    if (form.id==='password-form') {
      const fields=form.elements, button=form.querySelector('[type=submit]');
      if (button.disabled) return;
      button.disabled=true;
      try {
        if (fields.next.value!==fields.repeat.value) throw Error('两次输入的新密码不一致。');
        await api(setupCode?'/api/teacher/setup':'/api/teacher/password',{
          ...(setupCode?{username:fields.username.value,code:setupCode}:{}),
          password:fields.password.value,newPassword:fields.next.value
        });
        setupCode=null; changing=false; sessionStorage.removeItem(sessionKey);
        teacher=null; view='queue'; metrics=null; selected=null; submissions=[]; audit=null; gradeDrafts.clear();
        render(); message('密码已保存，请使用新密码登录。');
      } catch(error) { form.querySelector('#password-error').textContent=error.message; }
      finally { button.disabled=false; }
      return;
    }
    if (form.id==='login-form') { const result=await api('/api/teacher/login',{username:form.elements.username.value.trim(),password:form.elements.password.value}); if(!result.teacher || !result.sessionToken) throw new Error('未获得教师身份。'); sessionStorage.setItem(sessionKey,result.sessionToken); teacher=result.teacher; await loadQueue(); }
    if (form.id==='search-form' && !busy) { rememberForm(); search=form.elements.search.value; filter=form.elements.filter.value; page=1; await loadQueue(); }
    if (form.id==='grade-form' && !busy && selected && !selected.grade && form===document.querySelector('#grade-form') && submissions.some(row=>row.id===selected.id)) {
      rememberForm(); const grade={aiSource:form.elements.aiSource.value,reviewAI:form.elements.reviewAI?.checked===true,score:Number(form.elements.score.value),feedback:form.elements.feedback.value,confirmFinal:form.elements.confirmFinal.checked,steps:[...form.querySelectorAll('[data-step]')].map(el=>({id:el.dataset.step,score:Number(el.value)}))};
      busy=true; render();
      const id=selected.id;
      try {
        selected={...selected,...(await api(`/api/teacher/submissions/${id}/grade`,grade)).submission};
        gradeDrafts.delete(id);
      } catch(error) {
        if(!teacher || (error.status>=400 && error.status<500 && ![408,409].includes(error.status)))throw error;
        // A lost response can follow a committed grade. Only read back this submission.
        try {
          const {submission}=await api('/api/teacher/submissions/'+id);
          if(submission?.id!==id)throw Error();
          selected=submission;
        } catch {
          selected=null;
          throw Error('暂时无法核实成绩是否已发布。请恢复连接后重新打开该报告核对。');
        }
        if(!selected.grade)throw Error('暂未查到已发布的成绩，请核对评分草稿后再操作。');
        gradeDrafts.delete(id);
        if(filter==='awaiting-review'){
          const verified=selected;
          await loadQueue();
          if(teacher)selected=verified;
        }else submissions=submissions.map(row=>row.id===id?selected:row);
        message('已从服务器核实成绩已发布。请核对评分及回传状态。');
        return;
      } finally { busy=false; render(); }
      await syncSelected();
    }
  } catch(error) { message(error.message); }
});
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-action]'); if(!el) return;
  try {
    const action=el.dataset.action;
    if(busy)return;
    const navigation=['ai','queue','audit','audit-next','audit-previous','visits','resources','reload-metrics','logout','select','refresh','previous','next','change-password'].includes(action)?++navigationVersion:navigationVersion;
    if(action==='change-password' && teacher && !busy) {rememberForm(); changing=true; render();}
    if(action==='cancel-password') {changing=false; setupCode=null; render();}
    if(action==='logout') { ++queueVersion; ++detailVersion; loadingQueue=false; await api('/api/logout',{}); sessionStorage.removeItem(sessionKey); teacher=null; view='queue'; metrics=null; selected=null; gradeDrafts.clear(); render(); }
    if(action==='select' && !busy) { rememberForm(); await loadSelected(el.dataset.id); }
    if(action==='refresh') { rememberForm(); await loadQueue(); }
    if(action==='previous' || action==='next') { rememberForm(); page+=action==='next'?1:-1; await loadQueue(); }
    if(action==='range' && metrics){range=Number(el.dataset.days);render();}
    if(['visits','resources','reload-metrics'].includes(action)){
      rememberForm();
      const response=await api('/api/teacher/metrics');
      if(!teacher||navigation!==navigationVersion)return;
      metrics=response;
      if(action!=='reload-metrics')view=action;
      render();
    }
    if(action==='ai'){
      rememberForm();
      const response=await api('/api/teacher/ai');
      if(teacher&&navigation===navigationVersion){aiData=response;view='ai';render()}
    }
    if(action==='queue') { view='queue'; await loadQueue(); }
    if(action==='audit' || action==='audit-next' || action==='audit-previous') {
      rememberForm();
      const next=Math.max(1,auditPage+(action==='audit-next'?1:action==='audit-previous'?-1:0));
      const data=await api('/api/teacher/audit?page='+next);
      if(!teacher||navigation!==navigationVersion)return;
      auditPage=next; audit=data; view='audit'; render();
    }
    if(action==='fill-step-scores') { const value=document.querySelector('#grade-form').elements.score.value; if(value==='' || !Number.isInteger(Number(value)) || Number(value)<0 || Number(value)>100) throw new Error('请先填写有效总分。'); document.querySelectorAll('[data-step]').forEach(input=>input.value=value); document.querySelector('#grade-form').elements.confirmFinal.checked=false; rememberForm(); }
    if(action==='sync' && !busy) await syncSelected();
    if(action==='download-report'||action==='download-illustrated'){
      const {id,snapshot}=selected;
      const text=await api('/api/teacher/submissions/'+id+'/report',undefined,true);
      if(action==='download-illustrated')downloadFile(id+'-图文评阅报告.html',illustratedReview(snapshot,text),'text/html;charset=utf-8');
      else downloadFile(id+'-评阅报告.txt',text);
    }
  } catch(error) { message(error.message); }
});
try { config=await loadConfig();
  if (config.mode === 'prototype' && location.origin === 'https://yuee2026-beep.github.io') {
    config = { ...config, mode:'connected', environment:'pending', ilab:{ ...config.ilab, enabled:true, backendBaseUrl:'https://math-lab-14447.mojing-math-lab.workers.dev' } };
  }
  if(!setupCode && integrationReady(config) && token()) { const result=await api('/api/session'); teacher=result.teacher; } render(); if(teacher) await loadQueue(); }
catch(error) { render(); message(error.message); }
