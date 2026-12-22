import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { readConfig } from './config.mjs';
import { openDatabase } from './db.mjs';
import { createService } from './service.mjs';
import { createIlabClient, createMockIlab } from './ilab.mjs';
import { ApiError } from './model.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
export async function createApplication(config, overrides = {}) {
  if (!config.key) {
    if (config.mode !== 'mock') throw new Error('缺少令牌加密密钥。');
    const keyPath = resolve(root, 'backend/data/mock-token-key');
    try { config.key = await readFile(keyPath); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await mkdir(resolve(root, 'backend/data'), { recursive: true, mode: 0o700 });
      const key = randomBytes(32);
      try { await writeFile(keyPath, key, { flag: 'wx', mode: 0o600 }); config.key = key; }
      catch (writeError) { if (writeError.code !== 'EEXIST') throw writeError; config.key = await readFile(keyPath); }
    }
  }
  const db = overrides.db || openDatabase(config.database);
  const service = createService({ db, config, adapter: overrides.adapter || (config.mode === 'mock' ? createMockIlab(overrides.now) : createIlabClient(config)), now: overrides.now });
  await service.bootstrapTeacher(config.teacherUsername, config.teacherPassword);
  const attempts = new Map();
  function rateLimit(key, max) {
    const time = Date.now(), entry = attempts.get(key);
    if (!entry || entry.until < time) attempts.set(key, { count: 1, until: time + 15 * 60 * 1000 });
    else { entry.count++; if (entry.count > max) throw new ApiError(429, '尝试次数过多，请稍后重试。'); }
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < time) attempts.delete(k);
    if (attempts.size > 10000) throw new ApiError(429, '服务繁忙，请稍后重试。');
  }
  async function jsonBody(req) {
    if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new ApiError(415, '请使用 JSON 请求。');
    let size = 0; const chunks = [];
    for await (const chunk of req) { size += chunk.length; if (size > 3_000_000) throw new ApiError(413, '请求内容过大。'); chunks.push(chunk); }
    try { const body = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error(); return body; }
    catch { throw new ApiError(400, '请求格式无效。'); }
  }
  const server = createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https:; form-action 'self' https://www.jdoodle.com; frame-ancestors 'none'; base-uri 'self'");
    try {
      const url = new URL(req.url, config.publicOrigin), path = url.pathname, origin = req.headers.origin;
      if (path.startsWith('/api/')) {
        if (origin && !config.allowedOrigins.includes(origin)) throw new ApiError(403, '该网站来源未获授权。');
        if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600' }); return res.end();
        }
        const method = req.method;
        if (path === '/api/health' && method === 'GET') return send(200, { ok: true, environment: config.mode, projectId: config.projectId });
        if (path === '/api/ilab/auth' && method === 'POST') {
          rateLimit(`ticket:${req.socket.remoteAddress}`, 300);
          const body = await jsonBody(req);
          return send(200, await service.loginTicket(body.ticket));
        }
        if (path === '/api/teacher/login' && method === 'POST') {
          const body = await jsonBody(req);
          rateLimit(`teacher:${req.socket.remoteAddress}:${String(body.username).slice(0, 80)}`, 10);
          return send(200, await service.loginTeacher(body.username, body.password));
        }
        const token = (req.headers.authorization || '').match(/^Bearer ([A-Za-z0-9_-]+)$/)?.[1];
        const user = service.authenticateSession(token, path.startsWith('/api/teacher/') ? 'teacher' : undefined);
        if (path === '/api/session' && method === 'GET') return send(200, { ok: true, student: user.role === 'student' ? { id: user.id, displayName: user.display_name, username: user.username } : null, teacher: user.role === 'teacher' ? { id: user.id, displayName: user.display_name } : null, environment: config.mode });
        if (path === '/api/logout' && method === 'POST') { service.logout(token); return send(200, { ok: true }); }
        if (path === '/api/activity' && method === 'POST') {
          if (user.role !== 'student') throw new ApiError(403, '需要学生身份。');
          const body = await jsonBody(req); service.activity(user, body.attemptId, body.kind, body.stepId); return send(200, { ok: true, progress: service.progress(user, body.attemptId) });
        }
        if (path === '/api/ilab/submissions' && method === 'POST') {
          if (user.role !== 'student') throw new ApiError(403, '需要学生身份。');
          const body = await jsonBody(req), submission = service.submit(user, body.snapshot);
          return send(200, { ok: true, accepted: true, destination: 'review-database', ...submission });
        }
        if ((path === '/api/submissions' || path === '/api/teacher/submissions') && method === 'GET') return send(200, { ok: true, ...service.listPage(user, { page:Number(url.searchParams.get('page') || 1), limit:Number(url.searchParams.get('limit') || (user.role === 'student' ? 100 : 25)), search:url.searchParams.get('search') || '', status:url.searchParams.get('status') || '' }) });
        if (path === '/api/teacher/audit' && method === 'GET') return send(200, { ok: true, ...service.auditLog(user,{page:Number(url.searchParams.get('page') || 1)}) });
        const match = path.match(/^\/api\/(?:teacher\/)?submissions\/([A-Za-z0-9_-]+)(?:\/(grade|sync|report))?$/);
        if (match) {
          const [, id, action] = match;
          if (!action && method === 'GET') return send(200, { ok: true, submission: service.detail(user, id) });
          if (action === 'grade' && method === 'POST') return send(200, { ok: true, submission: service.grade(user, id, await jsonBody(req)) });
          if (action === 'sync' && method === 'POST') return send(200, { ok: true, submission: await service.sync(user, id) });
          if (action === 'report' && method === 'GET') { const report = service.report(user, id); res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${id}.txt"` }); return res.end(report); }
        }
        throw new ApiError(404, '未找到接口。');
      }
      if (!config.serveFrontend || req.method !== 'GET') throw new ApiError(404, '未找到页面。');
      if (path === '/config.json') {
        const base = JSON.parse(await readFile(resolve(root, 'config.json'), 'utf8'));
        return send(200, { ...base, mode: 'connected', environment: config.mode, ilab: { ...base.ilab, enabled: true, backendBaseUrl: config.publicOrigin } });
      }
      const requested = path.endsWith('/') ? `${path}index.html` : path;
      const file = resolve(root, 'dist', `.${requested}`), dist = resolve(root, 'dist');
      if (!file.startsWith(`${dist}${sep}`) || !mime[extname(file)] || /(?:^|[\\/])\./.test(requested)) throw new ApiError(404, '未找到资源。');
      let contents; try { contents = await readFile(file); } catch { throw new ApiError(404, '资源尚未构建，请先运行 npm run build。'); }
      res.writeHead(200, { 'Content-Type': mime[extname(file)] }); res.end(contents);
    } catch (error) { send(error.status || 502, { ok: false, message: error.status || error.kind ? error.message : '服务暂不可用，请联系管理员。' }); }
  });
  server.requestTimeout = 30000; server.headersTimeout = 15000;
  return { server, service, db };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = readConfig(), app = await createApplication(config);
  app.server.listen(config.port, config.host, () => console.log(`实验后端已启动：${config.publicOrigin}（${config.mode}）`));
  let processing = false;
  const queueTimer = setInterval(async () => { if (processing) return; processing = true; try { await app.service.processPending(); } finally { processing = false; } }, 15000);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { clearInterval(queueTimer); app.server.close(() => { app.db.close(); process.exit(0); }); });
}
