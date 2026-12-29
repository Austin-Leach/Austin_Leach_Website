import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.dirname(fileURLToPath(import.meta.url));
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json', '.woff2':'font/woff2', '.jpg':'image/jpeg', '.png':'image/png', '.pdf':'application/pdf' };
types['.webm']='video/webm'
types['.mp4']='video/mp4'
types['.webp']='image/webp'
http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!['index.html', 'display.css', 'display.js', 'content.js', 'orbit.js'].includes(relative) && !relative.startsWith('assets/')) { res.writeHead(404).end('Not found'); return; }
    const target = path.resolve(root, relative);
    if (!target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(target);
    res.writeHead(200, { 'Content-Type':types[path.extname(target)] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(4174, '127.0.0.1', () => console.log('Open http://127.0.0.1:4174 - Ctrl+C stops the preview.'));
