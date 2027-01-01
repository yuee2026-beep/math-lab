import { STAGES, STAGE_IDS } from './content.js';
import { shortId } from './utils.js';
export const DRAFT_VERSION = 1;
export function createDraft() {
  return {
    version: DRAFT_VERSION, experimentId: 1, attemptId: shortId(), createdAt: Date.now(), updatedAt: null,
    lastRoute: '/experiment/1/intro', scope: 'guest',
    stages: Object.fromEntries(STAGE_IDS.map(id => [id, { code: STAGES[id].template, note: '', savedCode: '', savedNote: '', savedAt: null, checks: [], hints: [] }])),
    events: [], steps: {}, snapshots: [], aiUsage: { confirmed: false, ai_call_count: 0, ai_models_used: [], ai_usage_scenarios: [], ai_remark: '' }
  };
}
export function validateScenarios(lines) {
  if (lines.length > 12 || lines.some(line => typeof line !== 'string' || line.length > 200)) throw new Error('AI 使用场景最多 12 行，每行最多 200 个字符。请修改后再确认。');
}
export function normaliseDraft(input, localScope = null) {
  if (!input || typeof input !== 'object' || input.version !== DRAFT_VERSION || input.experimentId !== 1 || !input.stages) throw new Error('这不是兼容的实验一草稿文件。');
  const draft = createDraft();
  draft.attemptId = typeof input.attemptId === 'string' && input.attemptId.length < 100 ? input.attemptId : draft.attemptId;
  if (localScope && input.scope === localScope && localScope.startsWith('student:')) {
    const receipt = input.receipt || input.snapshots?.find?.(item=>item?.attemptId===draft.attemptId)?.receipt;
    if (typeof receipt?.receiptId === 'string' && receipt.receiptId) draft.receipt = {receiptId:receipt.receiptId};
  }
  draft.createdAt = Number.isFinite(input.createdAt) ? input.createdAt : draft.createdAt;
  draft.updatedAt = Number.isFinite(input.updatedAt) ? input.updatedAt : null;
  draft.lastRoute = /^\/experiment\/1\/(intro|data|a|b|c|d|summary|extension)$/.test(input.lastRoute) ? input.lastRoute : draft.lastRoute;
  for (const id of STAGE_IDS) {
    const source = input.stages[id];
    if (!source || typeof source.code !== 'string' || source.code.length > 200000 || source.code.includes('\0') || typeof source.note !== 'string' || source.note.length > 10000 || source.note.includes('\0')) throw new Error('草稿中的代码或笔记格式不正确，或文件过大。');
    const target = draft.stages[id];
    target.code = source.code; target.note = source.note;
    target.savedCode = typeof source.savedCode === 'string' && source.savedCode.length <= 200000 ? source.savedCode : '';
    target.savedNote = typeof source.savedNote === 'string' && source.savedNote.length <= 10000 ? source.savedNote : '';
    target.savedAt = Number.isFinite(source.savedAt) && target.savedCode.trim() && target.savedCode.trim() !== STAGES[id].template.trim() && !target.savedCode.includes('\0') && !target.savedNote.includes('\0') ? source.savedAt : null;
    target.checks = Array.isArray(source.checks) ? source.checks.filter(x => Number.isInteger(x) && x >= 0 && x < 3) : [];
    target.hints = Array.isArray(source.hints) ? source.hints.filter(x => Number.isInteger(x) && x >= 0 && x < 3) : [];
  }
  // Imported files cannot authenticate a student or manufacture platform receipts.
  draft.events = Array.isArray(input.events) ? input.events.slice(-600).filter(event => event && typeof event.type === 'string' && event.type.length < 60 && Number.isFinite(event.at)).map(event => ({ type: event.type, at: event.at, stage: STAGE_IDS.includes(event.stage) ? event.stage : undefined })) : [];
  if (input.steps && typeof input.steps === 'object') for (const [id, step] of Object.entries(input.steps)) {
    if (/^[a-z-]{1,30}$/.test(id) && Number.isFinite(step?.startTime) && Number.isFinite(step?.endTime)) draft.steps[id] = { startTime: step.startTime, endTime: step.endTime, visits: Math.min(999, Math.max(1, Number(step.visits) || 1)) };
  }
  if (input.aiUsage && typeof input.aiUsage === 'object') {
    const ai = input.aiUsage;
    if(Array.isArray(ai.ai_usage_scenarios)) validateScenarios(ai.ai_usage_scenarios);
    draft.aiUsage = { confirmed: !!localScope && localScope === input.scope && ai.confirmed === true, ai_call_count: Number.isSafeInteger(ai.ai_call_count) && ai.ai_call_count >= 0 ? ai.ai_call_count : 0,
      ai_models_used: Array.isArray(ai.ai_models_used) ? ai.ai_models_used.slice(0, 12).filter(m => m && ['model','version','deployment'].every(k => typeof m[k] === 'string' && m[k].length <= 100)).map(m => ({ model: m.model, version: m.version, deployment: m.deployment, provider: typeof m.provider === 'string' ? m.provider.slice(0, 100) : '' })) : [],
      ai_usage_scenarios: Array.isArray(ai.ai_usage_scenarios) ? ai.ai_usage_scenarios : [], ai_remark: typeof ai.ai_remark === 'string' ? ai.ai_remark.slice(0, 500) : '' };
  }
  const estimate=input.aiEstimate;
  if(localScope && input.scope===localScope && estimate && Number.isSafeInteger(estimate.actions) && Array.isArray(estimate.names)){
    draft.aiEstimate={actions:estimate.actions,calls:String(estimate.calls).slice(0,7),names:estimate.names.filter(n=>typeof n==='string'&&n.length<=100).slice(0,4),
      other:String(estimate.other||'').slice(0,100),overrides:Array.isArray(estimate.overrides)?estimate.overrides.filter(m=>m&&['model','provider','version'].every(k=>typeof m[k]==='string'&&m[k].length<=100)).slice(0,12):[]};
  }
  return draft;
}
export const savedCount = draft => STAGE_IDS.filter(id => draft.stages[id].savedAt).length;
export const isModified = (draft, id) => draft.stages[id].code !== (draft.stages[id].savedCode || STAGES[id].template) || draft.stages[id].note !== draft.stages[id].savedNote;
export function saveStage(draft, id, now = Date.now()) {
  if (draft.receipt) throw new Error('本次实验已提交，请新建实验记录。');
  const stage = draft.stages[id];
  if(stage?.code.length>200000) throw new Error('单题代码不能超过 200,000 个字符。');
  if(stage?.note.length>10000) throw new Error('单题观察不能超过 10,000 个字符。');
  if(stage?.code.includes('\0') || stage?.note.includes('\0')) throw new Error('代码或观察中含有无效字符，请检查后重新保存。');
  if (!stage || stage.code.trim() === STAGES[id].template.trim() || !stage.code.trim()) throw new Error('请先在模板中补充你的代码，再保存本题答案。');
  stage.savedCode = stage.code; stage.savedNote = stage.note; stage.savedAt = now; draft.updatedAt = now;
}
export function recordStep(draft, id, now = Date.now()) {
  const existing = draft.steps[id];
  draft.steps[id] = { startTime: existing?.startTime ?? now, endTime: now, visits: (existing?.visits ?? 0) + 1 };
}
export function makeSnapshot(draft, identity = null, now = Date.now()) {
  if(draft.receipt) throw new Error('本次实验已提交，请在学习记录中查看。');
  const {ai_call_count:count,ai_models_used:models,ai_usage_scenarios:scenarios}=draft.aiUsage;
  validateScenarios(scenarios);
  if (!Number.isSafeInteger(count)||count<0||count>1000000) throw new Error('请核对 AI 使用次数。');
  if (!count && (models.length||scenarios.length)) throw new Error('AI 使用次数为 0，请核对模型和场景。');
  if (count) {
    if (!models.length) throw new Error('请添加使用过的 AI 模型。');
    models.forEach((m,i)=>{
      if (!m.model.trim()||!m.version.trim()) throw new Error('请填写第 '+(i+1)+' 个 AI 模型的名称和版本，版本不详可填“未知”。');
    });
    if (!scenarios.length||scenarios.some(s=>!s.trim())) throw new Error('请填写 AI 使用场景。');
  }
  if (savedCount(draft) !== 4) throw new Error('请先保存四个编程任务的答案。');
  if (STAGE_IDS.some(id => isModified(draft, id))) throw new Error('有修改尚未保存为本题答案，请先保存。');
  return {
    schemaVersion: 1, kind: 'experiment-final-snapshot', experimentId: 1,
    attemptId: draft.attemptId, snapshotId: shortId(), createdAt: now,
    student: identity ? { id: identity.id, displayName: identity.displayName } : null,
    title: '人口预测：微分方程模型', startTime: draft.createdAt, endTime: now,
    answers: STAGE_IDS.map(id => ({ taskId: id, title: STAGES[id].title, code: draft.stages[id].savedCode, observation: draft.stages[id].savedNote, savedAt: draft.stages[id].savedAt, hintsViewed: [...draft.stages[id].hints] })),
    learningSteps: Object.entries(draft.steps).map(([id, step]) => ({ id, ...step })),
    aiUsage: structuredClone(draft.aiUsage),
    evaluation: { status: 'awaiting-teacher', score: null }, platformStatus: 'not-submitted'
  };
}
