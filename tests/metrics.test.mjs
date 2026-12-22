import test from 'node:test';
import assert from 'node:assert/strict';
import {createMetrics} from '../backend/metrics.mjs';
import {openDatabase} from '../backend/db.mjs';
import {visitorView,resourcesView} from '../teacher/metrics.js';
const day=86400000;
const sample={id:'a'.repeat(32),visitor:'b'.repeat(32),source:'direct',events:['home'],seconds:0};
function init(t){
  const db=openDatabase(':memory:');
  t.after(()=>db.close());
  let at=Date.UTC(2026,5,1), size=1024;
  const m=createMetrics({...db,bytes:()=>size,takeCounts:()=>({reads:10,writes:2})},()=>at);
  return {m,db,advance:ms=>at+=ms,full:()=>size=800000000};
}
test('one summary per visit, daily browser deduplication, private history and correct aggregates',t=>{
  const {m,advance}=init(t);
  m.visit(sample,false);
  advance(45000);
  m.visit({...sample,events:['home','intro','code'],seconds:45},false);
  m.visit({...sample,id:'c'.repeat(32),source:'ilab',events:['intro','submit']},true);
  const data=m.report(), row=data.series.at(-1);
  assert.equal(row.visits,2);assert.equal(row.visitors,1);assert.equal(row.seconds,45);
  assert.equal(row.entered,2);assert.equal(row.completed,1);assert.equal(row.ilab,1);
  assert.equal(data.recent.length,1);assert.ok(!JSON.stringify(data).includes(sample.visitor));
  assert.match(visitorView(data,7),/50.0%/);assert.match(resourcesView(data),/当前数据库容量/);
});
test('purge after 30 UTC days keeps long-term aggregates and leaves academic data intact',t=>{
  const {m,db,advance}=init(t);
  db.run("INSERT INTO users VALUES('student','s','s','student',NULL,1)");
  m.visit(sample,false);
  advance(29*day);assert.equal(m.report().recent.length,1);
  advance(day);const data=m.report();
  assert.equal(data.recent.length,0);assert.equal(data.all,1);
  assert.equal(db.get('SELECT count(*) n FROM users').n,1);
  assert.equal(db.get('SELECT count(*) n FROM visitor_daily').n,1);
});
test('rejects free text and pauses optional visitor writes at the storage threshold',t=>{
  const {m,full,db}=init(t);
  assert.throws(()=>m.visit({...sample,events:['private code']},false));
  full();assert.equal(m.visit(sample,false),false);
  assert.equal(db.get('SELECT count(*) n FROM visitor_log').n,0);
  assert.equal(m.report().usage.skipped,1);
});
test('resource counters checkpoint, roll over in UTC and display empty data',t=>{
  const {m,advance,db}=init(t);
  for(let i=0;i<17;i++)m.record();
  assert.equal(db.get('SELECT writes FROM resource_daily').writes,34);
  assert.match(visitorView(m.report(),30),/暂无匿名访问记录/);
  advance(day);assert.equal(m.report().usage.requests,0);
});
