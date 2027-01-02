export const DEFAULT_CONFIG = {
  mode: 'prototype', siteName: '工程建模与优化实验室',
  ilab: { enabled: false, backendBaseUrl: '', authPath: '/api/ilab/auth', submitPath: '/api/ilab/submissions', portalUrl: 'https://www.ilab-x.com/' },
  onlineRunner: { enabled: true, provider: 'jdoodle-handoff', url: 'https://www.jdoodle.com/api/redirect-to-post/execute-octave-matlab-online' }
};
export async function loadConfig() {
  const response = await fetch(new URL('../config.json', import.meta.url), { cache: 'no-store' });
  if (!response.ok) throw new Error('配置暂不可用，已进入本地预览。');
  return validateConfig(await response.json());
}
export function validateConfig(raw) {
  if (!raw || !['prototype', 'connected'].includes(raw.mode)) throw new Error('站点配置无效。');
  const containsSecret = value => value && typeof value === 'object' && Object.entries(value).some(([key, nested]) => /secret|password|private.?key|access.?token/i.test(key) || containsSecret(nested));
  if (containsSecret(raw)) throw new Error('前端配置不能包含服务端密钥。');
  const config = { ...DEFAULT_CONFIG, ...raw, ilab: { ...DEFAULT_CONFIG.ilab, ...raw.ilab }, onlineRunner: { ...DEFAULT_CONFIG.onlineRunner, ...raw.onlineRunner } };
  if (config.ilab.backendBaseUrl && !/^https:\/\//.test(config.ilab.backendBaseUrl) && !(['mock','sandbox'].includes(config.environment) && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(config.ilab.backendBaseUrl))) throw new Error('平台服务地址必须使用 HTTPS。');
  if (!/^https:\/\/(www\.)?jdoodle\.com\/api\/redirect-to-post\//.test(config.onlineRunner.url)) throw new Error('在线运行入口配置无效。');
  return config;
}
export function integrationReady(config) { return config.mode === 'connected' && config.ilab.enabled === true && Boolean(config.ilab.backendBaseUrl); }
export function readPortalCallback(href) {
  const url = new URL(href), ticket = url.searchParams.get('ticket');
  for (const key of ['ticket', 'token', 'access_token']) url.searchParams.delete(key);
  return { ticket, cleanUrl: url.pathname + url.search + url.hash };
}
export class IntegrationUnavailableError extends Error {
  constructor() { super('教学平台尚未连接。请先下载实验报告与代码，正式提交将在平台接通后开放。'); this.name = 'IntegrationUnavailableError'; }
}
const SESSION_KEY = 'math-lab.student.session';
export function clearSession() { try { sessionStorage.removeItem(SESSION_KEY); } catch {} }
export function sessionToken() { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } }
export async function callBackend(config, path, body, signal) {
  if (!integrationReady(config)) throw new IntegrationUnavailableError();
  const api=globalThis.courseAPI
  const guard=api?.config===config && path!==config.ilab.authPath ? api.identity : null
  if(guard&&!guard.valid())throw Object.assign(new Error('登录已失效，请保留草稿并从 iLAB 重新进入。'),{status:401})
  const token = sessionToken();
  const response = await fetch(`${config.ilab.backendBaseUrl.replace(/\/$/, '')}${path}`, { method: body === undefined ? 'GET' : 'POST', credentials: 'omit', keepalive:path==='/api/activity', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal });
  if(response.status===401 && token && token===sessionToken()){
    clearSession()
    guard?.expire()
  }
  const result = await response.json();
  if(response.status===429 && (path==='/api/activity'||path===config.ilab.submitPath))globalThis.courseAPI?.access?.pause();
  if (!response.ok || result.ok !== true) { const error = new Error(result.message || '服务未确认接收，请保留草稿后重试。'); error.status = response.status; throw error; }
  return result;
}
export async function authenticateTicket(config, ticket) {
  if (typeof ticket !== 'string' || !ticket || ticket.length > 16000) throw new Error('平台登录凭据无效，请从教学平台重新进入。');
  let result;
  try { result = await callBackend(config, config.ilab.authPath, { ticket }, AbortSignal.timeout(30000)); }
  catch (error) {
    if (error.message?.includes('登录未通过（接口返回码 4）')) throw new Error('iLAB 未接受本次登录票据（返回码 4），请勿重复打开旧链接。');
    if (error.name==='TimeoutError') throw new Error('身份验证超时。');
    if (error instanceof TypeError || error instanceof SyntaxError) throw new Error('无法连接实验服务，请检查网络。');
    throw error;
  }
  if (!result.student?.id || !result.student?.displayName) throw new Error('平台身份信息不完整，请重新进入。');
  if (typeof result.sessionToken !== 'string'||!result.sessionToken) throw new Error('服务未建立有效登录会话。');
  try { sessionStorage.setItem(SESSION_KEY, result.sessionToken); } catch { throw new Error('请允许当前标签页的会话存储后再登录。'); }
  return { id: String(result.student.id), displayName: String(result.student.displayName), username: result.student.username };
}
export async function restoreSession(config) {
  if (!integrationReady(config) || !sessionToken()) return null;
  try { const result = await callBackend(config, '/api/session',undefined,AbortSignal.timeout(12000)); return result.student || null; }
  catch (error) { if (error.status === 401) return null; throw error; }
}
export async function logout(config) { try { await callBackend(config, '/api/logout', {}); } finally { clearSession(); } }
export async function sendActivity(config,attemptId,kind,stepId,actions=[]){
  const access=globalThis.courseAPI?.access;
  if(access && access.state!=='active' && kind!=='stop'){
    if(kind==='start' && access.state==='released')await access.enter();
    else throw new Error('请先恢复实验席位。');
  }
  return callBackend(config,'/api/activity',{attemptId,kind,stepId,actions},AbortSignal.timeout(15000));
}
export async function listSubmissions(config, signal=AbortSignal.timeout(15000)) {
  const rows=new Map(), session=sessionToken();
  for(let page=1; ;page++){
    if(session!==sessionToken())throw Error('登录身份已变化，请重新打开学习记录。');
    const path='/api/submissions'+(page===1?'':'?page='+page);
    const {submissions,pagination}=await callBackend(config,path,undefined,signal);
    if(session!==sessionToken())throw Error('登录身份已变化，请重新打开学习记录。');
    if(!Array.isArray(submissions))throw Error('提交记录格式异常，请刷新重试。');
    for(const row of submissions)rows.set(row.id,row);
    if(!pagination || !submissions.length || !(page*pagination.limit<pagination.total))break;
    if(pagination.page!==page || !(pagination.limit>0))throw Error('提交记录分页异常，请刷新重试。');
  }
  return [...rows.values()];
}
export const getSubmission = async (config, id) => (await callBackend(config, `/api/submissions/${id}`)).submission;
export const retrySync = (config, id) => callBackend(config, `/api/submissions/${id}/sync`, {});
export async function submitSnapshot(config, snapshot) {
  let result;
  try {
    result = await callBackend(config, config.ilab.submitPath, { snapshot }, AbortSignal.timeout(30000));
    if (result.accepted !== true || typeof result.receiptId !== 'string' || !result.receiptId) throw new Error('平台暂未提供有效接收回执，请核对提交记录。');
  } catch(error) {
    if (error.status>=400 && error.status<500 && error.status!==408) throw error;
    // Recover a lost reply by reading the exact submission, never repeating the POST.
    const signal=AbortSignal.timeout(10000);
    try {
      const submissions=await listSubmissions(config,signal);
      const row=submissions.find(s=>s.attemptId===snapshot.attemptId && s.experimentId===snapshot.experimentId);
      if(!row?.id || !snapshot.snapshotId)throw error;
      const {submission}=await callBackend(config,'/api/submissions/'+encodeURIComponent(row.id),undefined,signal);
      const saved=submission.snapshot;
      if(submission.id!==row.id || saved?.snapshotId!==snapshot.snapshotId || saved.attemptId!==snapshot.attemptId || saved.experimentId!==snapshot.experimentId)throw error;
      result={receiptId:row.id,receivedAt:row.submittedAt,status:submission.status,destination:'review-database'};
    } catch {throw error;}
  }
  globalThis.courseAPI?.access?.stop();
  return { receiptId: result.receiptId, receivedAt: result.receivedAt || Date.now(), destination: result.destination, status: result.status };
}

export async function sendVisit(config,body){
  const token=sessionToken();
  const res=await fetch(config.ilab.backendBaseUrl+'/api/visits',{method:'POST',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  if(!res.ok)throw Error('统计暂不可用');
  return res.json();
}
