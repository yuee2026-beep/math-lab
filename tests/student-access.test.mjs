import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createApplication} from '../backend/server.mjs';
import {readConfig} from '../backend/config.mjs';
import {LEARNING_STEPS} from '../scripts/content.js';
import {studentAccess} from '../backend/student-access.mjs';

async function classroom(t){
  let clock=Date.now();
  const config={...readConfig({}),key:randomBytes(32),database:':memory:',teacherUsername:'reviewer',teacherPassword:randomBytes(20).toString('hex')};
  const adapter={authenticate:async name=>({username:name,displayName:name,current:'test',expiresAt:clock+3600000})};
  const {service,server,db}=await createApplication(config,{adapter,now:()=>clock});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();db.close()});
  const post=async(token,path,body={},status=200)=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const result=await r.json();
    assert.equal(r.status,status,JSON.stringify(result));
    return result;
  };
  const login=i=>service.loginTicket('test'+i);
  const students=await Promise.all(Array.from({length:52},(_,i)=>login(i)));
  const access=(i,action='join')=>post(students[i].sessionToken,'student/access',{action});
  const count=()=>db.get('SELECT COUNT(*) n FROM student_access WHERE active=1 AND expires_at>?',clock).n;
  const seats=token=>fetch('http://127.0.0.1:'+server.address().port+'/api/teacher/seats',{headers:{Authorization:'Bearer '+token}});
  return {db,service,students,login,access,count,post,seats,config,advance:ms=>clock+=ms,now:()=>clock};
}

test('50 student identities across all labs, FIFO admission and immediate release only on committed submission',async t=>{
  const {students,login,post,access,count,advance,service,db,now}=await classroom(t);
  assert.equal(count(),50);
  assert.equal(students[50].access.position,1);
  assert.equal(students[51].access.position,2);
  assert.equal((await login(0)).access.state,'active');
  assert.equal(count(),50);
  const id=students[0].sessionToken,waiting=students[50].sessionToken;
  const stepIds=['data-observe','lab2-1','lab3-1','lab4-1','lab5-1'];
  for(const [i,stepId] of stepIds.entries()){
    const body={kind:'start',attemptId:'a'+i,stepId};
    await post(students[i].sessionToken,'activity',body);
    await post(waiting,'activity',body,429);
  }
  const snapshot={schemaVersion:1,experimentId:1,attemptId:'a0',snapshotId:'snapshot',
    answers:['a','b','c','d'].map(taskId=>({taskId,code:'x=1;',observation:'QA'})),
    aiUsage:{confirmed:true,ai_call_count:0,ai_models_used:[],ai_usage_scenarios:[]}};
  await post(waiting,'ilab/submissions',{snapshot},429);
  await post(id,'ilab/submissions',{snapshot},400);
  assert.equal(count(),50);
  for(const [stepId] of LEARNING_STEPS){
    await post(id,'activity',{kind:'start',stepId,attemptId:'a0'});
    advance(1500);
  }
  const saved=await post(id,'ilab/submissions',{snapshot});
  assert.equal(count(),49);
  assert.equal((await access(0,'touch')).state,'inactive');
  assert.equal((await access(51)).state,'waiting');
  assert.equal((await login(52)).access.position,3);
  const first=service.authenticateSession(waiting);
  assert.equal(studentAccess(db,now).request(first).state,'active');
  assert.equal(count(),50);
  assert.equal((await access(51)).position,1);
  assert.equal((await post(id,'ilab/submissions',{snapshot})).receiptId,saved.receiptId);
  assert.equal(count(),50);
  await post(waiting,'logout');
  assert.equal((await access(51)).state,'active');
  assert.equal(count(),50);
});

test('idle expiry ignores timer heartbeats, preserves real activity and expires abandoned queue entries',async t=>{
  const {students,advance,access,count,post}=await classroom(t);
  const token=students[0].sessionToken;
  await post(token,'activity',{kind:'start',stepId:'lab4-1',attemptId:'demo'});
  assert.equal((await access(50,'cancel')).state,'cancelled');
  assert.equal((await access(51)).position,1);
  advance(91000);
  assert.equal((await access(50)).position,1);
  assert.equal((await access(51)).position,2);
  advance(499000);
  await post(token,'activity',{kind:'heartbeat',attemptId:'demo'});
  await access(1,'touch');
  assert.equal(count(),50);
  advance(10000);
  assert.equal(count(),1);
  await post(token,'activity',{kind:'heartbeat',attemptId:'demo'},429);
  assert.equal((await access(0,'touch')).state,'inactive');
  assert.equal((await access(50)).state,'active');
  assert.equal(count(),2);
  await access(0);
  const resumed=await post(token,'activity',{kind:'start',stepId:'lab4-1',attemptId:'demo'});
  assert.equal(resumed.progress,1);
  await post('', 'student/access',{},401);
});

test('teacher counts are private, deduplicated and exclude expired seats and waiters without polling side effects',async t=>{
  const {config,post,students,seats,advance,login,now,access}=await classroom(t);
  const teacher=await post('', 'teacher/login',{username:config.teacherUsername,password:config.teacherPassword});
  assert.equal((await seats('')).status,401);
  assert.equal((await seats(students[1].sessionToken)).status,403);
  const check=async(active,waiting)=>assert.deepEqual(await (await seats(teacher.sessionToken)).json(),
    {ok:true,active,waiting,limit:50,measuredAt:now()});
  await login(0);
  await check(50,2);
  await access(51,'cancel');
  await check(50,1);
  await post(students[1].sessionToken,'logout');
  await check(49,1);
  advance(90000);
  await check(49,0);
  advance(510000);
  await check(0,0);
});
