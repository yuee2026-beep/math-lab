import { ApiError } from './model.mjs';
export function createRouter(service, config, metrics) {
  const attempts = new Map();
  function rateLimit(key, max) {
    const time = Date.now(), entry = attempts.get(key);
    if (!entry || entry.until < time) attempts.set(key, { count: 1, until: time + 15 * 60 * 1000 });
    else { entry.count++; if (entry.count > max) throw new ApiError(429, '尝试次数过多，请稍后重试。'); }
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < time) attempts.delete(k);
    if (attempts.size > 10000) throw new ApiError(429, '服务繁忙，请稍后重试。');
  }
  async function jsonBody(req,limit=3_000_000) {
    if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new ApiError(415, '请使用 JSON 请求。');
    let size = 0; const chunks = [];
    for await (const chunk of req) { size += chunk.length; if (size > limit) throw new ApiError(413, '请求内容过大。'); chunks.push(chunk); }
    try { const body = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error(); return body; }
    catch { throw new ApiError(400, '请求格式无效。'); }
  }
  return async function route({req,res,url,path,send}) {
    const method = req.method;
    if (path === '/api/health' && method === 'GET') return send(200, { ok: true, environment: config.mode, projectId: config.projectId });
    if (path === '/api/ilab/auth' && method === 'POST') {
      rateLimit(`ticket:${req.socket.remoteAddress}`, 300);
      const body = await jsonBody(req);
      return send(200, await service.loginTicket(body.ticket));
    }
    if (['/api/teacher/login','/api/teacher/setup'].includes(path) && method === 'POST') {
      const body = await jsonBody(req);
      rateLimit(`teacher:${req.socket.remoteAddress}:${String(body.username).slice(0, 80)}`, 10);
      if (path.endsWith('/setup')) return send(200, await service.setupTeacher(body));
      return send(200, await service.loginTeacher(body.username, body.password));
    }
    const token = (req.headers.authorization || '').match(/^Bearer ([A-Za-z0-9_-]+)$/)?.[1];
    if (path === '/api/visits' && method === 'POST') {
      rateLimit('visits:'+req.socket.remoteAddress,600);
      const auth=token ? service.authenticateSession(token,'student') : null;
      return send(200,{ok:true,accepted:metrics.visit(await jsonBody(req,2048),Boolean(auth))});
    }
    const user = service.authenticateSession(token, path.startsWith('/api/teacher/') ? 'teacher' : undefined);
    if(path==='/api/teacher/ai' && method==='GET')return send(200,{ok:true,stats:service.aiTotals(),recent:service.aiRecent()});
    if(path==='/api/student/ai' && method==='POST'){
      rateLimit('ai:'+user.id,240);
      return send(200,{ok:true,...service.aiRecord(user,await jsonBody(req,2048))});
    }
    if (path === '/api/teacher/seats' && method === 'GET') return send(200,{ok:true,...service.seatCounts()});
    if (path === '/api/teacher/metrics' && method === 'GET') return send(200,{ok:true,...metrics.report()});
    if (path === '/api/teacher/password' && method === 'POST') {
      rateLimit('change:'+user.id,10);
      return send(200,await service.changePassword(user,await jsonBody(req)));
    }
    if (path === '/api/session' && method === 'GET') return send(200, { ok: true, student: user.role === 'student' ? { id: user.id, displayName: user.display_name, username: user.username } : null, teacher: user.role === 'teacher' ? { id: user.id, displayName: user.display_name } : null, environment: config.mode });
    if (path === '/api/logout' && method === 'POST') { service.logout(token); return send(200, { ok: true }); }
    if (path === '/api/student/access' && method === 'POST') {
      const {action,age}=await jsonBody(req,512);
      return send(200,{ok:true,...service.studentAccess(user,action,age)});
    }
    if (path === '/api/activity' && method === 'POST') {
      if (user.role !== 'student') throw new ApiError(403, '需要学生身份。');
      const body = await jsonBody(req); service.activity(user, body.attemptId, body.kind, body.stepId, body.actions); return send(200, { ok: true, progress: service.progress(user, body.attemptId), lab5WeightCount: 2 });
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
  };
}
