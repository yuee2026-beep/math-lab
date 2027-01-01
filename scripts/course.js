import {starter,extraStarter} from './descent.js'
import {courses,stepsFor} from './catalog.js'
export {courses,stepsFor,stepName} from './catalog.js'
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
  const slots=n===3?[...d.tasks.map(t=>t.img),d.six]:[]
  const results=n===5?{
      mode:d.mode,initial:d.x,convergence:d.base,scans23:d.scan23,tolerance23:d.tolerance23,
      responses:state.responses,finalDimensions:d.opt?.[d.pick]?.x,
      // The main search fixes the objective even when the student changes section 3.
      modelWeights:d.explorationWeights??d.w,weights:d.w,
      customSearch:!!d.extra42,searchInitial:d.start42??d.x,source42:d.source42,seed42:d.seed42,
      budget:d.n,algorithms:d.opt,selected:d.pick,verification:d.verify,
      ideal61:d.ideal61,device:d.device,tolerances:d.tol,joint63:d.joint63
    }:
    n===4?{dimensions:d.x,finalDimensions:d.run?.at(-1)?.slice(1,6),source:d.source,
      wavelength:d.wave,trial:d.trial,trials:d.trials,weight:d.weight,history:d.run,responses:state.responses,
      grid:{wavelengthNm:[1525,1570,0.5],incidenceDeg:[47,55,0.25],order:'每个角度依次记录 91 个波长，列为 TE、TM'},verification:d.verified}:
    n===3?{boundary:d.bound,runs:d.runs,figureIndices:slots.flatMap((v,i)=>v?[i]:[])}: {firstX:d.firstX,sign:d.sign,
      comparisons:d.confirmed?.map(section=>section?.checked ? section.seen : null),
      params:d.params}
  return {schemaVersion:1,kind:'experiment-final-snapshot',experimentId:n,attemptId,snapshotId,
    title:courses[n][0],answers,report,aiUsage,results,
    figures:slots.filter(Boolean)}
}
