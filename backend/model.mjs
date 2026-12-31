import {systemEstimate} from '../scripts/ai-common.js';
import { STAGE_IDS, STAGES, LEARNING_STEPS } from '../src/content.js';
import {ApiError,text,identifier,integer} from './validation.mjs';
import {courseSteps,courseSubmission,experimentFor} from './course-model.mjs';
export {ApiError,text,identifier,integer};
const fail=message=>{throw new ApiError(400,message)};
export const STEP_TITLES = Object.fromEntries([...LEARNING_STEPS,...courseSteps]);
export function validateAi(input) {
  if (!input || input.confirmed !== true) fail('请确认本次实验的 AI 使用声明。');
  const count = integer(input.ai_call_count, 'AI 使用次数', 0, 1000000);
  const models = input.ai_models_used, scenarios = input.ai_usage_scenarios;
  if (!Array.isArray(models) || models.length > 12 || !Array.isArray(scenarios) || scenarios.length > 12 || (count > 0 && (!models.length || !scenarios.length)) || (count === 0 && (models.length || scenarios.length))) fail('AI 模型与使用场景声明不完整。');
  const data = {
    ai_call_count: count,
    ai_models_used: models.map(m => {
      if (!['公有云服务', '私有化部署', '混合服务', '本地运行'].includes(m?.deployment)) fail('AI 部署方式无效。');
      return { model: text(m.model, '模型', 100), version: text(m.version, '版本', 100), deployment: m.deployment, ...(m.provider ? { provider: text(m.provider, '提供方', 100) } : {}) };
    }),
    ai_usage_scenarios: scenarios.map(s => text(s, 'AI 场景', 200)),
    ai_remark: text(input.ai_remark || '', 'AI 备注', 500, true)
  };
  for (const key of ['ai_input_token_count', 'ai_output_token_count']) if (input[key] !== undefined) data[key] = integer(input[key], 'AI token 数', 0, Number.MAX_SAFE_INTEGER);
  return data;
}
export function validateSnapshot(input, user, attempt, steps, now) {
  if (!input || input.schemaVersion !== 1 || ![1,2,3,4,5].includes(input.experimentId)) fail('实验快照格式无效。');
  identifier(input.attemptId); identifier(input.snapshotId);
  if (steps.some(s=>!Object.hasOwn(STEP_TITLES,s.step_id)||experimentFor(s.step_id)!==input.experimentId)) fail('学习记录与实验编号不符，请新建记录。');
  const n=input.experimentId;
  if(n===1 && (!Array.isArray(input.answers) || input.answers.length !== 4 || new Set(input.answers.map(a => a?.taskId)).size !== 4)) fail('须提交四个不同任务的最终代码。');
  const work = n!==1 ? courseSubmission(input,steps) : {title:"人口预测：微分方程模型",answers: STAGE_IDS.map(id => {
    const a = input.answers.find(answer => answer?.taskId === id);
    if (!a) fail('编程任务不完整。');
    const code = text(a.code, '代码', 200000);
    if (code.trim() === STAGES[id].template.trim()) fail('请完成代码后提交。');
    return { taskId: id, title: STAGES[id].title, code, observation: text(a.observation || '', '观察', 10000, true) };
  })};
  if (!attempt || steps.filter(s => s.elapsed_ms > 0).length < 10) fail('正式提交至少需要十个已记录用时的真实学习步骤，请完成导览中的理解、编程和汇总环节。');
  return {
    schemaVersion: 1, experimentId: n, attemptId: input.attemptId, snapshotId: input.snapshotId,
    ...work, student: { id: user.id, username: user.username, displayName: user.display_name },
    startTime: attempt.started_at, endTime: now,
    learningSteps: steps.filter(s => s.elapsed_ms > 0).map(s => ({ id: s.step_id, title: STEP_TITLES[s.step_id], startTime: s.started_at, endTime: s.ended_at, timeUsed: Math.max(1, Math.ceil(s.elapsed_ms / 1000)), visits: s.visits })),
    aiUsage: validateAi(input.aiUsage), aiProvenance: 'student-declared'
  };
}
export function validateGrade(input, snapshot) {
  if (input?.confirmFinal !== true) fail('请明确确认最终成绩；回传后 iLAB 完成记录不可修改。');
  const score = integer(input.score, '总分');
  const feedback = text(input.feedback, '教师反馈', 5000);
  if (!Array.isArray(input.steps) || input.steps.length !== snapshot.learningSteps.length || new Set(input.steps.map(s => s.id)).size !== input.steps.length) fail('请对每个真实学习步骤给分。');
  const steps = snapshot.learningSteps.map(step => {
    const value = input.steps.find(s => s.id === step.id);
    if (!value) fail('步骤评分不完整。');
    return { id: step.id, score: integer(value.score, '步骤成绩'), evaluation: text(value.evaluation || '教师评阅', '步骤评价', 200), scoringModel: text(value.scoringModel || '教师依代码、观察与过程记录综合评阅；步骤采用百分制独立评分。', '赋分模型', 200) };
  });
  const aiSource=input.aiSource===undefined?'student':input.aiSource;
  if(!['student','system'].includes(aiSource))fail('请选择有效的 AI 记录来源。');
  const grade={score,feedback,steps,aiSource};
  if(aiSource==='system'){
    const estimate=systemEstimate(snapshot);
    if(!estimate)fail('该历史报告没有系统记录。');
    grade.aiEstimate=validateAi({...estimate,confirmed:true});
  }
  return grade;
}
export function toIlabPayload(config, submission, grade) {
  const snapshot = submission.snapshot;
  return {
    username: snapshot.student.username, title: config.projectTitle, childProjectTitle: snapshot.title,
    status: 1, score: grade.score, appid: config.appid, originId: submission.id,
    startTime: snapshot.startTime, endTime: snapshot.endTime,
    timeUsed: Math.max(1, Math.ceil((snapshot.endTime - snapshot.startTime) / 1000)),
    steps: snapshot.learningSteps.map((step, i) => {
      const marked = grade.steps.find(s => s.id === step.id);
      return { seq: i + 1, title: step.title, startTime: step.startTime, endTime: step.endTime, timeUsed: Math.max(1, Math.floor((step.endTime - step.startTime) / 1000)), expectTime: /-(code|work)$/.test(step.id) ? 600 : 120, maxScore: 100, score: marked.score, repeatCount: step.visits, evaluation: marked.evaluation, scoringModel: marked.scoringModel, remarks: `服务器记录起止时间跨度；有效活动用时 ${step.timeUsed} 秒。`, ext_data: { activeTimeUsed: step.timeUsed } };
    }),
    ai_data: grade.aiSource==='system'?grade.aiEstimate:snapshot.aiUsage
  };
}
export function reportText(submission, grade) {
  const s = submission.snapshot;
  return `人工智能辅助工程建模与优化设计虚拟仿真实验系统\n实验报告：${s.title}\n学生：${s.student.displayName}（${s.student.username}）\n记录：${submission.id}\n成绩：${grade.score}/100\n教师反馈：${grade.feedback}\nAI 使用记录（${grade.aiSource==='system'?'系统估算':'学生自报'}）：${JSON.stringify(grade.aiSource==='system'?grade.aiEstimate:s.aiUsage, null, 2)}\n\n` + (s.report ? '学生报告：\n'+s.report+'\n\n' : '') + s.answers.map(a => `${a.taskId.toUpperCase()} ${a.title}\n观察：${a.observation}${a.code ? '\nMATLAB 源码：\n'+a.code : ''}`).join('\n\n') + (s.results?'\n\n计算结果：\n'+JSON.stringify(s.results):'') + (s.figures?.length?'\n插图 '+s.figures.length+' 张，见教师工作台图文报告。':'') + '\n\n学习过程：\n' + s.learningSteps.map(step => `${step.title}，用时 ${step.timeUsed} 秒，访问 ${step.visits} 次`).join('\n');
}
