import test from 'node:test';
import assert from 'node:assert/strict';
import { POPULATION, YEARS, STAGES, STAGE_IDS } from '../src/content.js';
import { createDraft, normaliseDraft, saveStage, savedCount, isModified, makeSnapshot } from '../src/draft.js';
import { createReport, exportCode } from '../src/report.js';
import { DEFAULT_CONFIG, validateConfig, integrationReady, readPortalCallback, callBackend, submitSnapshot, IntegrationUnavailableError } from '../src/integration.js';

test('source data preserves all 23 observations, decade spacing and population units',()=>{
  assert.equal(POPULATION.length,23); assert.equal(YEARS.length,23);
  assert.equal(YEARS[0],1790); assert.equal(YEARS.at(-1),2010);
  assert.equal(POPULATION[0],3.9); assert.equal(POPULATION[11],76); assert.equal(POPULATION.at(-1),308.7);
  for(let i=1;i<YEARS.length;i++) assert.equal(YEARS[i]-YEARS[i-1],10);
});
test('saving an answer is distinct from autosaving a draft and freezing a final snapshot',()=>{
  const draft=createDraft();
  assert.equal(savedCount(draft),0); assert.throws(()=>saveStage(draft,'a'),/模板/);
  draft.stages.a.code="disp('test');"; assert.equal(isModified(draft,'a'),true);
  saveStage(draft,'a',100); assert.equal(savedCount(draft),1); assert.equal(isModified(draft,'a'),false);
  assert.throws(()=>makeSnapshot(draft),/四个/);
  for(const id of STAGE_IDS.slice(1)){draft.stages[id].code=`disp('${id}');`;saveStage(draft,id,100);}
  const snapshot=makeSnapshot(draft,null,200);
  assert.equal(snapshot.evaluation.score,null); assert.equal(snapshot.platformStatus,'not-submitted');
  assert.equal(snapshot.student,null); assert.equal(snapshot.answers.length,4);
  draft.stages.a.code="disp('changed');";
  assert.equal(snapshot.answers[0].code,"disp('test');");
  assert.throws(()=>makeSnapshot(draft),/尚未保存/);
});
test('import validation preserves code but strips credentials, identities and forged receipts',()=>{
  const source=createDraft();source.stages.a.code='<script>alert(1)</script>';
  source.scope='student:someone-else';source.secret='never-copy';source.snapshots=[{platformStatus:'accepted'}];source.identity={id:'admin'};
  const imported=normaliseDraft(source);
  assert.equal(imported.stages.a.code,source.stages.a.code);assert.equal(imported.scope,'guest');
  assert.equal(imported.secret,undefined);assert.equal(imported.identity,undefined);assert.deepEqual(imported.snapshots,[]);
  assert.throws(()=>normaliseDraft({...source,version:999}),/兼容/);
  assert.throws(()=>normaliseDraft({...source,stages:{...source.stages,b:{code:'x'.repeat(200001),note:''}}}),/过大/);
});
test('report exports escape arbitrary student content and explicitly identify a local ungraded draft',()=>{
  const draft=createDraft();draft.stages.a.code='</pre><script>alert("x")</script>';draft.stages.a.note='<img src=x onerror=alert(1)>';
  const html=createReport(draft,{displayName:'<teacher>'});
  assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('本地草稿报告'));
  assert.ok(html.includes('1790'));assert.ok(html.includes('308.7'));
  assert.ok(exportCode(draft).includes(draft.stages.a.code));
});
test('prototype mode cannot make an authentication or submission request',async()=>{
  const original=globalThis.fetch;let requests=0;globalThis.fetch=async()=>{requests++;throw Error('unexpected network');};
  try{
    assert.equal(integrationReady(DEFAULT_CONFIG),false);
    await assert.rejects(callBackend(DEFAULT_CONFIG,'/api/ilab/auth',{ticket:'test'}),IntegrationUnavailableError);
    await assert.rejects(submitSnapshot(DEFAULT_CONFIG,{}),IntegrationUnavailableError);
    assert.equal(requests,0);
  }finally{globalThis.fetch=original;}
});

test('portal callback removes URL credentials while only accepting the ticket for authentication',()=>{
  assert.deepEqual(readPortalCallback('https://school.example/lab/?ticket=a%2Bb%252B&token=unused&access_token=unused&course=1#/experiment/1'),{ticket:'a+b%2B',cleanUrl:'/lab/?course=1#/experiment/1'});
  assert.deepEqual(readPortalCallback('https://school.example/lab/?token=never-a-ticket'),{ticket:null,cleanUrl:'/lab/'});
  assert.deepEqual(readPortalCallback('https://school.example/lab/?ticket=&course=1'),{ticket:'',cleanUrl:'/lab/?course=1'});
});
test('a successful HTTP response without a business receipt is not a successful submission',async()=>{
  const connected=validateConfig({...DEFAULT_CONFIG,mode:'connected',ilab:{enabled:true,backendBaseUrl:'https://example.edu'}});
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,accepted:false})});
    await assert.rejects(submitSnapshot(connected,{}),/回执/);
    globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,accepted:true,receiptId:'test-receipt'})});
    assert.equal((await submitSnapshot(connected,{})).receiptId,'test-receipt');
  }finally{globalThis.fetch=original;}
});
test('frontend configuration rejects secrets and unsupported runner destinations',()=>{
  assert.equal(validateConfig({mode:'connected',environment:'sandbox',ilab:{backendBaseUrl:'http://127.0.0.1:4193'}}).environment,'sandbox');
  assert.throws(()=>validateConfig({mode:'connected',environment:'sandbox',ilab:{backendBaseUrl:'http://public.example'}}),/HTTPS/);
  assert.throws(()=>validateConfig({mode:'connected',environment:'production',ilab:{backendBaseUrl:'http://127.0.0.1:4193'}}),/HTTPS/);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,SECRET:'test'}),/密钥/);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,ilab:{SECRET:'test'}}),/密钥/);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,ilab:{backendBaseUrl:'http://insecure.example'}}),/HTTPS/);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,onlineRunner:{url:'https://not-jdoodle.example/'}}),/入口/);
});
