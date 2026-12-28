import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
const project = fileURLToPath(new URL('../', import.meta.url));
const root = process.argv.includes('--dist') ? resolve(project, 'dist') : project;
const portArg = process.argv.find(x => x.startsWith('--port='));
const port = Number(portArg?.slice(7)) || 4173;
const baseArg = process.argv.find(x => x.startsWith('--base='));
const base = baseArg ? `/${baseArg.slice(7).replace(/^\/+|\/+$/g,'')}/` : '/';
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    if (!url.pathname.startsWith(base)) { res.writeHead(404).end(); return; }
    let relative = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html';
    if (relative.endsWith('/')) relative += 'index.html';
    if (!/^(index\.html|config\.json|favicon\.svg|src\/[\w./-]+|assets\/[\w./-]+|teacher\/[\w./-]+)$/.test(relative) || relative.split('/').some(part => part.startsWith('.'))) { res.writeHead(404).end(); return; }
    const target = resolve(root, relative);
    if (!target.startsWith(resolve(root) + sep) || !(await stat(target)).isFile()) { res.writeHead(404).end(); return; }
    const body = await readFile(target);
    res.writeHead(200, { 'Content-Type': types[extname(target)] || 'application/octet-stream', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404).end('Not found'); }
});
server.listen(port, '127.0.0.1', () => console.log(`工程建模与优化实验室： http://127.0.0.1:${port}${base}`));
