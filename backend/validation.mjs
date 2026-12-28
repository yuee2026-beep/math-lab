export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = message => { throw new ApiError(400, message); };
export function text(value, label, max, empty = false) {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim()) || value.includes('\0')) fail(`${label}格式不正确。`);
  return value;
}
export function identifier(value) { if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value)) fail('记录标识格式不正确。'); return value; }
export function integer(value, label, min = 0, max = 100) { if (!Number.isSafeInteger(value) || value < min || value > max) fail(`${label}超出允许范围。`); return value; }
