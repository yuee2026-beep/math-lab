export const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export function formatDate(timestamp) {
  if (!timestamp) return '尚未保存';
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(timestamp));
}
export function downloadFile(name, body, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function highlightMatlab(source) {
  const pattern = /(%[^\n]*|'(?:''|[^'\n])*'|\b(?:for|while|if|elseif|else|end|function|return|break|continue|switch|case|otherwise|try|catch)\b|\b\d+(?:\.\d+)?\b)/g;
  let result = '', previous = 0;
  for (const match of source.matchAll(pattern)) {
    result += escapeHTML(source.slice(previous, match.index));
    const token = match[0];
    const kind = token.startsWith('%') ? 'comment' : token.startsWith("'") ? 'string' : /^\d/.test(token) ? 'number' : 'keyword';
    result += `<span class="syntax-${kind}">${escapeHTML(token)}</span>`;
    previous = match.index + token.length;
  }
  return result + escapeHTML(source.slice(previous)) + '\n';
}
export function shortId() { return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`; }

// The stored order is seven section images followed by an optional Jacobi montage.
export function submissionFigures(snapshot) {
  const images=snapshot.figures||[];
  const indices=snapshot.experimentId===3?snapshot.results?.figureIndices:null;
  const mapped=Array.isArray(indices)&&indices.length===images.length&&new Set(indices).size===indices.length&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<=7);
  const order=images.map((image,j)=>({image,i:mapped?indices[j]:j}));
  const rank=i=>i===7?3.5:i;
  if(snapshot.experimentId===3)order.sort((a,b)=>rank(a.i)-rank(b.i));
  return order.map(({image,i})=>{
    const caption=i===7?'第 4 节 · 迭代求解 · 阈值 10⁻¹⁰ V 下的六个时刻':
      '第 '+(i+1)+' 节 · '+(snapshot.answers[i]?.title||'实验图');
    return '<figure style="margin:1em 0;break-inside:avoid"><figcaption>'+escapeHTML(caption)+'</figcaption><img alt="'+escapeHTML(caption)+'" style="max-width:100%;height:auto" src="'+escapeHTML(image)+'"></figure>';
  }).join('');
}
export function illustratedReview(snapshot,text) {
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+escapeHTML(snapshot.title)+' · 教师评阅</title>'+
    '<style>body{max-width:900px;margin:2rem auto;padding:1rem;color:#183b34;font:16px/1.75 sans-serif}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}figcaption{font-weight:bold}</style>'+
    '<body><pre>'+escapeHTML(text)+'</pre>'+submissionFigures(snapshot)+'</body></html>';
}
