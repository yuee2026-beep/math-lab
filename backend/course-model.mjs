import {courses,stepsFor,timedSteps} from '../scripts/catalog.js';
import {ApiError,text} from './validation.mjs';

export const courseSteps=[2,3,4,5].flatMap(n=>timedSteps(n));
export function experimentFor(step) {
  return Number(/^lab([2-5])-/.exec(step)?.[1] || 1);
}
const invalid=message=>{throw new ApiError(400,message)};
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function checkData(v,depth=0){
  if(depth>14)invalid('实验数据层级过深。');
  if(typeof v==='number'&&!Number.isFinite(v))invalid('计算结果包含无效数字。');
  if(v && typeof v==='object'){
    for(const k of Object.keys(v)){
      if(['__proto__','prototype','constructor'].includes(k))invalid('实验数据字段无效。');
      checkData(v[k],depth+1);
    }
  }
}
function resultsFor(n,r){
  if(!r || typeof r!=='object'||Array.isArray(r))invalid('缺少实验计算记录。');
  const keys={
    2:'firstX sign comparisons params',
    3:'boundary runs figureIndices',
    4:'dimensions finalDimensions source wavelength trial trials weight history responses grid verification',
    5:'mode initial convergence responses finalDimensions modelWeights weights budget algorithms selected verification device tolerances'
  }[n].split(' ');
  const result=Object.fromEntries(keys.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]]));
  checkData(result);
  if(n===5){
    // Cached clients may still append a zero for the PDL constraint.
    if(vector(result.weights,3) && result.weights[2]===0) result.weights=result.weights.slice(0,2);
    if(Object.hasOwn(result,'modelWeights') && !vector(result.modelWeights,2)) invalid('请核对第三环节的两个效率权重。');
  }
  if(n===2 && (!['minus','plus'].includes(r.sign)||!String(r.firstX??'').trim()||!Array.isArray(r.params)||r.params.length<6))invalid('请补充梯度下降的方向、初值和实验参数。');
  if(n===3 && (!Number.isFinite(r.boundary?.flat)||!r.runs||!Object.keys(r.runs).length))invalid('请完成边界条件与同步迭代实验。');
  if(n>=4){
    if(!vector(r.finalDimensions,5)||!Array.isArray(r.verification)||r.verification.length!==3003||!r.verification.every(v=>vector(v,2)))invalid('请完成光栅独立验证并保留完整的双偏振数据。');
    if(!Array.isArray(r.responses)||r.responses.length<6||r.responses.slice(0,6).some(x=>typeof x!=='string'||!x.trim()||['待确认','未作答'].includes(x)))invalid('请完成六个环节的随堂判断。');
    if(n===4 && (!vector(r.dimensions,5)||!Array.isArray(r.history)||!r.history.length||!Array.isArray(r.trials)||r.trials.length<2))invalid('请完成高度探索和联合设计。');
    if(n===5 && (![24,48,96].includes(r.budget)||![0,1,2].includes(r.selected)||!vector(r.initial,5)||!vector(result.weights,2)||!Array.isArray(r.algorithms)||r.algorithms.length!==3||
      !r.algorithms.every(a=>vector(a?.x,5)&&Number.isFinite(a.loss))||!r.algorithms[r.selected].x.every((v,i)=>v===r.finalDimensions[i])||
      !r.convergence?.length||!r.device?.length||!r.tolerances?.length))invalid('请完整记录收敛、算法对比、器件和公差复核结果。');
  }
  return result;
}
export function courseSubmission(input,steps){
  const n=input.experimentId, tasks=stepsFor(n);
  if(input.kind!=='experiment-final-snapshot'||!Array.isArray(input.answers)||input.answers.length!==tasks.length)invalid('实验报告任务数量不正确。');
  const missing=tasks.filter(t=>!steps.some(s=>(s.step_id===t.id || s.step_id===t.id+'-work') && s.elapsed_ms>0));
  if(missing.length)invalid('请重新进入并学习以下环节：'+missing.map(t=>t.title).join('、'));
  const answers=tasks.map(({id,title})=>{
    const a=input.answers.find(a=>a?.taskId===id);
    if(!a||a.confirmed!==true)invalid('请先确认「'+title+'」。');
    return {taskId:id,title,confirmed:true,code:text(a.code??'','程序',200000,true),observation:text(a.observation??'','观察',50000,true)};
  });
  const figures=input.figures??[];
  if(!Array.isArray(figures)||figures.length>(n===3?8:0))invalid('实验插图数量无效。');
  const indices=input.results?.figureIndices;
  if(n===3 && indices!==undefined && (!Array.isArray(indices)||indices.length!==figures.length||
    new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>7)))invalid('实验插图序号无效。');
  for(const image of figures){
    if(typeof image!=='string'||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image))invalid('实验图必须使用实验页面生成的 JPEG。');
    const bytes=Buffer.from(image.slice(23),'base64');
    if(bytes.length<20 || bytes.at(-2)!==255 || bytes.at(-1)!==217)invalid('实验插图不完整。');
  }
  return {title:courses[n][0],answers,report:text(input.report,'实验报告',500000),figures,results:resultsFor(n,input.results)};
}
