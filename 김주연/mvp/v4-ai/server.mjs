// 로컬 미리보기용 서버: node server.mjs → http://localhost:5181
// index.html을 보여 주고, /api/ask 는 api/ask.js 를 그대로 불러 Vercel처럼 돌린다.
// 키는 이 폴더의 .env.local (GEMINI_API_KEY=...) 에서 읽는다. 없으면 「묻기」가 '키가 없어요'라고 답한다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 5181;
const DIR = fileURLToPath(new URL('.', import.meta.url));

try {
  for (const line of (await readFile(join(DIR, '.env.local'), 'utf8')).split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* .env.local 없음 */ }

const { default: ask } = await import('./api/ask.js');

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/ask') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    req.body = Buffer.concat(chunks).toString('utf8');
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(b)); return res; };
    return ask(req, res);
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(await readFile(join(DIR, 'index.html')));
  }
  res.writeHead(404); res.end('not found');
}).listen(PORT, () => console.log(`http://localhost:${PORT}  (키 ${process.env.GEMINI_API_KEY ? '있음' : '없음'})`));
