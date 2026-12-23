import { createMetrics, meteredDatabase } from './metrics.mjs';
import { DurableObject } from 'cloudflare:workers';
import { workerCredentials } from './teacher-credentials.mjs';
import { schema } from './schema.mjs';
import { createService } from './service.mjs';
import { createRouter } from './routes.mjs';
import { createIlabClient } from './ilab.mjs';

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
    if(request.method==='OPTIONS')response.headers.set('Access-Control-Max-Age','7200');
    response.headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
    response.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    return response;
  }
};

export class Lab extends DurableObject {
  // Internal RPC only. Restrict requests to the official v2 operations, without forwarding browser headers.
  async platformRequest(href, method, contentType, body) {
    const url=new URL(href);
    if(url.origin!=='https://www.ilab-x.com' || !['/open/api/v2/token','/open/api/v2/token/refresh','/open/api/v2/data_upload','/open/api/v2/attachment_upload','/open/api/v2/data_get'].includes(url.pathname)) throw Error('Invalid platform endpoint');
    return fetch(url,{method,headers:contentType?{'Content-Type':contentType}:{},body,redirect:'manual',signal:AbortSignal.timeout(20000)});
  }
  constructor(ctx,env) {
    super(ctx,env);
    if(ctx.id.equals(env.LAB.idFromName('ilab-apac')))return;
    if (!env.TOKEN_ENCRYPTION_KEY || !/^[a-f0-9]{64}$/.test(env.TEACHER_KEY_HASH)) return;
    const sql = ctx.storage.sql;
    sql.exec(schema);
    const db = meteredDatabase({transaction:fn=>ctx.storage.transactionSync(fn)},
      (q,...a)=>sql.exec(q,...a),()=>sql.databaseSize);
    this.metrics=createMetrics(db);
    const ready = env.ILAB_PRODUCTION_APPROVED === 'true' && env.ILAB_APPID && env.ILAB_APPID !== '10000' && env.ILAB_SECRET;
    const config = {mode:ready?'production':'pending',projectId:'14447',
      key:Buffer.from(env.TOKEN_ENCRYPTION_KEY,'base64'),sessionMs:8*3600000,
      appid:env.ILAB_APPID,secret:env.ILAB_SECRET,upstream:'https://www.ilab-x.com',
      projectTitle:'AI-Assisted Engineering Modeling and Optimization Design'};
    this.ready = Boolean(ready);
    this.service = createService({db,config,adapter:ready?createIlabClient(config,(url,options)=>
        env.LAB.getByName('ilab-apac',{locationHint:'apac'}).platformRequest(url.href,options.method||'GET',options.headers?.['Content-Type'],options.body)):null,
      ...workerCredentials(db,env.TEACHER_KEY_HASH)});
    this.route = createRouter(this.service,config,this.metrics);
  }
  async fetch(request) {
    const url = new URL(request.url), path = url.pathname;
    if (!this.route || (!this.ready && !['/api/health','/api/session','/api/logout','/api/teacher/login','/api/teacher/setup','/api/teacher/password','/api/teacher/submissions','/api/teacher/audit','/api/teacher/metrics','/api/visits'].includes(path))) return fail();
    const req = {method:request.method,headers:Object.fromEntries(request.headers),
      socket:{remoteAddress:request.headers.get('CF-Connecting-IP') || 'unknown'},
      async *[Symbol.asyncIterator]() { if(request.body) yield* request.body; }};
    let init;
    const res = {writeHead(status,headers){init={status,headers};},end(body){return new Response(body,init);}};
    const send = (status,data)=>Response.json(data,{status});
    try {
      if(!this.alarmChecked) {
        this.alarmChecked=true;
        if(await this.ctx.storage.getAlarm()===null) await this.ctx.storage.setAlarm(Date.now()+60000);
      }
      const response = await this.route({req,res,url,path,send});
      if (response.ok && this.ready && (path.endsWith('/grade') || path === '/api/ilab/auth')) await this.ctx.storage.setAlarm(Date.now()+1000);
      return response;
    } catch(error) {
      return send(error.status || 502,{ok:false,message:error.status || error.kind ? error.message : '服务暂不可用，请联系管理员。'});
    } finally { try {this.metrics.record();} catch {} }
  }
  async alarm() {
    await this.ctx.storage.setAlarm((Math.floor(Date.now()/86400000)+1)*86400000+60000);
    if (this.ready) {
      await this.service.processPending();
      if (this.ctx.storage.sql.exec("SELECT 1 FROM outbox WHERE state='queued' LIMIT 1").toArray().length)
        await this.ctx.storage.setAlarm(Date.now()+30000);
    }
    this.metrics.cleanup();
    this.metrics.record();
  }
}
