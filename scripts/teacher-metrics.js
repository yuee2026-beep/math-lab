import {escapeHTML as e} from '../src/utils.js';
const names={home:'首页',records:'记录',intro:'导览',data:'数据',a:'模型 A',b:'模型 B',c:'模型 C',d:'模型 D',summary:'汇总',extension:'拓展',theory:'原理',code:'编程',hint:'提示',save:'保存',submit:'提交'};
const sources={ilab:'iLAB 入口',direct:'直接 / 站内',other:'外部来源'};
const n=x=>Number(x).toLocaleString('zh-CN');
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const duration=s=>Math.floor(s/60)+' 分 '+Math.floor(s%60)+' 秒';
const card=(title,value,desc)=>'<article class="panel stat-card"><small>'+title+'</small><strong>'+value+'</strong><span>'+desc+'</span></article>';
function head(title,data){
  return '<div class="teacher-heading"><div><p class="eyebrow">MATH LAB · 14447</p><h1>'+title+'</h1><p>每日按 UTC 统计，北京时间 08:00 换日。访问摘要最多缓存 30 秒。</p></div><button class="btn btn-secondary" data-action="reload-metrics">刷新数据</button></div>'+
    (data.paused?'<p class="stat-warn">访问统计已暂停，优先保障学习、评阅和回传。已略过 '+n(data.usage.skipped)+' 次统计上报。</p>':'');
}
function trend(rows,title){
  const max=Math.max(1,...rows.map(r=>r.visits));
  return '<section class="panel stat-section"><h2>'+title+'</h2><div class="stat-chart">'+rows.map(r=>
    '<div title="'+r.day+' · '+r.visits+' 次访问"><b>'+n(r.visits)+'</b><i style="height:'+Math.round(112*r.visits/max)+'px"></i><small>'+r.day.slice(5)+'</small></div>').join('')+'</div></section>';
}
export function visitorView(data,range){
  const rows=data.series.slice(-range), today=rows.at(-1);
  const sum=k=>rows.reduce((a,r)=>a+r[k],0);
  const count=sum('visits'), started=sum('entered'), completed=sum('completed');
  const weeks=Array.from({length:4},(_,i)=>{
    const week=data.series.slice(2+i*7,9+i*7);
    return {day:week[0].day+' ~ '+week.at(-1).day.slice(5),visits:week.reduce((a,r)=>a+r.visits,0)};
  });
  return head('访问统计',data)+
    '<div class="stat-switch">'+[1,7,30].map(d=>'<button class="btn '+(range===d?'btn-primary':'btn-secondary')+'" data-action="range" data-days="'+d+'">'+(d===1?'今日':'近 '+d+' 天')+'</button>').join('')+'</div>'+
    '<div class="stat-grid">'+card('访问量',n(count),'累计 '+n(data.all)+' 次')+
    card('今日独立访客',n(today.visitors),'按每日随机浏览器标识估算')+
    card('平均可见时长 · 估算',count?duration(sum('seconds')/count):'—','仅统计页面在前台的时间')+
    card('实验参与率',pct(started,count),n(started)+' 次进入实验')+
    card('提交完成率',pct(completed,started),n(completed)+' 次参与访问成功提交')+
    card('已登录访问',n(sum('authenticated')),'含恢复登录的学生访问')+'</div>'+
    '<section class="panel stat-section"><h2>访问来源</h2>'+Object.entries({ilab:sum('ilab'),direct:sum('direct'),other:count-sum('ilab')-sum('direct')}).map(([k,v])=>
      '<div class="stat-row"><span>'+sources[k]+'</span><meter min="0" max="'+Math.max(1,count)+'" value="'+v+'"></meter><b>'+n(v)+' · '+pct(v,count)+'</b></div>').join('')+
    '<p>按页面加载计次。iLAB 入口表示带票据的访问，登录结果单独统计。来源缺失归入直接访问。数据仅作趋势参考。</p></section>'+
    trend(range===1?data.series.slice(-7):rows,'每日访问量')+trend(weeks,'每周访问量 · 最近四个连续七天')+
    '<section class="panel audit-panel"><h2>近期匿名访问 · 最多 30 条</h2><p>仅保留 30 天的页面与操作摘要，每次最多 32 项。时间按本机时区显示。</p><div class="teacher-table-scroll"><table class="teacher-table"><thead><tr><th>到访时间</th><th>来源</th><th>可见时长</th><th>浏览与操作</th></tr></thead><tbody>'+
    (data.recent.map(r=>'<tr><td>'+e(new Date(r.at).toLocaleString('zh-CN'))+'</td><td>'+e(sources[r.source])+'</td><td>'+duration(r.seconds)+'</td><td class="stat-trail">'+r.events.split(',').map(x=>e(names[x]||'页面')).join(' → ')+'</td></tr>').join('')||'<tr><td colspan="4">暂无匿名访问记录</td></tr>')+'</tbody></table></div></section>';
}
export function resourcesView(data){
  const {usage:u,limits:l}=data;
  const display=(key,value)=>key==='bytes'?(value/1000000).toFixed(2)+' MB':n(value);
  return head('系统资源监控',data)+'<div class="stat-grid">'+
    Object.entries({bytes:'当前数据库容量',requests:'今日后端请求 · 估算',reads:'今日读取行数 · 估算',writes:'今日写入行数 · 估算'}).map(([k,title])=>{
      const ratio=u[k]/l[k];
      return '<article class="panel stat-card"><small>'+title+'</small><strong>'+display(k,u[k])+'</strong><meter min="0" max="1" high="0.7" optimum="0" value="'+Math.min(1,ratio)+'"></meter><span>'+pct(u[k],l[k])+' / 免费上限 '+display(k,l[k])+'</span>'+(ratio>=0.7?'<b class="stat-warn">用量较高，请检查 Cloudflare 控制台</b>':'')+'</article>';
    }).join('')+
    '</div><section class="panel stat-section"><h2>访问统计保护</h2><p>今日已写入 '+n(u.analytics)+' / 5,000 次访问摘要。统计在摘要写入达上限、任一每日指标达 70% 或当前数据库达 80% 时暂停。此限制仅针对访问统计。</p><p>数据库容量为当前对象实测值。每日估算从功能上线开始，仅包含本实验服务处理的请求和 SQL 操作。每 16 次请求或间隔一分钟后的首次请求保存计数，服务重启可能少计。跨域预检、索引、平台内部操作与其他项目等可能产生额外用量。</p><p>免费额度由账号内服务共享。以 Cloudflare 控制台为准，额度用尽可能导致当天请求失败。</p></section>';
}
