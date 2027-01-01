export const courses = {
  1:['人口预测：微分方程模型'],
  2:['梯度下降法','下降方向','迭代计算','下降轨迹','停止准则','步长分析','初值敏感性'],
  3:['有限差分法求解二维静电场','物理建模','方程离散','直接求解','迭代求解','电场分析','精度检验','拓展应用'],
  4:['人工智能辅助光栅设计','认识光通信','搭建光栅','评价性能','探索高度','AI 辅助设计','独立验证'],
  5:['光栅逆向设计与工程优化','工程设计与挑战','数值建模与求解','优化模型构建','优化求解与方案选择','设计方案验证与评价','工程评价与设计改进']
}
export const stepsFor = n => courses[n].slice(1).map((title,j)=>({id:'lab'+n+'-'+(j+1),title}))
export const stepName = (n,j) => stepsFor(n)[j]?.id || ('lab'+n+(n===2&&j===6?'-extra':'-report'))

export const timedSteps = n => [
  ...stepsFor(n).flatMap(({id,title})=>[[id,title+' · 理解'],[id+'-work',title+' · 实践']]),
  ...(n===2?[['lab2-extra','拓展练习']]:[]),
  ['lab'+n+'-report','报告整理与核对']
];
