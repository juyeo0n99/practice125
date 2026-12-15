// 로컬 확인용 서버: rion-mvp 정적 파일 + /api/* 함수를 Vercel처럼 돌린다.
// GEMINI_API_KEY가 없으면 Gemini 호출을 가짜 답으로 바꿔 화면 흐름만 확인한다.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3] || 5173);

// rion-mvp/.env.local 에 GEMINI_API_KEY=... 가 있으면 읽는다 (이 파일은 .gitignore 로 깃허브에 안 올라간다)
try {
  fs.readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/).forEach(function (line) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) {}

if (!process.env.GEMINI_API_KEY && !process.env.NO_FAKE) {
  process.env.GEMINI_API_KEY = 'fake-key-for-local-test';
  const real = global.fetch;
  global.fetch = async function (url, opt) {
    if (String(url).indexOf('generativelanguage.googleapis.com') === -1) return real(url, opt);
    const body = JSON.parse(opt.body);
    const t = body.contents[0].parts[0].text;
    const name = (t.match(/- name: (.*)/) || [])[1];
    const mood = (t.match(/- 분위기: (.*)/) || [])[1];
    // 스트럭트는 일부러 이름을 넣은 답 → 지시문 위반이라 미리 쓴 한마디로 바뀌어야 한다
    const text = name === '스트럭트' ? '스트럭트는 좋은 카페예요!' : '(가짜 AI 답) ' + mood + '에 어울리는 곳이에요!';
    global.__calls = (global.__calls || 0) + 1;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/api\/([a-z]+)$/);
  if (m) {
    let raw = '';
    req.on('data', function (c) { raw += c; });
    req.on('end', function () {
      try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = raw; }
      const f = path.join(root, 'api', m[1] + '.js');
      if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('no api'); }
      Promise.resolve(require(f)(req, res)).catch(function (e) { console.error(e); res.statusCode = 500; res.end('error'); });
    });
    return;
  }
  if (u.pathname.indexOf('/_vercel/') === 0) { res.statusCode = 204; return res.end(); }
  let p = path.join(root, decodeURIComponent(u.pathname));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
}).listen(port, function () { console.log('dev server http://localhost:' + port + (process.env.GEMINI_API_KEY === 'fake-key-for-local-test' ? ' (가짜 Gemini)' : '')); });
