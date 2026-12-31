import {ApiError,identifier,integer} from './validation.mjs';
import {providers,methods,topics,differences,systemEstimate} from '../scripts/ai-common.js';
import {experimentFor} from './course-model.mjs';

const invalid=message=>{throw new ApiError(400,message)};
const blank=()=>({reports:0,declared:0,calls:0,actions:0,launches:0,review:0,providers:{},steps:{}});
export function aiRecords(db,now,access){
  function load(id,attempt,n){
    const row=db.get('SELECT lab,events FROM ai_log WHERE user_id=? AND attempt=?',id,attempt);
    if(row && row.lab!==n)invalid('AI 记录与实验不匹配。');
    return row?JSON.parse(row.events):[];
  }
  function record(user,body){
    if(user.role!=='student')throw new ApiError(403,'需要学生身份。');
    const n=integer(body.experimentId,'实验',1,5), attempt=identifier(body.attemptId);
    return db.transaction(()=>{
      if(db.get('SELECT 1 FROM submissions WHERE user_id=? AND attempt_id=?',user.id,attempt))throw new ApiError(409,'已提交的实验记录不可修改。');
      const events=load(user.id,attempt,n);
      if(body.action==='list')return {events};
      access.requireActive(user,'hint');
      const first=db.get('SELECT step_id FROM learning_steps WHERE user_id=? AND attempt_id=? LIMIT 1',user.id,attempt);
      if(first && experimentFor(first.step_id)!==n)invalid('实验环节不匹配。');
      const id=identifier(body.id), prior=events.find(e=>e.id===id);
      if(body.action==='record'){
        if(prior)return {events};
        if(!events.length){
          db.run('DELETE FROM ai_log WHERE updated_at<?',now()-30*86400000);
          if(db.get('SELECT count(*) AS n FROM ai_log WHERE user_id=?',user.id).n>=20)
            invalid('未提交的实验记录已达上限，请先完成已有实验或在声明中补充使用情况。');
        }
        if(events.length>=60)invalid('每次实验最多记录 60 条操作，其他使用请在声明中补充。');
        const {provider,method,source}=body;
        if(typeof provider!=='string'||!Object.hasOwn(providers,provider)||typeof method!=='string'||!Object.hasOwn(methods,method)||
          ((method==='copy')!==(provider==='clipboard'))||(method==='app'&&provider!=='doubao')||!['hint','custom','code'].includes(source))invalid('AI 入口无效。');
        const step=integer(body.step,'实验环节',0,topics(n).length-1);
        events.push({id,provider,method,source,step,at:now()});
      }else invalid('AI 操作无效。');
      db.run('INSERT INTO ai_log(user_id,attempt,lab,events,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,attempt) DO UPDATE SET events=excluded.events,updated_at=excluded.updated_at',user.id,attempt,n,JSON.stringify(events),now());
      return {events};
    });
  }
  // Called in the submission transaction. Never trust client-supplied history or flags.
  function freeze(user,snapshot){
    const n=snapshot.experimentId,events=load(user.id,snapshot.attemptId,n);
    const ai=snapshot.aiUsage;
    const flags=differences(n,events,ai);
    snapshot.aiReview={events,flags};
    snapshot.aiReview.estimate=systemEstimate(snapshot);
    const stats=totals(),r=stats[n]??=blank();
    r.reports++;r.calls+=ai.ai_call_count;r.declared+=Number(ai.ai_call_count>0);
    r.actions+=events.length;r.review+=Number(flags.length>0);
    for(const e of events){
      if(e.method!=='copy')r.launches++;
      const p=r.providers[e.provider]??={actions:0,launches:0};
      p.actions++;if(e.method!=='copy')p.launches++;
      const k=r.steps[e.step]??={actions:0,launches:0};
      k.actions++;if(e.method!=='copy')k.launches++;
    }
    db.run('INSERT INTO ai_totals(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(stats));
    if(events.length)db.run('DELETE FROM ai_log WHERE user_id=? AND attempt=?',user.id,snapshot.attemptId);
  }
  function totals(){return JSON.parse(db.get('SELECT data FROM ai_totals WHERE id=1')?.data||'{}')}
  function recent(){
    return db.all('SELECT u.display_name AS student,u.username,l.lab,l.events FROM ai_log l JOIN users u ON u.id=l.user_id ORDER BY l.updated_at DESC LIMIT 50')
      .flatMap(({student,username,lab,events})=>JSON.parse(events).map(e=>({student,username,lab,...e})))
      .sort((a,b)=>b.at-a.at).slice(0,50);
  }
  return {record,freeze,totals,recent};
}
