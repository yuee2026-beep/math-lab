import { resolve } from 'node:path';
export function readConfig(env = process.env) {
  const mode = env.ILAB_ENV || 'mock';
  if (!['mock', 'sandbox', 'production'].includes(mode)) throw new Error('ILAB_ENV 无效。');
  const host = env.HOST || '127.0.0.1', port = Number(env.PORT || 4192);
  if (mode === 'mock' && !['127.0.0.1', '::1', 'localhost'].includes(host)) throw new Error('模拟模式只允许本机访问。');
  const publicOrigin = env.PUBLIC_ORIGIN || `http://127.0.0.1:${port}`;
  if (new URL(publicOrigin).origin !== publicOrigin) throw new Error('PUBLIC_ORIGIN 必须是完整来源地址，不能带路径。');
  const loopbackTest = mode === 'sandbox' && ['127.0.0.1','::1','localhost'].includes(host) && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(publicOrigin) && env.ALLOW_LOOPBACK_TEST_HTTP === 'true';
  if (mode !== 'mock' && !publicOrigin.startsWith('https://') && !loopbackTest) throw new Error('真实平台联调服务须配置 HTTPS PUBLIC_ORIGIN；本机公共沙箱测试可明确启用 ALLOW_LOOPBACK_TEST_HTTP。');
  if (mode === 'production' && env.ILAB_PRODUCTION_APPROVED !== 'true') throw new Error('完成官方沙箱验收后才能明确设置 ILAB_PRODUCTION_APPROVED=true。');
  if (mode === 'sandbox' && env.ILAB_ALLOW_INSECURE_SANDBOX !== 'true') throw new Error('官方公共沙箱使用 HTTP；只能用公开测试账户并明确设置 ILAB_ALLOW_INSECURE_SANDBOX=true。');
  const key = env.TOKEN_ENCRYPTION_KEY ? Buffer.from(env.TOKEN_ENCRYPTION_KEY, 'base64') : null;
  if (key && key.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY 必须是 32 字节的 Base64。');
  if (mode !== 'mock' && (!env.ILAB_APPID || !env.ILAB_SECRET || !key)) throw new Error('请在私密配置中设置 ILAB_APPID、ILAB_SECRET 和 TOKEN_ENCRYPTION_KEY。');
  if (mode === 'sandbox' && env.ILAB_APPID !== '10000') throw new Error('官方公共沙箱使用测试 APPID 10000；不能使用生产密钥。');
  return {
    mode, host, port, publicOrigin,
    allowedOrigins: [...new Set([publicOrigin, ...(env.ALLOWED_FRONTEND_ORIGINS || '').split(',').filter(Boolean)])],
    appid: env.ILAB_APPID || 'mock_app', secret: env.ILAB_SECRET || '', key,
    upstream: mode === 'production' ? 'https://www.ilab-x.com' : 'http://39.105.173.29',
    database: resolve(env.DATABASE_PATH || `backend/data/${mode}.sqlite`),
    projectId: '14447', projectTitle: env.PROJECT_TITLE || 'AI-Assisted Engineering Modeling and Optimization Design',
    teacherUsername: env.TEACHER_BOOTSTRAP_USERNAME, teacherPassword: env.TEACHER_BOOTSTRAP_PASSWORD,
    serveFrontend: env.SERVE_FRONTEND !== 'false', sessionMs: 8 * 60 * 60 * 1000
  };
}
