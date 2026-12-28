export const courses = {
  1:['人口预测：微分方程模型'],
  2:['梯度下降法','下降方向','迭代计算','下降轨迹','停止准则','步长分析','初值敏感性'],
  3:['矩形区域电势的有限差分法','边界条件','四点平均','三个未知数','同步迭代','读出电场','网格误差','曲线边界'],
  4:['人工智能辅助光栅设计','认识光通信','搭建光栅','评价性能','探索高度','AI 辅助设计','独立验证'],
  5:['光栅逆向设计与工程优化','结构建模','RCWA 求解','目标函数','算法对比','独立验证','工程复核']
}
export const stepsFor = n => courses[n].slice(1).map((title,j)=>({id:'lab'+n+'-'+(j+1),title}))
export const stepName = (n,j) => stepsFor(n)[j]?.id || ('lab'+n+(n===2&&j===6?'-extra':'-report'))

export const timedSteps = n => [
  ...stepsFor(n).flatMap(({id,title})=>[[id,title+' · 理解'],[id+'-work',title+' · 实践']]),
  ...(n===2?[['lab2-extra','拓展练习']]:[]),
  ['lab'+n+'-report','报告整理与核对']
];
