import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.isDirectory()) await copyTree(join(from, entry.name), join(to, entry.name));
    else await copyFile(join(from, entry.name), join(to, entry.name));
  }
}
await mkdir(dist, { recursive: true });
for (const file of ['index.html', 'config.json']) await copyFile(join(root, file), join(dist, file));
for (const folder of ['src', 'assets', 'teacher']) await copyTree(join(root, folder), join(dist, folder));
await copyFile(join(root, 'assets', 'favicon.svg'), join(dist, 'favicon.svg'));
await copyFile(join(root, 'assets', '.nojekyll'), join(dist, '.nojekyll'));
console.log('构建完成：dist/。所有资源均为相对路径，可部署到 GitHub Pages 仓库子目录。');
