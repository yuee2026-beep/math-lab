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
    5:{mode:'RCWA 预计算回放',x:initial,base:replay('base'),w:[50,20,30],n:24,opt:replay('opt24'),pick:0,notes:responses,...replay('24-0')}
  }[n];
  return snapshot(n,{d,report:'测试报告 '+n,ready:true,responses},attemptId,randomUUID(),ai);
}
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
    await call('activity',student,{attemptId:id,kind:'heartbeat'});
    await call('activity',student,{attemptId:id,kind:'start',stepId:n===1?'lab2-1':'data-observe'},409);
    if(n>1){
      await submit({...input,answers:input.answers.slice(1)},400);
      await submit({...input,figures:['data:image/svg+xml,bad']},400);
      await submit({...input,results:{}},400);
    }
    const {receiptId}=await submit({...input,title:'untrusted',student:{username:'other'}});
    assert.equal((await submit(input)).receiptId,receiptId);
    await submit({...input,snapshotId:randomUUID()},409);
    const path='teacher/submissions/'+receiptId;
    const row=(await call('teacher/submissions',teacher)).submissions.find(item=>item.id===receiptId);
    assert.equal(row.title,courses[n][0]);assert.equal(row.experimentId,n);
    const {submission:{snapshot:s}}=await call(path,teacher);
    assert.equal(s.student.username,'test-user');assert.equal(s.learningSteps.length,steps.length);
    if(n===3){assert.deepEqual(s.figures,input.figures);assert.ok(app.db.get('SELECT COUNT(*) n FROM submission_parts WHERE submission_id=?',receiptId).n>1)}
    if(n>=4)assert.equal(s.results.verification.length,3003);
    const grade={score:80+n,confirmFinal:true,feedback:'评阅 '+n,steps:steps.map(id=>({id,score:80+n}))};
    await call(path+'/grade',student,grade,403);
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
    assert.equal(record.ai_data.ai_call_count,1);assert.ok(record.steps.length>=10);
    assert.ok(record.steps.every(s=>s.endTime>s.startTime&&s.timeUsed>0&&s.score===80+n));
    assert.ok(report.title.includes(record.childProjectTitle));
    assert.ok(report.body.includes(grade.feedback));
    if(n>1)assert.ok(report.body.includes(input.report));
    await call(path+'/sync',teacher,{});
  }
  assert.equal(records.size,5);assert.equal(reports.size,5);assert.ok(refreshes>0);
});
