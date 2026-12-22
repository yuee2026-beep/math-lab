import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const site = 'https://yuee2026-beep.github.io';
export async function checkBackend(origin, environment, request = fetch) {
  if (!['production', 'sandbox'].includes(environment) || !origin?.startsWith('https://') || new URL(origin).origin !== origin)
    throw Error('Expected a bare HTTPS origin and production or sandbox.');
  const options = { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000) };
  const health = await request(origin + '/api/health', { ...options, headers: { Origin: site } });
  if (!health.ok || health.headers.get('access-control-allow-origin') !== site)
    throw Error('Health or Pages origin check failed.');
  const data = await health.json();
  if (data.ok !== true || data.environment !== environment || data.projectId !== '14447')
    throw Error('Wrong iLAB project or environment.');
  for (const path of ['/api/ilab/auth', '/api/ilab/submissions', '/api/teacher/login']) {
    const res = await request(origin + path, { ...options, method: 'OPTIONS', headers: {
      Origin: site, 'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type'
    } });
    const allows = (header, value) => res.headers.get('access-control-allow-' + header)?.toLowerCase().split(/\s*,\s*/).includes(value);
    if (!res.ok || res.headers.get('access-control-allow-origin') !== site || !allows('methods','post') ||
        !allows('headers','authorization') || !allows('headers','content-type')) throw Error('Pages preflight failed for ' + path);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , origin, environment] = process.argv;
  await checkBackend(origin, environment);
  const file = new URL('../config.json', import.meta.url);
  const config = JSON.parse(await readFile(file, 'utf8'));
  config.mode = 'connected';
  config.environment = environment;
  config.ilab.enabled = true;
  config.ilab.backendBaseUrl = origin;
  await writeFile(file, JSON.stringify(config, null, 2) + '\n');
}
