import { createMetrics } from './metrics.mjs';
import { createRouter } from './routes.mjs';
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
const mime = { '.pdf':'application/pdf', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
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
  let last=0;
  const metrics=createMetrics({...db,bytes:()=>db.get('PRAGMA page_count').page_count*db.get('PRAGMA page_size').page_size,
    takeCounts(){const n=db.get('SELECT total_changes() n').n, writes=n-last;last=n;return {writes,reads:0};}},overrides.now);
  const route = createRouter(service, config, metrics);
  const server = createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https:; form-action 'self' https://www.jdoodle.com; frame-ancestors 'none'; base-uri 'self'");
    try {
      const url = new URL(req.url, config.publicOrigin), path = url.pathname, origin = req.headers.origin;
      if (path.startsWith('/api/')) {
        if (origin && !config.allowedOrigins.includes(origin)) throw new ApiError(403, '该网站来源未获授权。');
        if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600' }); return res.end();
        }
        try { return await route({ req, res, url, path, send }); } finally { metrics.record(); }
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
