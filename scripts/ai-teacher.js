import {providers,methods,systemEstimate,scenario,topics} from './ai-common.js';
import {courses} from './catalog.js';
import {escapeHTML as e,formatDate} from './utils.js';
export function aiReview(s){
  const a=s.aiUsage,review=s.aiReview,n=s.experimentId,rows=review?.events||[],launches=rows.filter(r=>r.method!=='copy').length;
  return '<section class="aid-review"><h3>AI 使用核对</h3><div class="aid-pair"><section class="aid-side"><strong>本站记录</strong><p>'+
    (review?'入口操作 '+rows.length+' 条 · 打开请求 '+launches+' 次':'历史报告未采集操作记录')+
    '</p><small>服务器记录的是本站收到的操作请求。实际发送次数由学生在提交时估算。</small></section>'+
    '<section class="aid-manual"><strong>学生确认的预计提问次数 · '+a.ai_call_count+' 次</strong>'+
    a.ai_models_used.map(m=>'<p>'+e([m.model,m.version,m.deployment,m.provider].filter(Boolean).join(' · '))+'</p>').join('')+
    '<p>'+e(a.ai_usage_scenarios.join('；')||'未使用 AI')+'</p><p>'+e(a.ai_remark||'')+'</p></section></div>'+
    (review?.flags.length?'<div class="aid-alert"><b>请核对差异</b>　'+review.flags.map(e).join('；')+'。差异可能来自站外使用或补充更正，请结合报告判断。</div>':'')+
    (rows.length?'<details open><summary>操作时间线</summary>'+rows.map(r=>'<div class="aid-line">'+formatDate(r.at)+' · '+e(scenario(n,r))+' · '+providers[r.provider].name+' · '+methods[r.method]+'</div>').join('')+'</details>':'')+'</section>';
}
export function aiStats(stats={},recent=[]){
  const all=Object.values(stats);
  const sum=k=>all.reduce((s,r)=>s+r[k],0);
  const card=(label,v)=>'<div class="panel"><small>'+label+'</small><strong>'+v+'</strong></div>';
  const row=values=>'<tr>'+values.map(v=>'<td>'+e(String(v))+'</td>').join('')+'</tr>';
  const table=(cols,body)=>'<div class="aid-table"><table><thead><tr>'+cols.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
  const count=sum('reports');
  return '<div class="teacher-heading"><div><p class="eyebrow">AI · 14447</p><h1>AI 使用统计</h1><p>刷新查看未提交的操作。下方汇总按功能上线后提交的报告计数。</p></div><button class="btn btn-secondary" data-action="ai">刷新统计</button></div>'+
    '<section class="aid-review panel"><h2>未提交实验 · 最近 50 条操作</h2>'+
    table(['时间','学生','实验','环节','工具','操作'],recent.map(r=>row([formatDate(r.at),r.student+' · '+r.username,r.lab,scenario(r.lab,r),providers[r.provider].name,methods[r.method]])).join('')||row(['暂无操作','—','—','—','—','—']))+
    '<p>报告提交后，操作移至对应报告的核对时间线。</p></section>'+
    '<div class="aid-cards">'+card('声明使用的报告占比',count?(sum('declared')*100/count).toFixed(1)+'%':'—')+card('学生估计总次数',sum('calls'))+card('打开请求',sum('launches'))+card('存在差异的报告',sum('review')+' / '+count)+'</div>'+
    '<section class="aid-review panel"><h2>已提交报告</h2>'+
    table(['实验','报告','估计次数','打开请求','有差异'],Object.entries(courses).map(([n,c])=>row([n+' · '+c[0],...['reports','calls','launches','review'].map(k=>stats[n]?.[k]||0)])).join(''))+
    '<h2>工具分布</h2>'+table(['选择的入口','操作次数','打开请求'],Object.entries(providers).map(([k,p])=>row([p.name,...['actions','launches'].map(field=>all.reduce((v,r)=>v+(r.providers[k]?.[field]||0),0))])).join(''))+
    '<h2>各环节使用情况</h2>'+table(['实验环节','操作次数','打开请求'],Object.entries(stats).flatMap(([n,r])=>Object.entries(r.steps).map(([i,v])=>row([n+' · '+topics(+n)[i],v.actions,v.launches]))).join('')||row(['暂无记录','—','—']))+
    '<p>打开和复制操作不等于模型调用。统计用于教学复核，不作为自动评分依据。</p></section>';
}

export function aiChoice(snapshot,saved,grade){
  const system=grade?.aiEstimate||systemEstimate(snapshot);
  const source=grade?.aiSource||saved.aiSource||'student';
  function option(id,label,data){
    if(!data||grade&&id!==source)return '';
    const names=data.ai_models_used.map(m=>m.model+' · '+m.version).join('、')||'无';
    const radio=grade?'':'<input type="radio" required name="aiSource" value="'+id+'" '+(source===id?'checked':'')+'>';
    return '<label class="aid-choice">'+radio+'<span><b>'+label+' · '+data.ai_call_count+' 次</b><br>'+e(names)+'</span></label>';
  }
  return '<fieldset class="aid-source"><legend>iLAB 回传 · AI 记录来源</legend>'+
    option('student','学生声明',snapshot.aiUsage)+option('system','系统估算',system)+
    (system&&(!grade||source==='system')?'<small>系统按每次打开请求估算一次，仅复制不计。无法确认实际发送或站外提问。</small>':!system?'<small>历史报告未采集操作记录，仅可使用学生声明。</small>':'')+
    '</fieldset>';
}
