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
