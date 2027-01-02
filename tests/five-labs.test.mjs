import {onlineModel,systemEstimate,modelDefaults} from '../scripts/ai-common.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createApplication} from '../backend/server.mjs';
import {readConfig} from '../backend/config.mjs';
import {createIlabClient} from '../backend/ilab.mjs';
import {snapshot,courses,stepsFor} from '../scripts/course.js';
import {LEARNING_STEPS} from '../scripts/content.js';
import {samples,checks} from '../scripts/gratingData.js';

const replay=name=>JSON.parse(readFileSync(new URL('../scripts/rcwa5-'+name+'.json',import.meta.url)));
const ai={confirmed:true,ai_call_count:1,ai_models_used:[{model:'示例模型',version:'1',deployment:'本地运行'}],ai_usage_scenarios:['解释实验步骤']};
const initial=[790,180,1100,220,82.7];
const responses=Array(6).fill('已核对计算结果');
const image='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),randomBytes(210000),Buffer.from([255,217])]).toString('base64');
function packet(n,attemptId){
  if(n===1)return {experimentId:1,schemaVersion:1,attemptId,snapshotId:randomUUID(),aiUsage:ai,
    answers:['a','b','c','d'].map(taskId=>({taskId,code:'x=1;',observation:'实验记录'}))};
  const d={
    2:{firstX:'1.2',sign:'minus',params:Array(7).fill({x:2}),notes:responses,code:'x=2;'},
    3:{tasks:Array.from({length:7},()=>({img:image,pred:'预测',data:'42.8',note:'验证',code:'U=0;'})),six:image,bound:{flat:42.8},runs:{0.001:[10,44,0.001]}},
    4:{x:initial,run:samples.A,source:'差分进化回放',trials:[900,910],weight:'A',verified:checks.A,prompt:'目标',ai:'建议',note:'验证完成'},
    5:{mode:'RCWA 预计算回放',x:initial,base:replay('base'),w:[.8,.2],explorationWeights:[.65,.35],n:24,opt:replay('opt24'),pick:0,notes:responses,...replay('24-0')}
  }[n];
  return snapshot(n,{d,report:'测试报告 '+n,ready:true,responses},attemptId,randomUUID(),ai);
}
test('lab 5 accepts a cached zero PDL slot and stores only efficiency weights',async ()=>{
  const {courseSubmission}=await import('../backend/course-model.mjs');
  const input=packet(5,randomUUID());
  input.results.weights=[.8,.2,0];
  const steps=stepsFor(5).map(t=>({step_id:t.id,elapsed_ms:1000}));
  assert.deepEqual(courseSubmission(input,steps).results.weights,[.8,.2]);
});
test('five published lab formats through student, review, iLAB v2 and student feedback',async t=>{
  let time=Date.now(),refreshes=0;
  const config={...readConfig({}),database:':memory:',key:randomBytes(32),teacherUsername:'grader',teacherPassword:randomUUID(),upstream:'https://example.invalid'};
  const records=new Map(),reports=new Map();
  const adapter=createIlabClient(config,async (url,options)=>{
    const op=url.pathname.split('/v2/')[1], id=url.searchParams.get('originId');
    const reply=data=>Response.json({code:0,...data});
    if(op==='token'||op==='token/refresh'){
      if(op.endsWith('refresh'))refreshes++;
      return reply({un:'test-user',dis:'测试学生',access_token:randomUUID(),expires_time:time+86400000});
    }
    if(op==='data_get')return reply({data:records.has(id)?[records.get(id)]:[]});
    if(op==='data_upload'){
      const p=JSON.parse(options.body);assert.equal(records.has(p.originId),false);
      records.set(p.originId,p);return reply({id:'result-'+p.originId});
    }
    if(op==='attachment_upload'){
      assert.ok(records.has(id));assert.ok(!reports.has(id));
      reports.set(id,{title:url.searchParams.get('title'),body:options.body});return reply({id:'report-'+id});
    }
    throw Error('Unexpected request');
  });
  const app=await createApplication(config,{adapter,now:()=>time});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(r=>app.server.close(r));app.db.close()});
  const call=async (path,token,body,status=200)=>{
    const r=await fetch('http://127.0.0.1:'+app.server.address().port+'/api/'+path,{
      method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
    const v=await r.json();assert.equal(r.status,status,path+' '+(v.message||''));return v;
  };
  const student=(await call('ilab/auth','',{ticket:'synthetic'})).sessionToken;
  const teacher=(await call('teacher/login','',{username:'grader',password:config.teacherPassword})).sessionToken;
  for(let n=1;n<=5;n++){
    const id=randomUUID(), input=packet(n,id), submit=(body,status)=>call('ilab/submissions',student,{snapshot:body},status);
    const steps=n===1?LEARNING_STEPS.map(([id])=>id):stepsFor(n).flatMap(t=>[t.id,t.id+'-work']).concat('lab'+n+'-report');
    for(const [j,stepId] of steps.entries()){
      time+=2000;
      await call('activity',student,{attemptId:id,kind:'start',stepId});
      if(j===2)await submit(input,400);
    }
    time+=2000;
    const heartbeat=await call('activity',student,{attemptId:id,kind:'heartbeat'});
    if(n===5){
      assert.equal(heartbeat.lab5WeightCount,2);
      await submit({...input,results:{...input.results,weights:[50,20,30]}},400);
      await submit({...input,results:{...input.results,modelWeights:[.65]}},400);
    }
    await call('activity',student,{attemptId:id,kind:'start',stepId:n===1?'lab2-1':'data-observe'},409);
    if(n>1){
      await submit({...input,answers:input.answers.slice(1)},400);
      await submit({...input,figures:['data:image/svg+xml,bad']},400);
      await submit({...input,results:{}},400);
    }
    const event={id:randomUUID(),attemptId:id,experimentId:n,step:0,source:'hint',provider:'deepseek',method:'web',action:'record',at:1};
    const log=(b,status)=>call('student/ai',student,b,status);
    await log({...event,provider:'bogus'},400);
    await log(event);
    assert.equal((await log(event)).events.length,1);
    await log({...event,action:'confirm'},400);
    await call('teacher/ai',student,undefined,403);
    assert.equal((await call('teacher/ai',teacher)).recent[0].id,event.id);
    const {receiptId}=await submit({...input,aiReview:{flags:[],events:[]},title:'untrusted',student:{username:'other'}});
    assert.equal((await submit(input)).receiptId,receiptId);
    await submit({...input,snapshotId:randomUUID()},409);
    const path='teacher/submissions/'+receiptId;
    const row=(await call('teacher/submissions',teacher)).submissions.find(item=>item.id===receiptId);
    assert.equal(row.title,courses[n][0]);assert.equal(row.experimentId,n);
    const {submission:{snapshot:s}}=await call(path,teacher);
    assert.equal(s.student.username,'test-user');assert.equal(s.learningSteps.length,steps.length);
    if(n===3){assert.deepEqual(s.figures,input.figures);assert.ok(app.db.get('SELECT COUNT(*) n FROM submission_parts WHERE submission_id=?',receiptId).n>1)}
    if(n>=4)assert.equal(s.results.verification.length,3003);
    if(n===5){
      assert.deepEqual(s.results.weights,[.8,.2]);
      assert.deepEqual(s.results.modelWeights,[.65,.35]);
    }
    assert.equal(s.aiReview.events.length,1);
    assert.equal(s.aiReview.events[0].at,time);
    assert.ok(s.aiReview.flags.length);
    await log(event,409);
    assert.equal((await call('teacher/ai',teacher)).stats[n].launches,1);
    assert.equal((await call('teacher/ai',teacher)).recent.length,0);
    const aiSource=n%2?'system':'student';
    const grade={aiSource,aiEstimate:{ai_call_count:999},reviewAI:true,score:80+n,confirmFinal:true,feedback:'评阅 '+n,steps:steps.map(id=>({id,score:80+n}))};
    await call(path+'/grade',student,grade,403);
    await call(path+'/grade',teacher,{...grade,reviewAI:false},400);
    await call(path+'/grade',teacher,{...grade,aiSource:'invalid'},400);
    await call(path+'/grade',teacher,grade);
    await call(path+'/grade',teacher,grade,409);
    await app.service.processPending();
    const result=(await call('submissions/'+receiptId,student)).submission;
    assert.equal(result.grade.feedback,grade.feedback);
    assert.equal(result.sync.state,'synced',result.sync.message);
    assert.equal(result.sync.resultReceipt,'result-'+receiptId);
    assert.equal(result.sync.reportReceipt,'report-'+receiptId);
    const record=records.get(receiptId), report=reports.get(receiptId);
    assert.equal(record.status,1);assert.equal(record.score,80+n);
    assert.equal(record.childProjectTitle,courses[n][0]);assert.equal(record.username,'test-user');
    assert.equal(result.grade.aiSource,aiSource);
    if(n%2)assert.equal(record.ai_data.ai_models_used[0].version,'V4-Flash');
    assert.equal(record.ai_data.ai_models_used[0].model,n%2?'DeepSeek':'示例模型');
    assert.ok(report.body.includes(n%2?'系统估算':'学生自报'));
    assert.equal((await call(path,teacher)).submission.snapshot.aiUsage.ai_models_used[0].model,'示例模型');
    assert.equal(record.ai_data.ai_call_count,1);assert.ok(record.steps.length>=10);
    assert.ok(record.steps.every(s=>s.endTime>s.startTime&&s.timeUsed>0&&s.score===80+n));
    assert.ok(report.title.includes(record.childProjectTitle));
    assert.ok(report.body.includes(grade.feedback));
    if(n>1)assert.ok(report.body.includes(input.report));
    await call(path+'/sync',teacher,{});
  }
  assert.equal(records.size,5);assert.equal(reports.size,5);assert.ok(refreshes>0);
});

test('provider defaults, corrected versions and frozen estimates remain separate from clicks',()=>{
  const events=['doubao','deepseek','kimi','qwen'].map(provider=>({provider,method:'web',step:0}));
  events.push({provider:'clipboard',method:'copy',step:1});
  const snapshot={experimentId:1,aiReview:{events},aiUsage:{ai_models_used:[onlineModel('Kimi',{model:'Kimi Custom',version:'student version'})]}};
  const estimate=systemEstimate(snapshot);
  assert.equal(estimate.ai_call_count,4);
  assert.deepEqual(estimate.ai_models_used.map(m=>m.version),['2.0 Pro','V4-Flash','student version','3.6-Plus']);
  assert.equal(estimate.ai_models_used[2].model,'Kimi Custom');
  snapshot.aiReview.estimate=estimate;
  const previous=modelDefaults.DeepSeek.version;
  try{
    modelDefaults.DeepSeek.version='future version';
    assert.equal(systemEstimate(snapshot).ai_models_used[1].version,previous);
  }finally{modelDefaults.DeepSeek.version=previous}
});
