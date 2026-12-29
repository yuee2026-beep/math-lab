import {lab2, bind2, record2, backup2} from './lab2.js';
import { optics, bindOptics, opticsRecord, backup4 } from './lab4.js';
import {trackVisits} from './visits.js';
import {sendVisit} from './integration.js?v=login2';
let visits, loginFailure = '';
import { POPULATION, YEARS, STAGE_IDS, STAGES, NAV_STEPS, EXTENSIONS, LEARNING_STEPS, COMMON_SETUP } from './content.js';
import { icon, heroArt, experimentArt, populationChart, referenceChart, formulaBlock } from './visuals.js';
import { createDraft, validateScenarios, normaliseDraft, savedCount, isModified, saveStage, recordStep, makeSnapshot } from './draft.js';
import { openDraftStorage } from './storage.js';
import { DEFAULT_CONFIG, loadConfig, integrationReady, readPortalCallback, authenticateTicket, submitSnapshot, restoreSession, logout, clearSession, sendActivity, listSubmissions, getSubmission, retrySync } from './integration.js?v=login2';
import { escapeHTML as e, formatDate, downloadFile, highlightMatlab, submissionFigures } from './utils.js';
import { createReport, exportCode } from './report.js';

let draft = createDraft(), config = DEFAULT_CONFIG, storage = null, identity = null;
let storageState = 'ready', route = '/home', mobileOpen = false, selectedData = 22, connectData = false;
let rangeFrom = 0, rangeTo = 22, difference = 'middle', pendingSnapshot = null, submitting = false;
let storageKey = 'guest:experiment-1', saveTimer, toastTimer, modalReturnFocus, activeLearningStep = null;
let writes = Promise.resolve();
let progressWrites = Promise.resolve(), progressError = '', progressCount = 0, remoteSubmissions = [], remoteLoading = false;
const panels = {};
const invalidCode = new Map();
let countError = '', scenarioError = '', invalidCount = null, invalidScenarios = null;
function draftForDownload() {
  if (!invalidCode.size) return draft;
  const copy=structuredClone(draft);
  for(const [id,code] of invalidCode) Object.assign(copy.stages[id],{code,savedAt:null});
  return copy;
}
function checkInputs() {
  if (invalidCode.size) throw new Error('请重新输入任务 '+[...invalidCode.keys()].join('、').toUpperCase()+' 的代码，每题最多 200,000 个字符。');
  if (countError || scenarioError) throw new Error(countError || scenarioError);
}
function resetAttemptState() {
  countError = scenarioError = progressError = '';
  invalidCount = invalidScenarios = null;
  invalidCode.clear();
  pendingSnapshot = activeLearningStep = null;
  progressCount = 0;
}
const root = document.querySelector('#app');

// Same-tab navigation keeps the platform session and per-student draft keys.
const entry = Number(document.body?.dataset?.experiment || 0);
const labNames = ['','一','二','三','四','五'];
function link(path) {
  const n = Number(/^\/experiment\/([1-5])\//.exec(path)?.[1]);
  if (!n) return entry && !document.body?.dataset?.offline ? './index.html#'+path : '#'+path;
  if (n === entry) return '#'+path;
  const file = globalThis.courseAPI ? './lab'+n+'.html' : './实验'+labNames[n]+'.html';
  return file + ([3,5].includes(n) ? '' : '#'+path);
}
function stagePath(id) { return `/experiment/1/${id}`; }
function currentStep() { return route.split('/')[3] || 'intro'; }
function button(text, action, extra = '', kind = 'secondary', iconName) {
  return `<button class="btn btn-${kind}" data-action="${action}" ${extra}>${iconName ? icon(iconName,17) : ''}${text}</button>`;
}
function toast(message) {
  const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 4000);
}
function updateSaveState() {
  const labels = { ready:'草稿保存在此设备', saving:'正在保存…', saved:'已保存到此设备', error:'保存失败 · 请下载备份', unavailable:'仅临时保存 · 请下载备份' };
  document.querySelectorAll('[data-save-state]').forEach(el => { el.textContent = invalidCode.size ? '超长代码未保存，请先下载备份' : labels[storageState]; el.dataset.state = storageState; });
  document.querySelectorAll('[data-save-time]').forEach(el => { el.textContent = draft.updatedAt ? `最近保存 ${formatDate(draft.updatedAt)}` : '访客可在本机练习'; });
}
function markEvent(type, stage) {
  draft.events.push({ type, stage, at: Date.now() });
  if (draft.events.length > 600) draft.events.shift();
}
function finishLearningStep() { if (activeLearningStep && draft.steps[activeLearningStep]) draft.steps[activeLearningStep].endTime = Date.now(); }
let pendingActions=[], actionTimer;
function queueProgress(kind, stepId) {
  if(kind==='hint'||kind==='save')visits?.mark(kind);
  if (!identity || !integrationReady(config) || draft.receipt) return;
  const attemptId = draft.attemptId;
  clearTimeout(actionTimer);
  if(kind==='hint'||kind==='save'){
    pendingActions.push({kind,stepId});
    if(pendingActions.length<8){
      actionTimer=setTimeout(()=>queueProgress('batch'),5000);
      return;
    }
    kind='batch';
  }
  const actions=pendingActions.splice(0);
  progressWrites = progressWrites.catch(() => {}).then(async () => {
    const result = await sendActivity(config, attemptId, kind, stepId, actions);
    progressError = ''; progressCount = result.progress;
    document.querySelectorAll('[data-progress-count]').forEach(el => el.textContent = `${progressCount} / 至少 10`);
    document.querySelectorAll('[data-progress-message]').forEach(el => el.textContent = '过程记录已连接');
  }).catch(error => { progressError = error.message; document.querySelectorAll('[data-progress-message]').forEach(el => el.textContent = `过程记录未同步：${error.message}`); });
}
function beginLearningStep(id) { finishLearningStep(); recordStep(draft,id); activeLearningStep = id; queueProgress('start', id); }
async function refreshRemoteRecords() {
  if (!identity || remoteLoading) return;
  const student=identity;
  remoteLoading = true;
  remoteError=false;
  if(route==='/records')render();
  try {
    const rows=await listSubmissions(config);
    if(identity===student)remoteSubmissions=rows;
  } catch (error) {
    if(identity===student){remoteError=true;toast(error.message);}
  } finally {
    if(identity===student){remoteLoading=false;if(route==='/records')render();}
  }
}
let remoteError=false;
function connectedPanel() {
  if (loginFailure && !identity) return `<div class="connection-banner" role="alert" style="background:#fff5df;color:#793e13;border-color:#eed1a3"><div><strong>iLAB 身份验证未完成</strong> <span>${e(loginFailure)}</span></div><span>当前仅在本机保存，无法提交。请从项目页重新开始实验，获取新票据。</span><a class="btn btn-secondary" href="https://www.ilab-x.com/details/page?id=14447" rel="noreferrer">返回 iLAB 项目页</a></div>`;

  if (document.body?.dataset?.offline) return '<div class="connection-banner"><span>独立练习 · 草稿保存在本机。提交报告和查看批阅请从教学平台登录。</span></div>';
  if (!integrationReady(config)) return '<div class="connection-banner"><span>体验模式 · 仅在本机保存，无法提交成绩</span><a class="btn btn-quiet" href="./teacher/" target="_blank" rel="noopener">教师工作台</a></div>';
  return `<div class="connection-banner"><span>${config.environment === 'mock' ? '本机模拟联调 · 不会上传真实 iLAB' : config.environment === 'sandbox' ? '官方沙箱联调 · 测试数据' : 'iLAB 正式课程'}${identity ? ` · ${e(identity.displayName)}` : ' · 请从 iLAB 进入'}</span><span data-progress-message>${identity ? e(progressError || '过程记录已连接') : ''}</span><div>${config.environment === 'mock' && !identity ? '<button class="btn btn-quiet" data-action="demo-login" data-user="student_a">登录演示学生甲</button><button class="btn btn-quiet" data-action="demo-login" data-user="student_b">登录演示学生乙</button>' : ''}${identity ? '<button class="btn btn-quiet" data-action="logout">退出登录</button>' : ''}<a class="btn btn-quiet" href="./teacher/" target="_blank" rel="noopener">教师工作台</a></div></div>`;
}
function aiDisclosure() {
  const ai = draft.aiUsage;
  return `<section class="panel ai-declaration"><h3>本次实验的 AI 使用声明</h3><p>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。</p><p>请如实记录本次实验中使用的 AI。网站的教学提示和参考图不计作 AI 调用；本网站自身没有调用 AI 模型。</p><label>AI 使用次数<input data-ai="ai_call_count" type="number" min="0" max="1000000" value="${e(invalidCount ?? ai.ai_call_count)}" /></label>${ai.ai_call_count > 0 ? `${ai.ai_models_used.map((m,i) => `<div class="ai-model-row"><label>模型名称<input data-ai-model="model" data-index="${i}" value="${e(m.model)}" maxlength="100" /></label><label>版本<input data-ai-model="version" data-index="${i}" value="${e(m.version)}" maxlength="100" /></label><label>部署方式<select data-ai-model="deployment" data-index="${i}">${['公有云服务','私有化部署','混合服务','本地运行'].map(v=>`<option ${v === m.deployment ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>提供方（选填）<input data-ai-model="provider" data-index="${i}" value="${e(m.provider || '')}" maxlength="100" /></label>${ai.ai_models_used.length>1?`<button type="button" class="btn btn-quiet" data-action="remove-ai-model" data-index="${i}" aria-label="删除第 ${i+1} 个模型">删除模型</button>`:''}</div>`).join('')}<button class="btn btn-quiet" data-action="add-ai-model">添加使用过的模型</button><label>使用场景（最多 12 行，每行最多 200 字）<textarea data-ai="ai_usage_scenarios">${e(invalidScenarios ?? ai.ai_usage_scenarios.join('\n'))}</textarea></label>` : '<p class="muted">次数为 0 表示本次实验未使用 AI。</p>'}<label>补充说明（选填）<textarea data-ai="ai_remark" maxlength="500">${e(ai.ai_remark)}</textarea></label><label class="ai-confirm"><input id="ai-confirmed" data-ai="confirmed" type="checkbox" ${ai.confirmed ? 'checked' : ''} />我确认上述声明真实，并同意将此声明随实验结果提交。</label>${identity ? `<p>服务器记录的学习环节：<strong data-progress-count>${progressCount} / 至少 10</strong>。登录后完成各模型的理解、编程及汇总环节即可积累真实记录。</p>` : ''}</section>`;
}
const syncLabel = state => ({ 'awaiting-review':'待教师评阅', queued:'等待回传', synced:config.environment==='mock'?'本机模拟回执已收到，未上传真实平台':'iLAB 结果与报告均已接收', 'needs-login':'需要从 iLAB 重新进入后回传', unknown:'iLAB 接收状态待核对', conflict:'平台记录冲突，请联系教师', failed:'回传未完成', 'sending-result':'正在回传成绩', 'sending-report':'正在回传报告' }[state] || state);
function remoteRecordsView() {
  if (!identity) return '';
  return `<section class="remote-records"><div class="section-heading"><h2>已提交的实验与教师反馈</h2><button class="btn btn-secondary" data-action="refresh-records">刷新批阅结果</button></div>${remoteLoading ? '<p>正在读取记录…</p>' : !remoteSubmissions.length ? (remoteError?'<p role="alert">提交记录加载失败，请恢复连接后刷新批阅结果。</p>':'<p>尚无正式提交记录。</p>') : (remoteError?'<p role="alert">刷新失败，以下仅显示上次读取的记录。请恢复连接后重试。</p>':'')+remoteSubmissions.map(s=>`<article class="panel remote-record"><span class="soft-badge">${s.grade ? '已评阅' : '待评阅'}</span><h3>${e(s.title || "人口预测：微分方程模型")}</h3><p>${formatDate(s.submittedAt)} · 回执 ${e(s.id)}</p>${s.grade ? `<strong class="grade-score">${s.grade.score}<small> / 100</small></strong><p class="teacher-feedback">${e(s.grade.feedback)}</p>` : '<p>教师正在等待评阅，成绩暂未产生。</p>'}<p>${e(syncLabel(s.sync.state))}</p>${s.sync.message ? `<p>${e(s.sync.message)}</p>` : ''}<button class="btn btn-secondary" data-action="view-submission" data-id="${e(s.id)}">查看提交内容</button>${s.grade && s.sync.state !== 'synced' && s.sync.state !== 'conflict' ? `<button class="btn btn-quiet" data-action="retry-sync" data-id="${e(s.id)}">核对并重试 iLAB 回传</button>` : ''}</article>`).join('')}<button class="btn btn-quiet" data-action="new-attempt">新建实验一记录</button><p class="muted">其他实验请返回对应实验页面新建记录。</p></section>`;
}
function scheduleSave() {
  draft.updatedAt = Date.now(); storageState = storage ? 'saving' : 'unavailable'; updateSaveState();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => persistNow().catch(() => {}), 280);
}
async function persistNow() {
  clearTimeout(saveTimer);
  finishLearningStep();
  if (!storage) { storageState = 'unavailable'; updateSaveState(); return false; }
  const snapshot = structuredClone(draft), key = storageKey;
  storageState = 'saving'; updateSaveState();
  const next = writes.catch(() => {}).then(() => storage.put(snapshot, key));
  writes = next;
  try { await next; storageState = 'saved'; updateSaveState(); return true; }
  catch (error) { storageState = 'error'; updateSaveState(); throw error; }
}

function sidebar() {
  const experiment = Number(route.split('/')[2]);
  return `<aside class="sidebar ${mobileOpen ? 'is-open' : ''}" aria-label="主要导航">
    <a class="brand" href="${link('/home')}" aria-label="人工智能辅助工程建模与优化设计虚拟仿真实验系统首页"><span class="brand-mark">ƒ</span><span><strong>工程建模与优化实验室</strong><small>虚拟仿真实验系统</small></span></a>
    <div class="sidebar-section-label">学习工作区</div>
    <nav class="primary-nav"><a href="${link('/home')}" class="nav-item ${route === '/home' ? 'active' : ''}" ${route === '/home' ? 'aria-current="page"' : ''}>${icon('grid')}<span>实验总览</span></a><a href="${link('/records')}" class="nav-item ${route === '/records' ? 'active' : ''}" ${route === '/records' ? 'aria-current="page"' : ''}>${icon('clock')}<span>学习记录</span>${savedCount(draft) ? '<span class="tiny-count">1</span>' : ''}</a></nav>
    <div class="sidebar-section-label course-label">课程实验<span>05</span></div>
    <nav class="course-nav">${[1,2,3,4,5].map(n=>`<a href="${link(`/experiment/${n}/intro`)}" class="course-nav-item ${experiment === n ? 'selected' : ''}" ${experiment === n ? 'aria-current="page"' : ''}><span class="course-number">0${n}</span><span>实验${['','一','二','三','四','五'][n]}${n === 1 ? '<small>微分方程模型</small>' : n===2 ? '<small>梯度下降</small>' : n===4 ? '<small>光栅优化</small>' : (n===3?'<small>有限差分</small>':'<small>光栅工程优化</small>')}</span><span class="nav-live-dot"></span></a>`).join('')}</nav>
    <div class="sidebar-bottom"><div class="storage-note">${icon('shield',19)}<div><strong data-save-state>草稿保存在此设备</strong><small data-save-time>访客可在本机练习</small></div></div><button class="sidebar-guide" data-action="guide">${icon('book',17)}使用指南${icon('external',14)}</button><div class="sidebar-footer"><span class="status-dot"></span> 工程建模与优化设计</div></div>
  </aside>${mobileOpen ? '<button class="nav-scrim" data-action="close-nav" aria-label="收起导航"></button>' : ''}`;
}
function shell(content) {
  const label = route === '/home' ? '实验总览' : route === '/records' ? '学习记录' : `实验${['','一','二','三','四','五'][Number(route.split('/')[2])] || '一'}`;
  return `${sidebar()}<div class="app-body"><header class="topbar"><div class="topbar-left"><button class="icon-btn mobile-menu" data-action="toggle-nav" aria-label="打开导航">${icon('menu')}</button><span class="topbar-root">课程空间</span>${icon('chevron',13)}<span>${label}</span></div><div class="topbar-actions"><span class="preview-badge"><span></span>${identity ? e(identity.displayName) : loginFailure ? '验证未完成' : '本地预览'}</span><button class="topbar-backup" data-action="backup">${icon('download',16)}<span>草稿备份</span></button><span class="avatar" aria-label="${identity ? '已验证学习者' : loginFailure ? '登录未完成' : '访客预览'}">${identity ? e(identity.displayName.slice(0,1)) : loginFailure ? '!' : '访'}</span></div></header><main id="main-content" tabindex="-1">${route.startsWith('/experiment/4/')?'':connectedPanel()}${content}</main><footer class="page-footer"><span>人工智能辅助工程建模与优化设计虚拟仿真实验系统</span><span>访问统计仅保留 30 天浏览摘要，支持浏览器请勿跟踪设置。</span></footer></div><input type="file" id="draft-import" accept=".json,application/json" hidden/><input type="file" id="code-import" accept=".m,.txt,text/plain" hidden/>`;
}
function homeView() {
  const count = savedCount(draft), hasDraft = draft.updatedAt;
  return `<div class="home page-enter"><div class="page-heading"><div><p class="eyebrow">ENGINEERING MODELING AND OPTIMIZATION</p><h1 class="system-name"><span>人工智能辅助工程建模与优化设计</span><span>虚拟仿真实验系统</span></h1><p class="page-description">通过五项实验，学习建立数学模型、验证数值解并优化工程设计。</p></div></div>
    <section class="hero"><div class="hero-copy"><span class="hero-tag"><span></span>实验一 · 微分方程模型</span><h2>人口增长与预测</h2><p>根据人口统计数据，在 MATLAB 中建立微分方程模型，比较不同增长率假设下的预测误差。</p><div class="hero-actions"><a class="btn btn-primary" href="${link(hasDraft ? draft.lastRoute : stagePath('intro'))}">${hasDraft ? '继续实验一' : '开始实验一'}${icon('arrow',18)}</a><button class="text-button" data-action="learning-path">查看实验流程 ${icon('chevron',15)}</button></div><div class="hero-meta"><span>${icon('graph',15)} 23 个真实观测点</span><span>${icon('code',15)} 4 个编程任务</span><span>${icon('save',15)} 自动保存草稿</span></div></div><div class="hero-visual">${heroArt()}<span class="hero-visual-caption">人口观测数据与模型拟合曲线</span></div></section>
    <div class="section-heading"><div><h2>实验目录</h2><p>选择实验，查看任务要求与操作步骤。</p></div><span class="section-count"><strong>05</strong> / 05 已开放</span></div>
    <div class="experiment-grid">${[1,2,3,4,5].map(n=>`<article class="experiment-card available"><div class="experiment-card-art art-${n}"><span class="art-index">EXPERIMENT 0${n}</span>${experimentArt(n)}<span class="card-status">已开放</span></div><div class="experiment-card-body"><span class="card-kicker">实验${['','一','二','三','四','五'][n]}</span><h3>${n===2 ? '梯度下降法' : n===4 ? '人工智能辅助光栅设计' : n === 1 ? '微分方程模型' : (n===3?'有限差分法求解二维静电场':'光栅逆向设计与工程优化')}</h3><p>${n===2 ? '分析步长与目标函数曲率对收敛速度的影响。' : n===4 ? '调节五个几何参数，探索两种偏振的衍射效率。' : n === 1 ? '以人口预测为例，探索连续变化的规律。' : (n===3?'从矩形金属槽到曲线电极，计算电势与电场，检验网格精度。':'比较优化算法，复核光谱与制造误差。')}</p><div class="card-details">${n===2 ? '<span>6 个环节</span><span>MATLAB</span>' : n===4 ? `<span>6 个环节</span><span>光通信 · AI 设计</span>` : n === 1 ? `<span>4 个编程任务</span><span>${count ? `已保存 ${count}/4` : '引导式学习'}</span>` : (n===3?'<span>7 个环节</span><span>数值计算</span>':'<span>6 个环节</span><span>RCWA</span>')}</div><a class="card-link" href="${link(`/experiment/${n}/intro`)}">${n === 1 && hasDraft ? '继续实验' : '进入实验'}${icon('arrow',17)}</a></div></article>`).join('')}</div>
    <section class="learning-path"><div class="learning-path-title"><span>${icon('spark',20)}</span><div><h2>实验流程</h2><p>从 iLAB 进入系统可提交实验报告并查看教师反馈。</p></div></div><div class="path-steps">${[['01','观察数据','明确变量与约束'],['02','理解模型','分析假设与方程'],['03','计算与验证','比较结果与预期'],['04','记录与提交','提交报告并查阅反馈']].map(([num,title,sub])=>`<div><span class="path-number">${num}</span><strong>${title}</strong><small>${sub}</small></div>`).join('')}</div></section>
    ${hasDraft ? `<div class="resume-note">${icon('save',18)}<span>实验进度已保存在此设备。${count ? `目前已保存 ${count} 个编程任务的答案。` : '可从上次保存的位置继续。'}</span><a href="${link(draft.lastRoute)}">继续学习 ${icon('arrow',15)}</a></div>` : ''}
  </div>`;
}

function courseHeader(step) {
  return `<div class="course-heading"><div><a class="back-link" href="${link('/home')}">${icon('back',15)}实验总览</a><div class="course-title-row"><span class="experiment-pill">实验一</span><span class="course-category">数学建模 · 微分方程</span></div><h1>人口预测：微分方程模型</h1><p>观察人口变化，根据观测数据检验模型假设。</p></div><div class="course-progress"><div class="progress-text"><span>编程任务</span><strong>${savedCount(draft)}<small> / 4 已保存</small></strong></div><div class="progress-track"><span style="width:${savedCount(draft)*25}%"></span></div><span class="progress-caption">按自己的节奏，完成每一步</span></div></div>
    <nav class="chapter-nav" aria-label="实验学习步骤">${NAV_STEPS.map(([id,title,num])=>`<a href="${link(stagePath(id))}" class="chapter ${step === id ? 'current' : ''} ${draft.stages[id]?.savedAt ? 'done' : ''}" ${step === id ? 'aria-current="step"' : ''}><span>${draft.stages[id]?.savedAt ? icon('check',12) : num}</span>${title}</a>`).join('')}</nav>`;
}
function stageNavigation(step) {
  const index = NAV_STEPS.findIndex(item=>item[0] === step);
  const previous = NAV_STEPS[index-1], next = NAV_STEPS[index+1];
  return `<div class="stage-navigation">${previous ? `<a class="back-link" href="${link(stagePath(previous[0]))}">${icon('back',16)}${previous[1]}</a>` : '<span></span>'}${next ? `<a class="next-step" href="${link(stagePath(next[0]))}"><span><small>下一步</small>${next[1]}</span>${icon('arrow',20)}</a>` : `<a class="next-step" href="${link('/home')}">回到实验总览 ${icon('arrow',20)}</a>`}</div>`;
}
function populationGuide() {
  const steps = [
    ['提出假设','增长受什么影响？','<path d="M9 18h6m-5 3h4M9 15c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8z" transform="translate(1 1) scale(.92)"/>'],
    ['建立模型','怎样写成方程？','<path d="M4 9h16M4 15h16"/><circle cx="8" cy="9" r="2" fill="white"/><circle cx="16" cy="15" r="2" fill="white"/>'],
    ['数值求解','算出预测值','<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M8 6h8M9 11h.2m5.6 0h.2M9 15h.2m5.6 0h.2M9 18h.2m5.6 0h.2"/>'],
    ['数据检验','对照实际人口','<path d="M3 3v17h18M6 16Q15 15 20 4"/><circle cx="8" cy="12" r="1"/><circle cx="15" cy="7" r="1"/>'],
    ['模型改进','修正原假设','<path d="M4 11a8 8 0 0 1 14-4l2 2m0-5v5h-5M20 13a8 8 0 0 1-14 4l-2-2m0 5v-5h5"/>']
  ];
  return `<section class="population-guide" aria-labelledby="population-heading">
  <style>
    .population-guide{container-type:inline-size}
    .population-guide .rate-box{display:flex;align-items:center;gap:20px;background:linear-gradient(110deg,#e6f4eb,#f4f8ed);border:1px solid #cee4d3;border-radius:13px;padding:18px 20px;margin:16px 0;color:#195945}
    .population-guide .rate-box math{font-size:30px;flex:none;padding:0 22px 0 6px;border-right:1px solid #b6d6c3}
    .population-guide .rate-box b{display:block;font-size:15px;font-weight:600}
    .population-guide .rate-box p{font-size:12px;line-height:1.8;margin:4px 0 0;color:#476658}
    .population-guide .guide-question{color:#185c48;line-height:1.7;margin:17px 0 6px;font-size:16px}
    .population-guide figcaption{font-size:14px;font-weight:600;color:#285e4c;margin:18px 0 12px}
    .population-guide figure{margin:0}
    .population-guide ol{display:grid;grid-template-columns:repeat(5,1fr);padding:0;list-style:none;margin:0}
    .population-guide li{position:relative;display:grid;justify-items:center;gap:5px;color:#285c49;font-size:13px}
    .population-guide li>svg{background:#e9f4eb;color:#287358;padding:10px;width:42px;height:42px;border-radius:50%;margin-bottom:3px}
    .population-guide li:last-child>svg{background:#fff0d7;color:#a86422}
    .population-guide li:not(:last-child):before,.population-guide li:not(:last-child):after{content:"";position:absolute;top:21px;left:calc(50% + 26px);right:calc(-50% + 26px);border-top:1.5px solid #83ad99}
    .population-guide li:not(:last-child):after{left:auto;width:6px;height:6px;top:18.5px;transform:rotate(45deg);border-right:1.5px solid #83ad99}
    .population-guide li small{color:#5b7466;font-size:11px}
    @container (max-width:470px){
      .population-guide .rate-box{gap:12px;padding:14px 12px}
      .population-guide .rate-box math{font-size:26px;padding:0 12px 0 0}
      .population-guide ol{grid-template-columns:1fr;gap:14px}
      .population-guide li{display:flex;gap:12px;align-items:center}
      .population-guide li>svg{width:34px;height:34px;padding:7px;margin:0}
      .population-guide li small{font-size:12px}
      .population-guide li:not(:last-child):before{left:17px;top:35px;right:auto;height:11px;border-left:1.5px solid #83ad99}
      .population-guide li:not(:last-child):after{left:14.5px;top:39px;right:auto;transform:rotate(135deg)}
    }
  </style>
  <h3 id="population-heading">用微分方程，描述连续的变化</h3>
  <p>人口增长、火箭升空、物体冷却，看似不同，却都可以从同一个问题入手。此刻的状态，怎样影响下一刻的变化？</p>
  <p>以人口增长为例。人口普查记录的是某一时刻的人口数量。为了预测两次普查之间的变化，我们把人口数量近似看作随时间连续变化的函数 <i>x</i>(<i>t</i>)。</p>
  <div class="rate-box">
    <math display="block" aria-label="人口数量 x 对时间 t 的导数"><mfrac><mrow><mi mathvariant="normal">d</mi><mi>x</mi></mrow><mrow><mi mathvariant="normal">d</mi><mi>t</mi></mrow></mfrac></math>
    <div><b>人口的瞬时变化率</b><p>它表示人口在时刻 <i>t</i> 增加或减少得有多快。本实验中，人口以百万人为单位，时间以 10 年为单位，因此变化率的单位是百万人／10 年。</p></div>
  </div>
  <p>如果能用当前人口数量和时间来描述人口变化率，就能把关于人口增长的假设写成一个<strong>微分方程</strong>。</p>
  <h4 class="guide-question">知道过去的人口数据，我们能否预测未来的人口数量？</h4>
  <p>你将用美国人口普查数据检验自己的预测。如果预测曲线逐渐偏离实际数据，回到最初的假设，想一想哪一条需要修改。</p>
  <figure><figcaption>人口预测的五个建模步骤</figcaption>
    <ol>${steps.map(([label,detail,path])=>`<li><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg><strong>${label}</strong><small>${detail}</small></li>`).join('')}</ol>
  </figure></section>`;
}

function introView() {
  return `<div class="intro-grid"><section class="panel intro-article"><div class="section-kicker">01 / 实验导览</div><h2>如果知道过去，<br>我们能预见未来吗？</h2><p class="intro-lead">1790 年，美国人口约为 3.9 百万。到 2010 年，这个数字变成了 308.7 百万。两百多年的变化背后，能否找到一个数学规律？</p><div class="timeline-facts"><div><small>1790 年</small><strong>3.9<span>百万</span></strong></div><span class="fact-connector"></span><div><small>1900 年</small><strong>76<span>百万</span></strong></div><span class="fact-connector"></span><div><small>2010 年</small><strong>308.7<span>百万</span></strong></div></div>${populationGuide()}<div class="thought-box">${icon('bulb',21)}<div><strong>带着这个问题开始</strong><p>“人口一直在增加”与“人口增长率一直在增加”，是同一件事吗？</p></div></div><a class="btn btn-primary" href="${link(stagePath('data'))}">开始观察数据 ${icon('arrow',18)}</a> <a class="btn btn-secondary" href="./lectures/lab1.pdf" target="_blank" rel="noopener">实验讲义（PDF）</a></section><aside class="intro-aside"><div class="panel objective-card"><span class="mini-icon">${icon('graph',21)}</span><h3>实验目标</h3><ol><li><span>01</span><div><strong>从数据理解问题</strong><p>认识人口变化与时间单位。</p></div></li><li><span>02</span><div><strong>建立微分方程模型</strong><p>理解常数增长率与时变增长率。</p></div></li><li><span>03</span><div><strong>编程验证模型</strong><p>编写 MATLAB，比较不同模型。</p></div></li></ol></div><div class="before-start"><span class="section-kicker">开始之前</span><h3>数据与编程任务</h3><p>试着请 AI 扮演一位人口学家，问你三个建模前需要弄清的问题。哪些问题能用手头的数据回答？</p><div>${icon('code',17)} 基础 MATLAB 数组与绘图</div><div>${icon('save',17)} 支持草稿导出与继续学习</div></div></aside></div>`;
}
function dataView() {
  const delta = POPULATION[rangeTo] - POPULATION[rangeFrom];
  return `<div class="stage-section-heading"><div><span class="section-kicker">02 / 观察人口数据</span><h2>让真实数据，成为起点。</h2><p>点击图中的观测点或表格年份，查看对应人口数据。</p></div><span class="soft-badge">23 个观测点 · 每 10 年一次</span></div><div class="data-grid"><section class="panel data-chart-panel"><div class="panel-heading"><div><h3>美国人口变化</h3><span class="muted">1790—2010 年</span></div><label class="small-check"><input type="checkbox" data-change="connect-data" ${connectData ? 'checked' : ''}/>连接观测点</label></div>${populationChart({selected:selectedData,connect:connectData})}<div class="selected-observation"><span><i></i>当前观测</span><strong>${YEARS[selectedData]}<small>年</small></strong><span class="observation-divider"></span><strong>${POPULATION[selectedData]}<small>百万人口</small></strong></div><div class="compare-data"><div><h4>比较两个年份</h4><p>人口变化量，不等于相对增长率。</p></div><div class="year-selects"><label><span>起始年份</span><select aria-label="起始年份" data-change="range-from">${YEARS.map((year,i)=>`<option value="${i}" ${i === rangeFrom ? 'selected' : ''}>${year}</option>`).join('')}</select></label><span>→</span><label><span>结束年份</span><select aria-label="结束年份" data-change="range-to">${YEARS.map((year,i)=>`<option value="${i}" ${i === rangeTo ? 'selected' : ''}>${year}</option>`).join('')}</select></label></div><div class="comparison-result"><strong>${delta >= 0 ? '+' : ''}${delta.toFixed(1)}<small>百万</small></strong><span>经过 ${YEARS[rangeTo]-YEARS[rangeFrom]} 年</span></div></div></section><section class="panel data-table-panel"><div class="panel-heading"><div><h3>原始数据表</h3><span class="muted">人口单位：百万</span></div>${icon('grid',18)}</div><div class="data-table-scroll"><table><thead><tr><th scope="col">年份</th><th scope="col">人口 / 百万</th></tr></thead><tbody>${YEARS.map((year,i)=>`<tr class="${i === selectedData ? 'selected-row' : ''}" data-row="${i}"><td><button data-action="select-data" data-index="${i}" aria-label="选择${year}年">${year}</button></td><td>${POPULATION[i].toFixed(1)}</td></tr>`).join('')}</tbody></table></div><div class="table-actions">${button('复制 MATLAB 数据','copy-data','','secondary','copy')}${button('下载 CSV','download-data','','quiet','download')}</div></section></div><div class="unit-note">${icon('info',19)}<div><strong>先统一时间单位</strong><span>内部使用 t = (年份 − 1790) / 10，因此相邻观测间隔 Δt = 1。图表横轴仍显示公历年份。若把时间单位改为年，增长率的数值该怎样换算？可以让 AI 用同一段人口数据演示两种算法。</span></div></div>`;
}
function lessonView(id) {
  const stage = STAGES[id];
  return `<div class="lesson-grid"><section class="panel lesson-main"><span class="section-kicker">${e(stage.eyebrow)}</span><h3 class="lesson-question">${id === 'd' ? stage.question.split('，').map((part,i)=>'<span>'+e(part)+(i?'':'，')+'</span>').join('') : e(stage.question)}</h3><p>${e(stage.description)}</p>${id === 'd' ? '<div class="formula-card"><math display="block" aria-label="人口变化率等于相对增长率乘以人口数量"><mfrac><mrow><mi>d</mi><mi>x</mi></mrow><mrow><mi>d</mi><mi>t</mi></mrow></mfrac><mo>=</mo><mi>r</mi><mo stretchy="false">(</mo><mi>t</mi><mo stretchy="false">)</mo><mi>x</mi></math></div>' : ''}${stage.plotQuestion ? '<p><strong>'+e(stage.plotQuestion)+'</strong></p>' : ''}<div class="formula-card">${id === 'b' ? `<div class="difference-tabs" role="group" aria-label="差分点的位置">${[['middle','内部点'],['left','左端点'],['right','右端点']].map(([value,title])=>`<button data-action="difference" data-value="${value}" class="${difference === value ? 'selected' : ''}" aria-pressed="${difference === value}">${title}</button>`).join('')}</div>` : '<span class="formula-label">建立模型</span>'}${formulaBlock(stage.formula,difference).replace(/<mo>([()])<\/mo>/g,'<mo stretchy="false">$1</mo>')}</div><p class="formula-meaning">${icon('bulb',18)}${e(stage.meaning)}</p><h4 class="symbols-title">读懂每一个符号</h4><div class="symbol-grid">${stage.symbols.map(([symbol,title,description])=>`<details class="symbol-card"><summary><span>${e(symbol)}</span><strong>${e(title)}</strong>${icon('down',13)}</summary><p>${e(description)}</p></details>`).join('')}</div><details class="derivation"><summary>${icon('book',17)}一步一步，看公式从哪里来${icon('down',15)}</summary><ol>${stage.derivation.map(item=>`<li>${e(item)}</li>`).join('')}</ol></details><button class="btn btn-primary" data-action="panel" data-stage="${id}" data-panel="code">理解了，开始编程 ${icon('arrow',17)}</button></section><aside class="lesson-aside"><div class="panel reference-card"><div class="panel-heading"><div><span class="mini-kicker">先看整体趋势</span><h3>教学参考图</h3></div><button class="icon-btn" data-action="reference" data-stage="${id}" aria-label="放大教学参考图">${icon('external',17)}</button></div>${referenceChart(id)}<p>依据教材图示重绘，仅用于观察趋势。它不是当前代码的运行结果。</p></div><div class="observation-prompt"><span class="mini-icon">${icon('bulb',20)}</span><h3>思考题</h3><p>${e(stage.reflection)}</p><p>${e(stage.aiThink)}</p><span>请在编程页的「实验观察」中记录分析结果。</span></div></aside></div>`;
}
function codeView(id) {
  const stage = STAGES[id], answer = draft.stages[id];
  const code = invalidCode.get(id) ?? answer.code;
  return `<div class="task-brief"><div class="task-number">${id.toUpperCase()}</div><div><h3>编程任务</h3><p>${e(stage.task)}</p><p>${e(stage.aiCode)}</p><div class="output-tags">${stage.outputs.map(text=>`<span>${icon('check',12)}${e(text)}</span>`).join('')}</div></div></div><div class="coding-grid"><div class="code-column"><section class="editor-panel"><div class="editor-toolbar"><span class="editor-file">${icon('file',16)}population_${id}.m <span class="editor-file-dot"></span></span><div>${button('导入 .m','import-code',`data-stage="${id}"`,'editor','upload')}${button('复制','copy-code',`data-stage="${id}"`,'editor','copy')}<button class="icon-btn editor-reset" data-action="reset-code" data-stage="${id}" aria-label="恢复本题模板">${icon('reset',16)}</button></div></div><div class="code-editor-wrap"><div class="line-numbers" aria-hidden="true">${code.split('\n').map((_,i)=>`<div>${i+1}</div>`).join('')}</div><div class="code-editor-scroll"><pre class="code-highlight" aria-hidden="true">${invalidCode.has(id) ? e(code) : highlightMatlab(code)}</pre><textarea id="code-editor" class="code-input" aria-label="${e(stage.title)} MATLAB 代码编辑器" data-input="code" data-stage="${id}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off">${e(code)}</textarea></div></div><div class="editor-status"><span>MATLAB<span class="status-separator">·</span>UTF-8<span class="status-separator">·</span><span data-line-count>${code.split('\n').length} 行</span></span><span data-save-state></span></div></section><div class="editor-under-actions">${config.onlineRunner.enabled ? `<button class="text-button" data-action="online-run" data-stage="${id}">${icon('external',15)} 在在线环境中运行</button>` : '<span></span>'}<button class="text-button" data-action="download-stage" data-stage="${id}">${icon('download',15)} 下载本题 .m</button></div><section class="panel note-panel"><label for="observation"><span>${icon('edit',18)}实验观察</span><small>记录思路与图形发现，将与代码一起汇总。</small></label><textarea id="observation" data-input="note" data-stage="${id}" maxlength="10000" placeholder="${e(stage.reflection)}">${e(answer.note)}</textarea></section><div class="code-save-bar"><div>${button('保存本题答案','save-stage',`data-stage="${id}"`,'primary','save')}<span class="answer-saved-state">${answer.savedAt ? `${icon('check',14)}本题已保存 ${formatDate(answer.savedAt)}` : '保存后可在结果汇总中查看'}</span></div><button class="text-button" data-action="panel" data-stage="${id}" data-panel="learn">${icon('book',16)}回看公式</button></div></div><aside class="hint-column"><section class="panel hint-card"><div class="hint-title"><span class="mini-icon">${icon('bulb',20)}</span><div><h3>需要一点启发？</h3><p>展开提示，找到自己的思路。</p></div></div>${stage.hints.map(([title,body],index)=>`<details class="hint-item" data-hint="${index}" data-stage="${id}" ${answer.hints.includes(index) ? 'open' : ''}><summary><span class="hint-index">0${index+1}</span><strong>${e(title)}</strong>${icon('down',14)}</summary><p>${e(body)}</p></details>`).join('')}<button class="reference-link" data-action="reference" data-stage="${id}">${icon('graph',17)}查看教学参考图${icon('external',14)}</button></section><section class="panel checklist-card"><h3>提交前检查</h3><p>自查结果仅供参考，最终成绩由教师评定。</p>${stage.checks.map((text,index)=>`<label class="self-check"><input type="checkbox" data-change="self-check" data-stage="${id}" data-index="${index}" ${answer.checks.includes(index) ? 'checked' : ''}/><span>${e(text)}</span></label>`).join('')}</section>${id !== 'a' ? `<button class="previous-code-link" data-action="previous-code" data-stage="${id}">${icon('code',18)}查看上一题已保存代码${icon('chevron',15)}</button>` : '<div class="gentle-note">把数学公式变成代码的过程，<br>本身就是一次理解。</div>'}</aside></div>`;
}
function stageView(id) {
  const stage = STAGES[id], panel = panels[id] || 'learn';
  return `<div class="stage-section-heading"><div><span class="section-kicker">${NAV_STEPS.find(item=>item[0] === id)[2]} / ${e(stage.eyebrow)}</span><h2>${e(stage.title)}</h2><p>${e(stage.subtitle)}</p></div><div class="view-tabs" role="group" aria-label="本阶段视图"><button data-action="panel" data-stage="${id}" data-panel="learn" class="${panel === 'learn' ? 'selected' : ''}" aria-pressed="${panel === 'learn'}">${icon('book',16)}理解模型</button><button data-action="panel" data-stage="${id}" data-panel="code" class="${panel === 'code' ? 'selected' : ''}" aria-pressed="${panel === 'code'}">${icon('code',16)}编程与自查</button></div></div>${panel === 'learn' ? lessonView(id) : codeView(id)}`;
}
function summaryView() {
  const count = savedCount(draft), changed = STAGE_IDS.filter(id=>isModified(draft,id));
  return `<div class="stage-section-heading"><div><span class="section-kicker">07 / 结果汇总与提交</span><h2>让每一次思考，留下记录。</h2><p>写好结论后，可以请 AI 扮演审稿人，指出哪句话还缺少数据支持。回到图表中找证据，再提交报告。</p></div><span class="soft-badge">${count} / 4 答案已保存</span></div><div class="summary-grid"><div><div class="summary-notice">${icon('info',19)}<p>${changed.length ? '部分草稿有修改尚未保存为本题答案。请回到对应任务保存后，再生成最终提交。' : '以下展示当前草稿。保存答案只代表记录已保存，正式成绩由教师在本站工作台评阅，并回传 iLAB。'}</p></div>${STAGE_IDS.map(id=>`<details class="summary-answer panel"><summary><span class="summary-letter">${id.toUpperCase()}</span><div><strong>${e(STAGES[id].title)}</strong><small>${draft.stages[id].savedAt ? `保存于 ${formatDate(draft.stages[id].savedAt)}` : '尚未保存本题答案'}</small></div><span class="answer-status ${draft.stages[id].savedAt ? 'saved' : ''}">${isModified(draft,id) ? '有未保存修改' : draft.stages[id].savedAt ? '已保存' : '待完成'}</span>${icon('down',16)}</summary><div class="summary-answer-body"><pre>${e(draft.stages[id].code)}</pre><h4>实验观察</h4><p>${e(draft.stages[id].note || '尚未填写观察记录。')}</p><a class="text-button" href="${link(stagePath(id))}" data-action="edit-answer" data-stage="${id}">返回修改 ${icon('arrow',15)}</a></div></details>`).join('')}${aiDisclosure()}</div><aside class="summary-aside"><section class="panel submission-card"><span class="mini-icon">${icon('upload',23)}</span><h3>保存与提交实验报告</h3><p>将代码、观察与过程摘要整理成一份完整记录。</p><div class="completion-row"><span>编程答案</span><strong>${count} / 4</strong></div><div class="progress-track"><span style="width:${count*25}%"></span></div><div class="platform-state"><span class="status-dot ${integrationReady(config) && identity ? '' : 'pending'}"></span><div><strong>${integrationReady(config) && identity ? '已连接教学平台' : '教学平台待连接'}</strong><small>${integrationReady(config) && identity ? (draft.receipt ? '本次已提交，答案已锁定' : '确认后将提交本次最终代码') : '本地预览可完整编辑、保存与导出'}</small></div></div>${draft.receipt ? button('查看学习记录','show-records','','primary')+button('新建实验记录','new-attempt') : button('提交给教师评阅','submit-final','','primary','upload')}${button('下载实验报告','download-report','','secondary','file')}${button('下载全部代码','download-all-code','','quiet','code')}<p class="submission-footnote">提交后进入本站教师待评阅队列。<br>建议同时下载一份本地备份。</p></section><button class="backup-link" data-action="backup">${icon('save',17)}导出 / 导入草稿 ${icon('chevron',15)}</button></aside></div>`;
}
function extensionView() {
  return `<div class="stage-section-heading"><div><span class="section-kicker">08 / 自主拓展练习</span><h2>拓展研究</h2><p>以下练习来自教材第三部分，供自主尝试与参考学习。</p></div><span class="soft-badge">选做 · 不计入完成进度</span></div><div class="extension-intro">${icon('leaf',24)}<p>如果想比较一次和二次拟合，可以请 AI 帮你设计一个公平的检验方案。哪些年份用来拟合，哪些留到最后检验？</p></div><div class="extension-grid">${EXTENSIONS.map((item,index)=>`<article class="panel extension-card"><div class="extension-top"><span>0${index+1}</span><span class="soft-badge">${item.label}</span></div><h3>${item.title}</h3><p>${item.question}</p><details><summary>${icon('bulb',17)}展开一点提示${icon('down',14)}</summary><p>${item.hint}</p>${index === 2 ? '<div class="extension-formula">r(t) = a + bt + ct²<br>x(t) = x₀ exp(at + bt²/2 + ct³/3)</div>' : ''}</details><a class="text-button" href="${link(stagePath(['a','b','c'][index]))}">回看相关模型 ${icon('arrow',16)}</a></article>`).join('')}</div><div class="extension-footer">${icon('book',19)}这些练习无需额外提交，也不进行自动评分。你可以在本地运行环境中自由尝试。</div>`;
}
function courseView(step) {
  const valid = NAV_STEPS.some(item=>item[0] === step) ? step : 'intro';
  const body = valid === 'intro' ? introView() : valid === 'data' ? dataView() : valid === 'summary' ? summaryView() : valid === 'extension' ? extensionView() : stageView(valid);
  return `<div class="course-page page-enter">${courseHeader(valid)}<div class="course-content">${body}</div>${stageNavigation(valid)}</div>`;
}
function placeholderView(number) {
  return `<div class="placeholder-page page-enter"><a href="${link('/home')}" class="back-link">${icon('back',16)}回到实验总览</a><section class="placeholder-panel panel"><div class="placeholder-art">${experimentArt(number)}</div><span class="section-kicker">EXPERIMENT 0${number}</span><h1>实验${['','一','二','三','四','五'][number]}</h1><span class="soft-badge">内容待添加</span><h2>下一段探索，正在准备。</h2><p>这里已为新的实验留好位置。<br>可从实验目录选择任务。</p><a href="${link(stagePath('intro'))}" class="btn btn-primary">探索实验一 ${icon('arrow',18)}</a></section></div>`;
}
function recordsView() {
  const count = savedCount(draft);
  return `<div class="records-page page-enter"><div class="page-heading"><div><p class="eyebrow">EXPERIMENT RECORDS</p><h1>学习记录</h1><p class="page-description">本机草稿与正式提交记录分开保存。</p></div>${button('草稿备份','backup','','secondary','save')}</div>${draft.updatedAt ? `<article class="panel record-card"><div class="record-illustration">${experimentArt(1)}</div><div class="record-description"><span class="card-kicker">实验一 · 本地学习记录</span><h2>人口预测：微分方程模型</h2><p>最近保存 ${formatDate(draft.updatedAt)}<span class="dot-separator">·</span>${count}/4 份答案已保存</p><div class="record-progress">${STAGE_IDS.map(id=>`<a href="${link(stagePath(id))}" class="${draft.stages[id].savedAt ? 'saved' : ''}">${draft.stages[id].savedAt ? icon('check',13) : icon('code',13)}${STAGES[id].title}</a>`).join('')}</div></div><a class="btn btn-primary" href="${link(draft.lastRoute)}">继续学习 ${icon('arrow',17)}</a></article>` : `<div class="empty-records panel"><span class="empty-icon">${icon('book',34)}</span><h2>暂无实验一草稿</h2><p>开始实验后，草稿与进度会自动保存在此设备。</p><a class="btn btn-primary" href="${link(stagePath('intro'))}">开启第一次探索 ${icon('arrow',17)}</a></div>`}<div class="local-record-note">${icon('info',19)}<p>这些是本地草稿记录，暂不跨设备同步。正式提交、成绩和教师意见可在下方查看，最终成绩将回传 iLAB。</p></div>${remoteRecordsView()}<div class="records-tools">${button('下载实验报告','download-report','','secondary','file')}${button('下载全部代码','download-all-code','','quiet','download')}</div></div>`;
}
function render() {
  const match = route.match(/^\/experiment\/([1-4])\/(intro|data|a|b|c|d|summary|extension)$/);
  const content = route === '/records' ? record2()+opticsRecord()+recordsView() : match ? Number(match[1]) === 1 ? courseView(match[2]) : match[1]==='2' ? lab2(match[2]) : match[1]==='4' ? optics(match[2]) : placeholderView(Number(match[1])) : homeView();
  root.innerHTML = shell(content);
  if (match?.[1] === '1' && invalidCode.has(match[2])) {
    const editor=document.querySelector('#code-editor');
    if(editor)editor.value=invalidCode.get(match[2]);
  }
  if (draft.receipt && match?.[1] === '1') {
    document.querySelectorAll('#code-editor,#observation,[data-ai],[data-ai-model],[data-action="add-ai-model"],[data-action="remove-ai-model"],[data-action="save-stage"],[data-action="import-code"],[data-action="reset-code"]').forEach(el=>el.disabled=true);
  }
  // Lab 2/4 supply hash links in their own navigation and record cards.
  if (globalThis.courseAPI || !entry) {
    document.querySelectorAll('#app a[href^="#/home"],#app a[href^="#/experiment/"]').forEach(a => {
      a.setAttribute('href', link(a.getAttribute('href').slice(1)));
    });
  }
  updateSaveState(); if(match?.[1]==='2')bind2(toast); if(match?.[1]==='4')bindOptics(render,toast);
  document.title = route === "/home" ? "人工智能辅助工程建模与优化设计虚拟仿真实验系统" : `${match ? `实验${['','一','二','三','四','五'][Number(match[1])]} · ` : ''}工程建模与优化实验室`;
  bindHintEvents(); globalThis.courseAPI?.route();
}
function navigate() {
  const previousStep=activeLearningStep; finishLearningStep(); activeLearningStep = null;
  route = location.hash.slice(1) || (entry ? '/experiment/'+entry+'/intro' : '/home');
  if (!/^\/(home|records|experiment\/[1-4]\/(intro|data|a|b|c|d|summary|extension))$/.test(route)) route = '/home';
  mobileOpen = false;
  if (route.startsWith('/experiment/1/')) {
    draft.lastRoute = route; const step = currentStep();
    if (step === 'data') beginLearningStep('data-observe');
    else if (STAGE_IDS.includes(step)) beginLearningStep(`${step}-${panels[step] === 'code' ? 'code' : 'theory'}`);
    else if (step === 'summary') beginLearningStep('summary');
    markEvent('visit',STAGE_IDS.includes(step) ? step : undefined); scheduleSave();
  }
  if(previousStep && !activeLearningStep)queueProgress('stop');
  visits?.mark(route.split('/').at(-1));
  render(); window.scrollTo({top:0,behavior:'instant'}); if (route === '/records' && identity) refreshRemoteRecords();
}
function bindHintEvents() {
  document.querySelectorAll('details[data-hint]').forEach(details => details.addEventListener('toggle', () => {
    if (!details.open) return;
    const id = details.dataset.stage, index = Number(details.dataset.hint);
    if (!draft.stages[id].hints.includes(index)) { draft.stages[id].hints.push(index); markEvent('hint-open',id); queueProgress('hint', `${id}-code`); scheduleSave(); }
  }));
}

function openModal(title, body, footer = '', wide = false) {
  modalReturnFocus = document.activeElement;
  document.querySelector('#modal-root').innerHTML = `<div class="modal-overlay" data-action="modal-backdrop"><section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><span class="mini-kicker">工程建模与优化实验室</span><h2 id="modal-title">${e(title)}</h2></div><button class="icon-btn" data-action="close-modal" aria-label="关闭对话框">${icon('close',22)}</button></header><div class="modal-content">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</section></div>`;
  document.body.classList.add('modal-open');
  document.querySelector('.modal button, .modal a, .modal input')?.focus();
}
function closeModal() { if (!document.querySelector('.modal')) return; document.querySelector('#modal-root').innerHTML = ''; document.body.classList.remove('modal-open'); if (modalReturnFocus?.isConnected) modalReturnFocus.focus(); }
function openBackup() {
  openModal('备份实验草稿', `<p>草稿保存在当前浏览器。下载一份草稿文件，可以在其他设备导入后继续，也能防止清理浏览器时丢失代码。</p><div class="backup-options"><button data-action="export-draft"><span class="mini-icon">${icon('download',22)}</span><div><strong>导出全部草稿</strong><small>包含四题代码、笔记和学习进度</small></div>${icon('chevron',18)}</button><button data-action="import-draft"><span class="mini-icon">${icon('upload',22)}</span><div><strong>导入草稿文件</strong><small>恢复之前导出的 .json 文件</small></div>${icon('chevron',18)}</button></div><p class="modal-small">草稿导入会替换当前实验草稿。导入前建议先下载当前备份。</p>`);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('已复制到剪贴板'); }
  catch { openModal('复制内容', `<p>浏览器暂不允许自动复制，可以手动选择以下内容。</p><textarea class="copy-fallback" readonly aria-label="待复制内容">${e(text)}</textarea>`); }
}

document.addEventListener('click', async event => {
  const el = event.target.closest('[data-action]'); if (!el) return;
  const action = el.dataset.action, id = el.dataset.stage;
  if (action === 'modal-backdrop' && event.target !== el) return;
  if (action === 'edit-answer') { panels[id] = 'code'; return; }
  try {
    if (submitting && ['confirm-import','confirm-new-attempt','submit-final','logout','demo-login'].includes(action)) throw new Error('正在核对本次提交，请稍后再操作。');
    if ((action==='online-run'||action==='launch-online') && invalidCode.has(id)) checkInputs();
    if (draft.receipt && ['save-stage','reset-code','confirm-reset','import-code','add-ai-model','remove-ai-model','submit-final','confirm-submit'].includes(action)) throw new Error('本次已提交，请在学习记录中查看或新建实验记录。');
    if (action === 'demo-login') {
      if (config.environment !== 'mock') return;
      clearSession(); await persistNow(); identity = await authenticateTicket(config, 'demo:' + el.dataset.user); if(globalThis.courseAPI){location.reload();return} await loadIdentityDraft(); navigate();
    }
    else if (action === 'logout') { queueProgress('stop'); await persistNow(); await progressWrites; try { visits?.stop(); await logout(config); } finally { identity = null; remoteSubmissions = []; remoteError=remoteLoading=false; if(globalThis.courseAPI){location.reload();return} await loadIdentityDraft(); navigate(); } }
    else if (action === 'refresh-records') await refreshRemoteRecords();
    else if (action === 'show-records') { closeModal(); location.assign(link('/records')); }
    else if (action === 'retry-sync') { el.disabled = true; await retrySync(config, el.dataset.id); await refreshRemoteRecords(); }
    else if (action === 'view-submission') { const s = await getSubmission(config, el.dataset.id); openModal(s.snapshot.title, (s.snapshot.report?'<pre class="modal-code">'+e(s.snapshot.report)+'</pre>':'')+submissionFigures(s.snapshot)+s.snapshot.answers.map(a=>`<h3>${e(a.title)}</h3><pre class="modal-code">${e(a.code)}</pre><p>${e(a.observation)}</p>`).join(''), '', true); }
    else if (action === 'new-attempt') openModal('重新开始实验一「人口预测」？', '<p>将清空实验一的本机草稿，不影响其他实验。已经提交的代码和教师评阅仍保留在学习记录中。建议先下载当前草稿。</p>', button('取消','close-modal') + button('确认新建','confirm-new-attempt','','primary'));
    else if (action === 'confirm-new-attempt') { await globalThis.courseAPI?.access?.enter(); queueProgress('stop'); await progressWrites; resetAttemptState(); draft = createDraft(); draft.scope = identity ? 'student:' + identity.id : 'guest'; await persistNow(); closeModal(); location.assign(link(stagePath('intro'))); }
    else if (action === 'remove-ai-model') {
      const models=draft.aiUsage.ai_models_used, index=Number(el.dataset.index);
      if (models.length<=1 || !Number.isInteger(index) || !models[index]) return;
      models.splice(index,1);
      draft.aiUsage.confirmed=false;
      scheduleSave(); render();
    }
    else if (action === 'add-ai-model') { if (draft.aiUsage.ai_models_used.length >= 12) throw new Error('最多记录 12 个模型。'); draft.aiUsage.ai_models_used.push({ model:'', version:'', deployment:'公有云服务', provider:'' }); draft.aiUsage.confirmed = false; scheduleSave(); render(); }
    else if (action === 'skip-main') { event.preventDefault(); document.querySelector('#main-content').focus(); }
    else if (action === 'toggle-nav' || action === 'close-nav') { mobileOpen = action === 'toggle-nav' ? !mobileOpen : false; render(); }
    else if (action === 'close-modal' || action === 'modal-backdrop') closeModal();
    else if (action === 'backup') route.startsWith('/experiment/2/') ? backup2() : route.startsWith('/experiment/4/') ? backup4() : openBackup();
    else if (action === 'export-draft') { checkInputs(); try { await persistNow(); } catch {} downloadFile(`人口预测实验-草稿-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(draft,null,2),'application/json;charset=utf-8'); toast('草稿备份已导出'); }
    else if (action === 'import-draft') document.querySelector('#draft-import').click();
    else if (action === 'confirm-import') { if(!window.pendingImportedDraft)return;
      const imported = window.pendingImportedDraft;
      delete window.pendingImportedDraft;
      queueProgress('stop'); await progressWrites;
      resetAttemptState();
      draft = {...imported, scope:draft.scope, attemptId:createDraft().attemptId, steps:{}, events:[], createdAt:Date.now()};
      if (route.startsWith('/experiment/1/')) navigate();
      draft.updatedAt = Date.now(); let saved = false; try { saved = await persistNow(); } catch {} closeModal(); render(); toast(saved ? '草稿已恢复到当前设备' : '草稿已载入页面，本地保存不可用，请及时下载备份'); }
    else if(action==='guide' && route.startsWith('/experiment/2/')) location.hash='/experiment/2/intro';
    else if(action==='guide' && route.startsWith('/experiment/4/')) location.hash='/experiment/4/intro';
    else if (action === 'guide' || action === 'learning-path') {
      openModal(action === 'guide' ? '实验系统使用指南' : '实验一操作流程', `<div class="guide-list">${[['book','理解公式','先读模型假设，点击符号、展开推导，理解每一步的意义。'],['graph','观察与自查','教学参考图展示整体趋势。渐进提示帮助你思考，不直接提供完整代码答案。'],['code','编写 MATLAB','在编辑器中填写代码。可导入 .m，或把代码副本送到外部在线环境尝试运行。'],['save','保存与提交','草稿自动保存在此设备。保存本题答案后，在结果汇总中导出报告或提交到教学平台。']].map(([ico,title,text])=>`<div><span class="mini-icon">${icon(ico,20)}</span><div><h3>${title}</h3><p>${text}</p></div></div>`).join('')}</div>`,button('开始探索','start-course','','primary','arrow'));
    }
    else if (action === 'start-course') { closeModal(); location.assign(link(stagePath('intro'))); }
    else if (action === 'select-data') { selectedData = Number(el.dataset.index); render(); const box = document.querySelector('.data-table-scroll'), row = box?.querySelector(`[data-row="${selectedData}"]`); if (box && row) box.scrollTop = row.offsetTop - box.offsetTop - 60; recordStep(draft,'data-observe'); scheduleSave(); }
    else if (action === 'copy-data') { await copyText(COMMON_SETUP); beginLearningStep('data-units'); scheduleSave(); }
    else if (action === 'download-data') downloadFile('美国人口数据-1790-2010.csv','\uFEFF年份,人口（百万）\r\n'+YEARS.map((year,i)=>`${year},${POPULATION[i]}`).join('\r\n'),'text/csv;charset=utf-8');
    else if (action === 'panel') { panels[id] = el.dataset.panel; visits?.mark(panels[id]==='code'?'code':'theory'); beginLearningStep(`${id}-${el.dataset.panel === 'code' ? 'code' : 'theory'}`); scheduleSave(); render(); }
    else if (action === 'difference') { difference = el.dataset.value; render(); }
    else if (action === 'reference') openModal('教学参考图', `<span class="soft-badge">${e(STAGES[id].title)} · 趋势示意</span>${referenceChart(id)}<div class="reference-modal-note">${icon('info',18)}<p>依据教材图示重绘，帮助观察整体趋势。这不是你的代码运行结果，也不代表答案已被评阅。请结合公式、原始数据与自己的运行结果进行比较。</p></div>`, '', true);
    else if (action === 'copy-code') await copyText(invalidCode.get(id) ?? draft.stages[id].code);
    else if (action === 'import-code') { const file = document.querySelector('#code-import'); file.dataset.stage = id; file.click(); }
    else if (action === 'reset-code') openModal('恢复初始模板？', '<p>当前编辑内容将被本题初始模板替换。已保存的答案仍保留，建议先下载当前代码。</p>',`${button('取消','close-modal')}${button('恢复模板','confirm-reset',`data-stage="${id}"`,'primary')}`);
    else if (action === 'confirm-reset') { invalidCode.delete(id); draft.stages[id].code = STAGES[id].template; scheduleSave(); closeModal(); render(); toast('已恢复本题模板'); }
    else if (action === 'save-stage') { if(invalidCode.has(id)) checkInputs(); saveStage(draft,id); finishLearningStep(); if (draft.stages[id].note.trim()) beginLearningStep('reflection'); queueProgress('save', `${id}-code`); markEvent('answer-saved',id); let saved = false; try { saved = await persistNow(); } catch {} render(); toast(saved ? '本题答案已保存。保存状态不代表批阅结果。' : '答案暂存在本次页面中，请立即下载草稿备份。'); }
    else if (action === 'download-stage') downloadFile(`人口预测-${id.toUpperCase()}-${STAGES[id].title}.m`,invalidCode.get(id) ?? draft.stages[id].code);
    else if (action === 'download-all-code') downloadFile('人口预测实验-全部代码.m',exportCode(draftForDownload()));
    else if (action === 'download-report') downloadFile('人口预测实验-本地报告.html',createReport(draftForDownload(),identity),'text/html;charset=utf-8');
    else if (action === 'previous-code') { const previous = STAGE_IDS[STAGE_IDS.indexOf(id)-1]; openModal('上一题已保存的代码', draft.stages[previous].savedAt ? `<p class="muted">${STAGES[previous].title} · ${formatDate(draft.stages[previous].savedAt)}</p><pre class="modal-code">${e(draft.stages[previous].savedCode)}</pre>` : '<p>上一题尚未保存答案。请先完成并保存，再回来查看。</p>',draft.stages[previous].savedAt ? button('复制上一题代码','copy-previous',`data-stage="${previous}"`,'primary','copy') : ''); }
    else if (action === 'copy-previous') await copyText(draft.stages[id].savedCode);
    else if (action === 'online-run') openModal('在在线环境中尝试运行', `<div class="online-logo">${icon('code',28)}<strong>Octave 在线环境</strong><span>由 JDoodle 提供</span></div><p>将把当前代码的一个副本送入外部在线编辑器。Octave 与许多 MATLAB 脚本兼容，但并不完全相同。</p><p>本网页会保留你的原始草稿。在外部修改代码后，请复制回本网页，或导入修改后的 .m 文件，再保存最终答案。</p><p class="modal-small">外部服务的运行额度与可用性由服务商决定。此操作不会提交到教学平台，也不进行自动评分。</p>`,`${button('留在这里','close-modal')}${button('打开在线编辑器','launch-online',`data-stage="${id}"`,'primary','external')}`);
    else if (action === 'launch-online') { persistNow().catch(()=>{}); const form = document.createElement('form'); form.method = 'POST'; form.action = config.onlineRunner.url; form.target = '_blank'; form.rel = 'noopener noreferrer'; const field = document.createElement('textarea'); field.name = 'initScript'; field.value = draft.stages[id].code; form.append(field); form.hidden = true; document.body.append(form); form.submit(); form.remove(); closeModal(); markEvent('external-run-opened',id); scheduleSave(); }
    else if (action === 'submit-final') {
      if (!integrationReady(config)) { openModal('教学平台提交暂未开放', '<div class="submission-preview-icon">'+icon('lock',28)+'</div><p>你正在使用本地预览。可以完整编辑、保存和导出实验；正式提交将在教学平台接通后开放。</p><p>建议先下载实验报告与代码作为备份。本次操作不会上传记录，也不会产生正式成绩。</p>',`${button('下载实验报告','download-report','','secondary','file')}${button('知道了','close-modal','','primary')}`); return; }
      if (!identity) throw new Error('请从 iLAB 平台进入实验，完成身份识别后再提交。');
      checkInputs();
      if (!draft.aiUsage.confirmed) throw new Error('请先确认 AI 使用声明。');
      pendingSnapshot = makeSnapshot(draft,identity); await persistNow(); queueProgress('heartbeat'); await progressWrites; if (progressError) throw new Error(progressError);
      const missing = STAGE_IDS.filter(k=>!draft.stages[k].savedNote.trim());
      openModal('确认提交最终代码？',(missing.length ? '<p><strong>任务 '+missing.join('、').toUpperCase()+' 尚未填写观察，建议返回补充。</strong></p>' : '')+'<p>将提交四个任务已保存的代码、观察记录与过程摘要。提交期间继续编辑不会改变本次快照。本次代码将保存到实验数据库，由教师在本站工作台评阅。最终成绩与报告随后回传 iLAB。</p>',`${button('继续检查','close-modal')}${button('确认提交','confirm-submit','','primary','upload')}`);
    }
    else if (action === 'confirm-submit') {
      if (submitting || !pendingSnapshot) return; submitting = true; el.disabled = true; el.textContent = '正在提交…';
      try { const receipt = await submitSnapshot(config,pendingSnapshot); visits?.mark('submit'); visits?.flush(); draft.receipt = receipt; pendingSnapshot = null;
        await persistNow().catch(()=>false); render(); openModal('已进入教师待评阅队列',`<p>${config.environment==="mock"?"本机模拟数据库已收到报告。":"教学平台已收到报告。"}请在学习记录中查看成绩和教师反馈；当前尚未产生 iLAB 成绩回执。</p><p class="receipt-id">本站提交回执：${e(receipt.receiptId)}</p>`,button('查看学习记录','show-records','','primary')); }
      catch(error) {
        if (error.status>=400 && error.status<500 && error.status!==408) {
          pendingSnapshot=null;
          openModal(error.status===409?'本次实验已有提交':'提交未通过', '<p>'+e(error.message)+'</p>',button('返回汇总','close-modal')+button('查看学习记录','show-records','','primary'));
          return;
        }
        openModal('提交状态尚未确认',`<p>${e(error.message)}</p><p>本地代码与待提交快照均已保留。请先核对平台记录，再决定是否重试。</p>`,button('返回汇总','close-modal','','primary')); }
      finally { submitting = false; }
    }
  } catch (error) { toast(error.message || '操作未完成，请保留草稿后重试。'); }
});

document.addEventListener('input', event => {
  const el = event.target, id = el.dataset.stage;
  if (draft.receipt && (el.dataset.ai || el.dataset.aiModel || el.dataset.input)) return;
  if (el.dataset.ai || el.dataset.aiModel) {
    const ai = draft.aiUsage;
    if (el.dataset.aiModel) ai.ai_models_used[Number(el.dataset.index)][el.dataset.aiModel] = el.dataset.aiModel==='provider'?el.value.trim():el.value;
    else if (el.dataset.ai === 'confirmed') {
      if(countError || scenarioError) {el.checked=false;toast(countError || scenarioError);}
      ai.confirmed = el.checked;
    }
    else if (el.dataset.ai === 'ai_call_count') {
      invalidCount=el.value;
      countError = String(ai.ai_call_count) === el.value ? '' : '请填写 0 到 1,000,000 之间的整数并完成输入。';
    }
    else if (el.dataset.ai === 'ai_usage_scenarios') {
      const lines = el.value.split('\n').filter(s=>s.trim());
      try { validateScenarios(lines); ai.ai_usage_scenarios=lines; scenarioError=''; invalidScenarios=null; }
      catch(error) { invalidScenarios=el.value; scenarioError=error.message; toast(scenarioError); }
    }
    else ai[el.dataset.ai] = el.value;
    if (el.dataset.ai !== 'confirmed') { ai.confirmed = false; const check = document.querySelector('#ai-confirmed'); if (check) check.checked = false; }
    scheduleSave(); return;
  }
  if (el.dataset.input === 'code') {
    document.querySelector('.line-numbers').innerHTML = el.value.split('\n').map((_,i)=>`<div>${i+1}</div>`).join('');
    document.querySelector('[data-line-count]').textContent = `${el.value.split('\n').length} 行`;
    if (el.value.length > 200000) { invalidCode.set(id,el.value);updateSaveState();
      document.querySelector('.code-highlight').textContent=el.value;
      toast('代码超出 200,000 字符，未保存。请缩短后再保存。'); return; }
    invalidCode.delete(id);
    draft.stages[id].code = el.value;
    document.querySelector('.code-highlight').innerHTML = highlightMatlab(el.value);
    scheduleSave();
  } else if (el.dataset.input === 'note') { draft.stages[id].note = el.value; scheduleSave(); }
});
document.addEventListener('scroll', event => {
  const el = event.target;
  if (el.id === 'code-editor') {
    const pre = document.querySelector('.code-highlight'); pre.scrollTop = el.scrollTop; pre.scrollLeft = el.scrollLeft;
    document.querySelector('.line-numbers').scrollTop = el.scrollTop;
  }
}, true);
document.addEventListener('change', async event => {
  const el = event.target;
  try {
    if (el.dataset.ai === 'ai_call_count') {
      const count = Number(el.value);
      draft.aiUsage.confirmed=false;
      const checkbox=document.querySelector('#ai-confirmed'); if(checkbox)checkbox.checked=false;
      if (String(el.value).trim()==='' || !Number.isSafeInteger(count) || count < 0 || count > 1000000) {
        invalidCount=el.value;countError='AI 使用次数须为 0 到 1,000,000 之间的整数。'; scheduleSave(); throw new Error(countError);
      }
      countError='';invalidCount=null;
      const ai = draft.aiUsage; ai.ai_call_count = count; ai.confirmed = false;
      if (!count) { scenarioError='';invalidScenarios=null; ai.ai_models_used = []; ai.ai_usage_scenarios = []; }
      else if (!ai.ai_models_used.length) ai.ai_models_used.push({model:'',version:'',deployment:'公有云服务',provider:''});
      scheduleSave(); render();
    }
    if (el.dataset.change === 'connect-data') { connectData = el.checked; render(); }
    if (el.dataset.change === 'range-from' || el.dataset.change === 'range-to') {
      const value = Number(el.value); if (el.dataset.change === 'range-from') { rangeFrom = value; if (rangeTo < value) rangeTo = value; } else { rangeTo = value; if (rangeFrom > value) rangeFrom = value; }
      beginLearningStep('data-units'); scheduleSave(); render();
    }
    if (el.dataset.change === 'self-check') { const list = draft.stages[el.dataset.stage].checks, index = Number(el.dataset.index); if (el.checked && !list.includes(index)) list.push(index); else if (!el.checked) list.splice(list.indexOf(index),1); scheduleSave(); }
    if (el.id === 'draft-import' && el.files[0]) {
      if (el.files[0].size > 12_000_000) throw new Error('草稿文件过大，请使用从本实验室导出的文件。');
      window.pendingImportedDraft = normaliseDraft(JSON.parse(await el.files[0].text()));
      openModal('用导入的草稿替换当前内容？','<p>导入后将替换当前草稿并开始新记录，需重新计时和确认 AI 使用声明。请确认已备份需要保留的代码。</p>',`${button('取消','close-modal')}${button('确认导入','confirm-import','','primary')}`);
    }
    if (el.id === 'code-import' && el.files[0]) {
      if (el.files[0].size > 400000) throw new Error('代码文件过大，请导入不超过 400 KB 的 .m 文本文件。');
      const text = await el.files[0].text(); if (text.length > 200000 || text.includes('\0')) throw new Error('请导入有效的 MATLAB 文本文件。');
      const id = el.dataset.stage;
      const importedCode = text.replace(/^\uFEFF/,'');
      window.pendingCodeImport = { id, code: importedCode };
      openModal('替换当前编辑内容？',`<p>将导入 ${e(el.files[0].name)}。本题已保存的答案会保留，当前草稿将被替换。</p>`,`${button('取消','close-modal')}<button class="btn btn-primary" id="confirm-code-import">确认导入</button>`);
      document.querySelector('#confirm-code-import').onclick = () => { invalidCode.delete(id); draft.stages[id].code = window.pendingCodeImport.code; delete window.pendingCodeImport; scheduleSave(); closeModal(); render(); toast('代码已导入，请检查后保存本题答案'); };
    }
  } catch(error) { toast(error instanceof SyntaxError ? '文件不是有效的 JSON 草稿，请重新选择。' : error.message); }
  if (el.type === 'file') el.value = '';
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeModal(); if (mobileOpen) { mobileOpen = false; render(); } }
  const modal = document.querySelector('.modal');
  if (modal && event.key === 'Tab') {
    const focusable = [...modal.querySelectorAll('button:not([disabled]),a[href],textarea,input,select')];
    if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1)?.focus(); }
    if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0]?.focus(); }
  }
  if (event.target.id === 'code-editor' && event.key === 'Tab') {
    event.preventDefault(); const input = event.target; const start = input.selectionStart, end = input.selectionEnd;
    input.setRangeText('    ',start,end,'end'); input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && route.startsWith('/experiment/1/')) { event.preventDefault(); try {checkInputs();} catch(error){toast(error.message);return;} persistNow().then(saved=>toast(saved ? '当前草稿已保存到此设备' : '请下载草稿以保留本次编辑')).catch(error=>toast(error.message)); }
  if (event.target.matches?.('.data-point') && ['Enter',' '].includes(event.key)) { event.preventDefault(); event.target.dispatchEvent(new MouseEvent('click',{bubbles:true})); }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (activeLearningStep || pendingActions.length) queueProgress('stop');
    // Other entry pages may hold an older copy of this student's lab 1 draft.
    if (route.startsWith('/experiment/1/') || storageState === 'saving') persistNow().catch(()=>{});
  } else if (activeLearningStep) queueProgress('start', activeLearningStep);
});
setInterval(() => { if (identity && activeLearningStep && document.visibilityState === 'visible') queueProgress('heartbeat'); }, 90000);
window.addEventListener('lab-resume',()=>{if(activeLearningStep)queueProgress('start',activeLearningStep)});
window.addEventListener('hashchange', navigate);

async function loadIdentityDraft() {
  remoteSubmissions=[];remoteError=remoteLoading=false;
  resetAttemptState();
  await writes.catch(()=>{}); await progressWrites;
  storageKey = identity ? 'student:' + identity.id + ':experiment-1' : 'guest:experiment-1';
  draft = createDraft(); activeLearningStep = null; progressCount = 0; progressError = ''; pendingSnapshot = null;
  const saved = storage ? await storage.get(storageKey) : null;
  if (saved) draft = normaliseDraft(saved,identity ? 'student:'+identity.id : 'guest');
  draft.scope = identity ? 'student:' + identity.id : 'guest';
}
async function initialise() {
  const { ticket, cleanUrl } = readPortalCallback(location.href);
  if (cleanUrl !== location.pathname + location.search + location.hash) history.replaceState(null,'',cleanUrl);
  let notice;
  if(globalThis.courseAPI){
    config=globalThis.courseAPI.config; identity=globalThis.courseAPI.student; notice=globalThis.courseAPI.notice; if(!identity && globalThis.courseAPI.fromPortal)loginFailure=notice;
    if(identity) storageKey='student:'+identity.id+':experiment-1';
  }else{
  try { config = document.body?.dataset?.offline ? { ...DEFAULT_CONFIG, onlineRunner: {enabled:false} } : await loadConfig(); } catch(error) { config = DEFAULT_CONFIG; notice = error.message; }
  if (!ticket && integrationReady(config)) { try { identity = await restoreSession(config); if (identity) storageKey = `student:${identity.id}:experiment-1`; } catch(error) { notice = error.message; } }
  if (ticket) {
    const boot=document.querySelector('.boot p');
    if(boot) boot.textContent='正在验证 iLAB 身份，请勿刷新…';
    clearSession();
    if (integrationReady(config)) { try { identity = await authenticateTicket(config,ticket); storageKey = `student:${identity.id}:experiment-1`; } catch(error) { notice = error.message; } }
    else notice = '实验服务配置未加载。';
    if (!identity) loginFailure=notice || '登录失败。';
  }
  }
  try { storage = await openDraftStorage(); const saved = await storage.get(storageKey); if (saved) draft = normaliseDraft(saved,identity ? 'student:'+identity.id : 'guest'); storageState = saved ? 'saved' : 'ready'; }
  catch(error) { storageState = 'unavailable'; notice = error.message; }
  draft.scope = identity ? `student:${identity.id}` : 'guest';
  if(integrationReady(config)) {
    try {visits=trackVisits(body=>sendVisit(config,body),Boolean(ticket || globalThis.courseAPI?.fromPortal));} catch {}
  }
  navigate(); globalThis.courseAPI?.attach(config,identity); visits?.flush(); if (notice) toast(notice);
}
initialise();