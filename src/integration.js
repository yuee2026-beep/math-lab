export const DEFAULT_CONFIG = {
  mode: 'prototype', siteName: '模境实验室',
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
  if (config.ilab.backendBaseUrl && !/^https:\/\//.test(config.ilab.backendBaseUrl)) throw new Error('平台服务地址必须使用 HTTPS。');
  if (!/^https:\/\/(www\.)?jdoodle\.com\/api\/redirect-to-post\//.test(config.onlineRunner.url)) throw new Error('在线运行入口配置无效。');
  return config;
}
export function integrationReady(config) { return config.mode === 'connected' && config.ilab.enabled === true && Boolean(config.ilab.backendBaseUrl); }
export class IntegrationUnavailableError extends Error {
  constructor() { super('教学平台尚未连接。请先下载实验报告与代码，正式提交将在平台接通后开放。'); this.name = 'IntegrationUnavailableError'; }
}
export async function callBackend(config, path, body, signal) {
  if (!integrationReady(config)) throw new IntegrationUnavailableError();
  const response = await fetch(`${config.ilab.backendBaseUrl.replace(/\/$/, '')}${path}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  const result = await response.json();
  if (!response.ok || result.ok !== true) throw new Error(result.message || '平台未确认接收，请保留草稿后重试。');
  return result;
}
export async function authenticateTicket(config, ticket) {
  if (typeof ticket !== 'string' || !ticket || ticket.length > 16000) throw new Error('平台登录凭据无效，请从教学平台重新进入。');
  const result = await callBackend(config, config.ilab.authPath, { ticket }, AbortSignal.timeout(15000));
  if (!result.student?.id || !result.student?.displayName) throw new Error('平台身份信息不完整，请重新进入。');
  return { id: String(result.student.id), displayName: String(result.student.displayName) };
}
export async function submitSnapshot(config, snapshot) {
  const result = await callBackend(config, config.ilab.submitPath, { snapshot }, AbortSignal.timeout(30000));
  if (result.accepted !== true || typeof result.receiptId !== 'string' || !result.receiptId) throw new Error('平台暂未提供有效接收回执，请核对提交记录。');
  return { receiptId: result.receiptId, receivedAt: result.receivedAt || Date.now() };
}
