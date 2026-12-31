import {courses} from './catalog.js';

export const providers={
  clipboard:{name:'仅复制'},
  doubao:{name:'豆包',url:'https://www.doubao.com/chat/'},
  deepseek:{name:'DeepSeek',url:'https://chat.deepseek.com/'},
  kimi:{name:'Kimi',url:'https://www.kimi.com/'},
  qwen:{name:'通义千问',url:'https://www.qianwen.com/chat/'}
};
// Provider defaults are labels, not claims about the external site's active model.
export const modelDefaults={
  '豆包':{model:'豆包 Seed',version:'2.0 Pro'},
  'DeepSeek':{model:'DeepSeek',version:'V4-Flash'},
  'Kimi':{model:'Kimi',version:'K3'},
  '通义千问':{model:'Qwen',version:'3.6-Plus'}
};
export function onlineModel(provider,override){
  const defaults=Object.hasOwn(modelDefaults,provider)?modelDefaults[provider]:{model:provider,version:'未知'};
  return {provider,model:override?.model?.trim()||defaults.model,version:override?.version?.trim()||defaults.version,deployment:'公有云服务'};
}
export const methods={web:'复制并打开',app:'客户端预填',copy:'复制提示词'};
export function topics(n){
  if(n===1)return ['人口建模假设','数据与时间单位','指数增长模型','估计人口增长率','拟合增长率','改进人口模型','报告论证','拓展研究'];
  return [...courses[n].slice(1),...(n===2?['AI 训练']:[]),'报告论证'];
}
export function scenario(n,event){
  return topics(n)[event.step]+(event.source==='code'?' · 编程验证':event.source==='custom'?' · 设计提问':'');
}
export function differences(n,events,ai){
  const launches=events.filter(e=>e.method!=='copy'), flags=[];
  if(ai.ai_call_count!==launches.length)flags.push('打开请求 '+launches.length+' 次，学生估计提问 '+ai.ai_call_count+' 次');
  const declared=new Set(ai.ai_models_used.map(m=>(m.provider||m.model).trim().toLowerCase()));
  const opened=new Set(launches.map(e=>providers[e.provider].name.toLowerCase()));
  if(ai.ai_call_count&&([...opened].some(x=>!declared.has(x))||[...declared].some(x=>!opened.has(x))))
    flags.push('声明的工具与本站打开记录不同');
  return flags;
}

export function systemEstimate(snapshot){
  if(!snapshot.aiReview)return null;
  if(snapshot.aiReview.estimate)return snapshot.aiReview.estimate;
  const launches=snapshot.aiReview.events.filter(e=>e.method==='web'||e.method==='app');
  const names=[...new Set(launches.map(e=>providers[e.provider].name))];
  const steps=[...new Set(launches.map(e=>topics(snapshot.experimentId)[e.step]))];
  return {
    ai_call_count:launches.length,
    ai_models_used:names.map(name=>onlineModel(name,snapshot.aiUsage.ai_models_used.find(m=>m.provider===name))),
    ai_usage_scenarios:steps,
    ai_remark:'教师选用系统估算。每次请求打开工具计一次，仅复制不计。模型信息采用默认值或学生更正，未经核实。'
  };
}
