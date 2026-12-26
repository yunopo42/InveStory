// Modellerin resimlerini çeker: node tools/models/render/render.mjs MODELLER ÇIKTI [places,spending,scene,icon]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const [models, out, only] = process.argv.slice(2);
if (!models || !out) {
  console.error('Kullanım: node render.mjs MODELLER ÇIKTI [places,spending,scene,icon]');
  process.exit(1);
}
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = mkdtempSync(join(tmpdir(), 'render-'));
const types = { html: 'text/html', js: 'text/javascript', glb: 'model/gltf-binary' };

let browser;
let saved = 0;
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replaceAll('\\', '/');
  if (request.method === 'POST') {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    if (path.startsWith('/save/')) {
      const file = join(out, path.slice('/save/'.length));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.concat(chunks));
      saved += 1;
    }
    response.end();
    if (path === '/done') finish();
    return;
  }
  const file = path === '/' ? join(here, 'index.html') : path.startsWith('/models/') ? join(models, path.slice(8)) : join(root, path);
  try {
    const body = readFileSync(file);
    response.setHeader('Content-Type', types[file.split('.').pop()] ?? 'application/octet-stream');
    response.end(body);
  } catch {
    response.statusCode = 404;
    response.end();
  }
});

function finish() {
  console.log(`${saved} resim yazıldı.`);
  browser.on('exit', () => {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    process.exit(0);
  });
  browser.kill();
}

server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/${only ? `?only=${only}` : ''}`;
  browser = spawn(chrome, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', url], { stdio: 'ignore' });
});
