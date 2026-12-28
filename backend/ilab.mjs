import { createHash } from 'node:crypto';
export const ilabSignature = (value, appid, secret) => createHash('md5').update(value + appid + secret, 'utf8').digest('hex').toUpperCase();
export class IlabError extends Error {
  constructor(message, kind = 'upstream', code = null) { super(message); this.kind = kind; this.code = code; }
}
export function createIlabClient(config, fetchImpl = fetch) {
  async function request(path, params, options = {}, allowData = false) {
    const url = new URL(path, config.upstream);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    let response, data;
    try {
      // Workerd with our compatibility date rejects redirect: 'error' before sending.
      // Never follow a redirect carrying a ticket, signature, token or report.
      response = await fetchImpl(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error('http');
      const body = await response.text();
      if (body.length > 4_000_000) throw new Error('size');
      data = JSON.parse(body);
    } catch (error) {
      if (path.endsWith('/token')) {
        const reason = error?.name === 'TimeoutError' ? '连接超时' : !response ? '无法连接平台' :
          !response.ok ? '平台 HTTP ' + response.status : '平台响应格式异常';
        throw new IlabError('iLAB 登录未完成（' + reason + '）。', 'unknown');
      }
      throw new IlabError('iLAB 请求未获确认，请保留记录并查询接收状态。', 'unknown');
    }
    if (allowData && Array.isArray(data.data) && (data.code === undefined || data.code === 0)) return data;
    if (data.code !== 0) {
      const isToken = path.endsWith('/token') || path.endsWith('/refresh');
      const authFailure = isToken || (path.endsWith('data_upload') && [2, 5, 18].includes(data.code)) || (path.endsWith('data_get') && [3, 5].includes(data.code)) || (path.endsWith('attachment_upload') && [3, 5].includes(data.code));
      throw new IlabError(`iLAB ${isToken ? "登录未通过" : "未确认接收"}（接口返回码 ${Number.isInteger(data.code) ? data.code : '未知'}）。`, authFailure ? 'reauth' : 'upstream', data.code);
    }
    return data;
  }
  function credential(data) {
    if (typeof data.access_token !== 'string' || !Number.isFinite(data.expires_time)) throw new IlabError('iLAB 返回的令牌字段不完整。');
    return { current: data.access_token, expiresAt: data.expires_time };
  }
  return {
    async authenticate(ticket) {
      const data = await request('/open/api/v2/token', { ticket, appid: config.appid, signature: ilabSignature(ticket, config.appid, config.secret) });
      if (typeof data.un !== 'string' || !data.un || typeof data.dis !== 'string' || !data.dis) throw new IlabError('iLAB 返回的学生身份不完整。');
      return { username: data.un, displayName: data.dis, ...credential(data) };
    },
    async refresh(original) { return credential(await request('/open/api/v2/token/refresh', { access_token: original, appid: config.appid, signature: ilabSignature(original, config.appid, config.secret) })); },
    async find(token, originId) {
      // The official public sandbox times out with the optional username filter.
      // The service verifies the matched record's username before accepting it.
      const data = await request('/open/api/v2/data_get', { access_token: token, appid: config.appid, signature: ilabSignature(token, config.appid, config.secret), start: 1, originId }, {}, true);
      if (!Array.isArray(data.data)) throw new IlabError('iLAB 查询未返回有效记录列表。');
      return data.data.find(row => row.originId === originId) || null;
    },
    async upload(token, payload) {
      const data = await request('/open/api/v2/data_upload', { access_token: token }, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(payload) });
      if (!data.id || !['string', 'number'].includes(typeof data.id)) throw new IlabError('iLAB 结果接口未返回有效回执。', 'unknown');
      return String(data.id);
    },
    async attach(token, originId, report, title='人口预测') {
      const data = await request('/open/api/v2/attachment_upload', { access_token: token, appid: config.appid, originId, filename: `${originId}.txt`, title: title+'实验报告与教师评阅', remarks: '包含最终源码、观察与教师评阅' }, { method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: report });
      if (!data.id || !['string', 'number'].includes(typeof data.id)) throw new IlabError('iLAB 报告接口未返回有效回执。', 'unknown');
      return String(data.id);
    }
  };
}
export function createMockIlab(now = Date.now) {
  const records = new Map();
  return {
    records,
    async authenticate(ticket) {
      if (!/^demo:(student_a|student_b)$/.test(ticket)) throw new IlabError('模拟票据无效。', 'reauth');
      const username = ticket.slice(5);
      return { username, displayName: username === 'student_a' ? '演示学生甲' : '演示学生乙', current: `mock:${username}`, expiresAt: now() + 86400000 };
    },
    async refresh(original) { return { current: original, expiresAt: now() + 86400000 }; },
    async find(_token, id) { return records.get(id) || null; },
    async upload(_token, payload) { records.set(payload.originId, structuredClone(payload)); return `mock_result_${payload.originId}`; },
    async attach(_token, id) { records.get(id).attachment = `mock_report_${id}`; return `mock_report_${id}`; }
  };
}
