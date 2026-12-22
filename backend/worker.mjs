import { DurableObject } from 'cloudflare:workers';
import { timingSafeEqual } from 'node:crypto';
import { schema } from './schema.mjs';
import { createService } from './service.mjs';
import { createRouter } from './routes.mjs';
import { createIlabClient } from './ilab.mjs';
import { digest } from './security.mjs';

const site = 'https://yuee2026-beep.github.io';
const fail = () => Response.json({ok:false,message:'实验服务尚未就绪。'},{status:503});
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin && origin !== site) return new Response(null,{status:403});
    if (!new URL(request.url).pathname.startsWith('/api/')) return new Response(null,{status:404});
    let result;
    try {
      result = request.method === 'OPTIONS' ? new Response(null,{status:204}) :
        await env.LAB.getByName('project-14447').fetch(request);
    } catch { result = fail(); }
    const response = new Response(result.body,result);
    response.headers.set('Cache-Control','no-store');
    response.headers.set('X-Content-Type-Options','nosniff');
    response.headers.set('Access-Control-Allow-Origin',site);
    response.headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
    response.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    return response;
  }
};

export class Lab extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    if (!env.TOKEN_ENCRYPTION_KEY || !/^[a-f0-9]{64}$/.test(env.TEACHER_KEY_HASH)) return;
    const sql = ctx.storage.sql;
    sql.exec(schema);
    const db = {
      get:(q,...args)=>sql.exec(q,...args).toArray()[0],
      all:(q,...args)=>sql.exec(q,...args).toArray(),
      run:(q,...args)=>({changes:sql.exec(q,...args).rowsWritten}),
      transaction:fn=>ctx.storage.transactionSync(fn)
    };
    const ready = env.ILAB_PRODUCTION_APPROVED === 'true' && env.ILAB_APPID && env.ILAB_APPID !== '10000' && env.ILAB_SECRET;
    const config = {mode:ready?'production':'pending',projectId:'14447',
      key:Buffer.from(env.TOKEN_ENCRYPTION_KEY,'base64'),sessionMs:8*3600000,
      appid:env.ILAB_APPID,secret:env.ILAB_SECRET,upstream:'https://www.ilab-x.com',
      projectTitle:'AI-Assisted Engineering Modeling and Optimization Design'};
    // The teacher key is a generated 256-bit random credential, never a chosen password.
    // Invalidate prior teacher logins on first migration and every credential rotation.
    const version = digest(env.TEACHER_KEY_HASH);
    db.transaction(() => {
      const teacher = db.get("SELECT password_hash FROM users WHERE id='teacher:teacher'");
      if (teacher?.password_hash === version) return;
      db.run("DELETE FROM sessions WHERE user_id='teacher:teacher'");
      db.run("INSERT INTO users VALUES('teacher:teacher','teacher','教师','teacher',?,?) ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash", version, Date.now());
    });
    this.ready = Boolean(ready);
    this.service = createService({db,config,adapter:ready?createIlabClient(config):null,
      verifyTeacher:async key=>timingSafeEqual(Buffer.from(digest(key)),Buffer.from(env.TEACHER_KEY_HASH))});
    this.route = createRouter(this.service,config);
  }
  async fetch(request) {
    const url = new URL(request.url), path = url.pathname;
    if (!this.route || (!this.ready && !['/api/health','/api/session','/api/logout','/api/teacher/login','/api/teacher/submissions','/api/teacher/audit'].includes(path))) return fail();
    const req = {method:request.method,headers:Object.fromEntries(request.headers),
      socket:{remoteAddress:request.headers.get('CF-Connecting-IP') || 'unknown'},
      async *[Symbol.asyncIterator]() { if(request.body) yield* request.body; }};
    let init;
    const res = {writeHead(status,headers){init={status,headers};},end(body){return new Response(body,init);}};
    const send = (status,data)=>Response.json(data,{status});
    try {
      const response = await this.route({req,res,url,path,send});
      if (this.ready && (path.endsWith('/grade') || path === '/api/ilab/auth')) await this.ctx.storage.setAlarm(Date.now()+1000);
      return response;
    } catch(error) {
      return send(error.status || 502,{ok:false,message:error.status || error.kind ? error.message : '服务暂不可用，请联系管理员。'});
    }
  }
  async alarm() {
    if (!this.ready) return;
    await this.service.processPending();
    if (this.ctx.storage.sql.exec("SELECT 1 FROM outbox WHERE state='queued' LIMIT 1").toArray().length)
      await this.ctx.storage.setAlarm(Date.now()+30000);
  }
}
