import {starter,extraStarter} from './descent.js'
export const courses = {
  1:['人口预测：微分方程模型'],
  2:['梯度下降法','选方向','走十步','看路线','学会停止','调步长','换地形'],
  3:['矩形区域电势的有限差分法','边界条件','四点平均','三个未知数','同步迭代','读出电场','网格误差','曲线边界'],
  4:['人工智能辅助光栅设计','认识光通信','搭建光栅','评价性能','探索高度','AI 辅助设计','独立验证'],
  5:['光栅逆向设计与工程优化','结构建模','RCWA 求解','目标函数','算法对比','独立验证','工程复核']
}
export const stepsFor = n => courses[n].slice(1).map((title,j)=>({id:'lab'+n+'-'+(j+1),title}))
export const stepName = (n,j) => stepsFor(n)[j]?.id || ('lab'+n+(n===2&&j===6?'-extra':'-report'))
export function snapshot(n, state, attemptId, snapshotId, aiUsage){
  const {d,ready,report}=state
  if(!ready)throw Error('请完成各环节和报告，确认后再提交。')
  const answers=stepsFor(n).map(({id,title},j)=>{
    let code='',observation=''
    if(n===2){
      observation=d.notes[j]||''
      if(j===3 && d.code?.trim() && d.code.trim()!==starter.trim())code=d.code
      if(j===5 && d.extra?.trim() && d.extra.trim()!==extraStarter.trim())code=d.extra
    }
    if(n===3){const t=d.tasks[j];code=t.code||'';observation=[t.pred,t.data,t.note].filter(Boolean).join('\n')}
    if(n===4)observation=j===4?[d.prompt,d.ai].join('\n'):j===5?d.note:(state.responses?.[j]||'')
    if(n===5)observation=(j?d.notes[j]:state.responses?.[0])||''
    return {taskId:id,title,code,observation,confirmed:true}
  })
  const results=n===5?{mode:d.mode,initial:d.x,convergence:d.base,responses:state.responses,finalDimensions:d.opt?.[d.pick]?.x,weights:d.w,budget:d.n,algorithms:d.opt,selected:d.pick,verification:d.verify,device:d.device,tolerances:d.tol}:
    n===4?{dimensions:d.x,finalDimensions:d.run?.at(-1)?.slice(1,6),source:d.source,
      wavelength:d.wave,trial:d.trial,trials:d.trials,weight:d.weight,history:d.run,responses:state.responses,
      grid:{wavelengthNm:[1525,1570,0.5],incidenceDeg:[47,55,0.25],order:'每个角度依次记录 91 个波长，列为 TE、TM'},verification:d.verified}:
    n===3?{boundary:d.bound,runs:d.runs}: {firstX:d.firstX,sign:d.sign,
      comparisons:d.confirmed?.map(section=>section?.checked ? section.seen : null),
      params:d.params}
  return {schemaVersion:1,kind:'experiment-final-snapshot',experimentId:n,attemptId,snapshotId,
    title:courses[n][0],answers,report,aiUsage,results,
    figures:n===3?[...d.tasks.map(t=>t.img),d.six].filter(Boolean):[]}
}
