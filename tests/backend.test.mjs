import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openDatabase } from '../backend/db.mjs';
import { readConfig } from '../backend/config.mjs';
import { createService } from '../backend/service.mjs';
import { createApplication } from '../backend/server.mjs';
import { createIlabClient, createMockIlab, IlabError } from '../backend/ilab.mjs';
import { tokenVault } from '../backend/security.mjs';
import { LEARNING_STEPS } from '../src/content.js';
const teacherPassword='SyntheticTestPassword_2026';
const emptyAi=()=>({confirmed:true,ai_call_count:0,ai_models_used:[],ai_usage_scenarios:[],ai_remark:''});
async function setup(t, {file=':memory:', adapter: custom}={}) {
  let clock=Date.now();
  const config={...readConfig({}),database:file,key:randomBytes(32),teacherUsername:'teacher_test',teacherPassword};
  const db=openDatabase(file), mock=createMockIlab(()=>clock), adapter=custom ? custom(mock) : mock;
  const service=createService({db,config,adapter,now:()=>clock});
  await service.bootstrapTeacher(config.teacherUsername,teacherPassword);
  const studentLogin=await service.loginTicket('demo:student_a'), otherLogin=await service.loginTicket('demo:student_b'), teacherLogin=await service.loginTeacher(config.teacherUsername,teacherPassword);
  const student=service.authenticateSession(studentLogin.sessionToken,'student'), other=service.authenticateSession(otherLogin.sessionToken,'student'), teacher=service.authenticateSession(teacherLogin.sessionToken,'teacher');
  t.after(()=>db.close());
  const advance=ms=>clock+=ms;
  function input(attemptId='attempt_test') { return {schemaVersion:1,experimentId:1,attemptId,snapshotId:attemptId+'_snapshot',student:{id:other.id},evaluation:{score:100},answers:['a','b','c','d'].map(taskId=>({taskId,code:`% synthetic test ${taskId}\nx=1;`,observation:'Synthetic observation'})),aiUsage:emptyAi()}; }
  function progress(attemptId) { for(const [id] of LEARNING_STEPS) { service.activity(student,attemptId,'start',id); advance(1500); } service.activity(student,attemptId,'stop'); }
  function submit(attemptId='attempt_test') { progress(attemptId); return service.submit(student,input(attemptId)); }
  function grade(id,reviewAI=false) { const detail=service.detail(teacher,id); return service.grade(teacher,id,{reviewAI,confirmFinal:true,score:83,feedback:'Synthetic teacher feedback <script>not HTML</script>',steps:detail.snapshot.learningSteps.map(step=>({id:step.id,score:83}))}); }
  return {config,db,mock,adapter,service,student,other,teacher,studentLogin,teacherLogin,input,progress,submit,grade,advance};
}
test('student identity is server-bound; imports cannot forge measured steps or teacher privileges',async t=>{
  const f=await setup(t);
  const fake=f.input(); fake.learningSteps=LEARNING_STEPS.map(([id])=>({id,timeUsed:100}));
  assert.throws(()=>f.service.submit(f.student,fake),/十个/);
  assert.throws(()=>f.service.authenticateSession(f.studentLogin.sessionToken,'teacher'),/权限/);
  const s=f.submit();
  assert.equal(s.student.id,f.student.id);
  assert.equal(s.grade,null);
  assert.equal(f.service.list(f.other).length,0);
  assert.throws(()=>f.service.detail(f.other,s.id),/未找到/);
  assert.throws(()=>f.service.grade(f.student,s.id,{}),/教师/);
  const sealed=f.db.get('SELECT sealed FROM platform_tokens WHERE user_id=?',f.student.id).sealed;
  assert.equal(sealed.includes('mock:'),false);
  assert.equal(f.db.get('SELECT hash FROM sessions WHERE user_id=?',f.student.id).hash.includes(f.studentLogin.sessionToken),false);
});
test('server timings cap idle gaps and final snapshots are immutable and idempotent',async t=>{
  const f=await setup(t); f.service.activity(f.student,'idle','start','a-theory'); f.advance(600000); f.service.activity(f.student,'idle','stop');
  assert.equal(f.db.get('SELECT elapsed_ms FROM learning_steps WHERE attempt_id=?','idle').elapsed_ms,120000);
  const s=f.submit(), retry=f.input(); retry.answers[0].code='changed after freezing';
  assert.equal(f.service.submit(f.student,retry).id,s.id);
  assert.match(f.service.detail(f.student,s.id).snapshot.answers[0].code,/synthetic/);
  assert.throws(()=>f.service.submit(f.student,{...retry,snapshotId:'new_snapshot'}),/已有/);
  f.grade(s.id); assert.throws(()=>f.grade(s.id),/锁定/);
});

test('iLAB step duration follows the recorded time window while preserving active time across revisits',async t=>{
  const f=await setup(t),attempt='revisited_attempt';
  f.service.activity(f.student,attempt,'start','data-observe');f.advance(2500);
  f.service.activity(f.student,attempt,'stop');f.advance(300000);
  f.service.activity(f.student,attempt,'start','data-observe');f.advance(1500);
  f.service.activity(f.student,attempt,'stop');
  f.progress(attempt);const s=f.service.submit(f.student,f.input(attempt));f.grade(s.id);
  const original=f.service.detail(f.teacher,s.id).snapshot.learningSteps.find(step=>step.id==='data-observe');
  const payload=JSON.parse(f.db.get('SELECT payload FROM outbox WHERE submission_id=?',s.id).payload);
  const step=payload.steps.find(item=>item.title===original.title);
  assert.equal(step.startTime,original.startTime);assert.equal(step.endTime,original.endTime);
  assert.equal(step.timeUsed,Math.floor((original.endTime-original.startTime)/1000));
  assert.equal(step.ext_data.activeTimeUsed,original.timeUsed);
  assert.ok(step.timeUsed>original.timeUsed);
  assert.ok(step.remarks.includes('有效活动用时'));
  await f.service.sync(f.teacher,s.id);assert.equal(f.service.detail(f.student,s.id).grade.score,83);
});
test('AI declarations and complete teacher step scores are required; client scores stay untrusted',async t=>{
  const f=await setup(t); f.progress('attempt_test');
  for(const ai of [{...emptyAi(),confirmed:false},{...emptyAi(),ai_call_count:2},{...emptyAi(),ai_call_count:-1}]) assert.throws(()=>f.service.submit(f.student,{...f.input(),aiUsage:ai}),/AI/);
  const ai={confirmed:true,ai_call_count:2,ai_models_used:[{model:'Synthetic model',version:'1',deployment:'本地运行'}],ai_usage_scenarios:['Synthetic test'],ai_remark:'Synthetic declaration'};
  const s=f.service.submit(f.student,{...f.input(),aiUsage:ai});
  assert.throws(()=>f.service.grade(f.teacher,s.id,{confirmFinal:true,score:101,feedback:'test',steps:[]}),/范围/);
  assert.throws(()=>f.service.grade(f.teacher,s.id,{confirmFinal:true,score:80,feedback:'test',steps:[]}),/步骤/);
  f.grade(s.id,true); await f.service.sync(f.teacher,s.id);
  const payload=f.mock.records.get(s.id);
  assert.equal(payload.status,1); assert.equal(payload.score,83); assert.equal(payload.steps.length,12);
  assert.equal(payload.ai_data.confirmed,undefined); assert.equal(payload.ai_data.ai_call_count,2);
});
test('report failure preserves result receipt and retry sends only the missing report',async t=>{
  let uploads=0, attaches=0;
  const f=await setup(t,{adapter:mock=>({...mock,upload:async(...args)=>{uploads++;return mock.upload(...args);},attach:async(...args)=>{attaches++;if(attaches===1)throw new IlabError('Synthetic timeout','unknown');return mock.attach(...args);}})});
  const s=f.submit(); f.grade(s.id);
  let detail=await f.service.sync(f.teacher,s.id);
  assert.equal(detail.sync.state,'unknown'); assert.ok(detail.sync.resultReceipt); assert.equal(detail.sync.reportReceipt,null);
  detail=await f.service.sync(f.teacher,s.id);
  assert.equal(detail.sync.state,'synced'); assert.ok(detail.sync.reportReceipt); assert.equal(uploads,1); assert.equal(attaches,2);
});

test('attachmentId returned by the official sandbox reconciles a lost report receipt without re-uploading',async t=>{
  let attaches=0;
  const f=await setup(t,{adapter:mock=>({...mock,attach:async(_token,id)=>{attaches++;mock.records.get(id).attachmentId='1294';throw new IlabError('Synthetic lost report receipt','unknown');}})});
  const s=f.submit();f.grade(s.id);
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'unknown');
  const result=await f.service.sync(f.teacher,s.id);
  assert.equal(result.sync.state,'synced');assert.equal(result.sync.reportReceipt,'1294');assert.equal(attaches,1);
  assert.equal(result.sync.resultReceipt,'mock_result_'+s.id);
});
test('a timed-out result is reconciled without another upload; extra echo fields are tolerated',async t=>{
  let uploads=0;
  const f=await setup(t,{adapter:mock=>({...mock,upload:async(...args)=>{uploads++;await mock.upload(...args);throw new IlabError('Synthetic lost receipt','unknown');},find:async(...args)=>{const record=await mock.find(...args);return record?{...record,appid:10000,steps:record.steps.map(s=>({...s,platformNote:'server default'}))}:null;}})});
  f.config.appid='10000'; const s=f.submit();f.grade(s.id);
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'unknown');
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'synced'); assert.equal(uploads,1);
});
test('conflicting platform records are never overwritten',async t=>{
  const f=await setup(t);const s=f.submit();f.grade(s.id);
  const payload=JSON.parse(f.db.get('SELECT payload FROM outbox WHERE submission_id=?',s.id).payload);
  f.mock.records.set(s.id,{...payload,score:99});
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'conflict');
  await assert.rejects(f.service.sync(f.teacher,s.id),/不同/);
  assert.equal(f.mock.records.get(s.id).score,99);
});

test('originId query omits the failing optional username filter but still rejects another student identity',async t=>{
  let requested;
  const client=createIlabClient({upstream:'http://39.105.173.29',appid:'10000',secret:'synthetic-secret'},async url=>{
    requested=url;
    return new Response(JSON.stringify({meta:{total:'0',start:'1',size:'0'},data:[]}));
  });
  assert.equal(await client.find('synthetic-token','synthetic_origin','student_a'),null);
  assert.equal(requested.searchParams.get('originId'),'synthetic_origin');
  assert.equal(requested.searchParams.get('start'),'1');
  assert.equal(requested.searchParams.has('username'),false);
  const f=await setup(t),s=f.submit();f.grade(s.id);
  const payload=JSON.parse(f.db.get('SELECT payload FROM outbox WHERE submission_id=?',s.id).payload);
  f.mock.records.set(s.id,{...payload,username:'student_b'});
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'conflict');
  assert.equal(f.mock.records.get(s.id).username,'student_b');
});
test('expired tokens use original-token refresh with a strict limit; fresh login resumes queued work',async t=>{
  let refreshes=0;
  const f=await setup(t,{adapter:mock=>({...mock,refresh:async original=>{refreshes++;assert.equal(original,'mock:student_a');throw new IlabError('Synthetic expired original','reauth');}})});
  const s=f.submit();f.grade(s.id); f.advance(86400001);
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'needs-login');
  await f.service.sync(f.teacher,s.id);await f.service.sync(f.teacher,s.id);assert.equal(refreshes,2);
  await f.service.loginTicket('demo:student_a');
  assert.equal(f.service.detail(f.teacher,s.id).sync.state,'queued');
  assert.equal((await f.service.sync(f.teacher,s.id)).sync.state,'synced');
});
test('stale leases recover, live leases and concurrent student-token use are blocked',async t=>{
  let release; let entered;
  const gate=new Promise(resolve=>release=resolve), ready=new Promise(resolve=>entered=resolve);
  const f=await setup(t,{adapter:mock=>({...mock,find:async(...args)=>{entered();await gate;return mock.find(...args);}})});
  const one=f.submit('attempt_one'),two=f.submit('attempt_two');f.grade(one.id);f.grade(two.id);
  f.db.run('UPDATE outbox SET lease_until=? WHERE submission_id=?',1,one.id);
  const pending=f.service.sync(f.teacher,one.id);await ready;
  await assert.rejects(f.service.sync(f.teacher,one.id),/正在同步/);
  await assert.rejects(f.service.sync(f.teacher,two.id),/另一份/);
  await assert.rejects(f.service.loginTicket('demo:student_a'),/回传/);
  release();assert.equal((await pending).sync.state,'synced');
});
test('teacher queue pagination, status filtering and literal name search retain every record',async t=>{
  const f=await setup(t);const a=f.submit('attempt_1');f.submit('attempt_2');f.submit('attempt_3');f.grade(a.id);
  const first=f.service.listPage(f.teacher,{page:1,limit:2}),next=f.service.listPage(f.teacher,{page:2,limit:2});
  assert.equal(first.pagination.total,3);assert.equal(first.submissions.length,2);assert.equal(next.submissions.length,1);
  assert.equal(new Set([...first.submissions,...next.submissions].map(s=>s.id)).size,3);
  assert.equal(f.service.listPage(f.teacher,{status:'awaiting-review'}).pagination.total,2);
  assert.equal(f.service.listPage(f.teacher,{search:'student_a'}).pagination.total,3);
  assert.equal(f.service.listPage(f.teacher,{search:'%'}).pagination.total,0);
});
test('upstream token encoding, business errors, missing receipts and safe timeout messages',async()=>{
  const config={upstream:'http://39.105.173.29',appid:'10000',secret:'synthetic-secret'};
  const ticket='a+b/%25=raw';let requested;
  const client=createIlabClient(config,async(url)=>{requested=url;return new Response(JSON.stringify({code:0,access_token:'synthetic-token',expires_time:Date.now()+100000,un:'test',dis:'Test'}));});
  assert.equal((await client.authenticate(ticket)).username,'test'); assert.equal(requested.searchParams.get('ticket'),ticket);assert.match(requested.searchParams.get('signature'),/^[A-F0-9]{32}$/);
  const failed=createIlabClient(config,async()=>new Response(JSON.stringify({code:4,msg:'do-not-leak-token-or-secret'})));
  await assert.rejects(failed.authenticate(ticket),error=>error.kind==='reauth'&&!error.message.includes('do-not-leak'));
  const missing=createIlabClient(config,async()=>new Response('{"code":0}'));
  await assert.rejects(missing.upload('private-token',{}),error=>error.kind==='unknown');
  const timeout=createIlabClient(config,async()=>{throw new Error('https://host?access_token=private-token');});
  await assert.rejects(timeout.find('private-token','id','test'),error=>!error.message.includes('private-token'));
});
test('HTTP routes enforce roles, ownership, JSON/CORS limits and private static-file boundaries',async t=>{
  const f=await setup(t);
  const app=await createApplication(f.config,{db:f.db,adapter:f.mock});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{app.server.closeAllConnections();app.server.close(resolve);}));
  const base=`http://127.0.0.1:${app.server.address().port}`;
  const call=(path,{token=f.studentLogin.sessionToken,method='GET',body,headers={}}={})=>fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
  assert.equal((await call('/api/teacher/audit')).status,403);
  const s=f.submit(); assert.equal((await call('/api/submissions/'+s.id,{token:(await f.service.loginTicket('demo:student_b')).sessionToken})).status,404);
  assert.equal((await call('/api/submissions/'+s.id+'/grade',{method:'POST',body:{}})).status,403);
  assert.equal((await call('/api/ilab/auth',{method:'POST',token:null,body:{ticket:'demo:student_a'},headers:{Origin:'https://untrusted.invalid'}})).status,403);
  assert.equal((await call('/api/teacher/login',{method:'POST',token:null,headers:{'Content-Type':'text/plain'}})).status,415);
  const preflight=await call('/api/activity',{method:'OPTIONS',token:null,headers:{Origin:f.config.publicOrigin}});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),f.config.publicOrigin);
  for(const path of ['/backend/security.mjs','/.env.backend.example','/backend/data/mock.sqlite']) assert.equal((await call(path,{token:null})).status,404);
  const config=await (await call('/config.json',{token:null})).json();assert.equal(config.environment,'mock');assert.equal(JSON.stringify(config).includes('synthetic-secret'),false);assert.equal(config.key,undefined);
  await call('/api/logout',{method:'POST',body:{}});assert.equal((await call('/api/session')).status,401);
});
test('SQLite persists code, grades and sync state across restart; credentials remain sealed',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'math-lab-test-')),file=join(directory,'data.sqlite');
  const f=await setup(t,{file}),s=f.submit();f.grade(s.id);
  const reopened=openDatabase(file);
  assert.match(reopened.get('SELECT snapshot FROM submissions WHERE id=?',s.id).snapshot,/synthetic test/);
  assert.equal(reopened.get('SELECT state FROM outbox WHERE submission_id=?',s.id).state,'queued');
  assert.equal(tokenVault(f.config.key).open(reopened.get('SELECT sealed FROM platform_tokens WHERE user_id=?',f.student.id).sealed).original,'mock:student_a');
  reopened.close();
  t.after(()=>{ for(const suffix of ['','-wal','-shm']) rmSync(file+suffix,{force:true});rmdirSync(directory); });
});
test('configuration prevents public mock auth and accidental production activation',()=>{
  assert.throws(()=>readConfig({ILAB_ENV:'mock',HOST:'0.0.0.0'}),/本机/);
  assert.throws(()=>readConfig({ILAB_ENV:'production',PUBLIC_ORIGIN:'https://school.example'}),/验收/);
  assert.throws(()=>readConfig({ILAB_ENV:'sandbox',PUBLIC_ORIGIN:'https://school.example'}),/公共沙箱/);
  assert.throws(()=>readConfig({ILAB_ENV:'sandbox',PUBLIC_ORIGIN:'https://school.example',ILAB_ALLOW_INSECURE_SANDBOX:'true',ILAB_APPID:'14447',ILAB_SECRET:'synthetic',TOKEN_ENCRYPTION_KEY:randomBytes(32).toString('base64')}),/10000/);
});

test('batched saves and hints keep timing on the server and preserve all twelve learning steps',async t=>{
  const f=await setup(t), id='batch_test';
  for(const [step] of LEARNING_STEPS){
    f.service.activity(f.student,id,'start',step);
    f.advance(90000);
    f.service.activity(f.student,id,'heartbeat');
    f.advance(10000);
    f.service.activity(f.student,id,'batch',null,[{kind:'save',stepId:step},{kind:'hint',stepId:step}]);
  }
  f.service.activity(f.student,id,'stop');
  assert.equal(f.db.get('SELECT sum(elapsed_ms) AS ms FROM learning_steps').ms,LEARNING_STEPS.length*100000);
  assert.equal(f.db.get("SELECT count(*) AS n FROM activity WHERE kind IN ('hint','save')").n,2*LEARNING_STEPS.length);
  assert.throws(()=>f.service.activity(f.student,id,'batch',null,[{kind:'start',stepId:'data-units'}]));
  assert.equal(f.service.progress(f.student,id),LEARNING_STEPS.length);
});

test('iLAB requests work on the pinned Worker runtime and never follow redirects',async()=>{
  const config={upstream:'https://example.test',appid:'test',secret:'synthetic'};
  const calls=[];
  const client=createIlabClient(config,async(url,options)=>{
    calls.push(url.pathname);
    assert.equal(options.redirect,'manual');
    return new Response(null,{status:302,headers:{Location:'https://other.example/'}});
  });
  await assert.rejects(client.authenticate('synthetic-ticket'),/HTTP 302/);
  await assert.rejects(client.upload('synthetic-token',{}),/未获确认/);
  assert.deepEqual(calls,['/open/api/v2/token','/open/api/v2/data_upload']);
});
