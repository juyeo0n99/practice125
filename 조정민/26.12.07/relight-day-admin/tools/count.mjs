// 사용법: node tools/count.mjs 2026-12-08
// 그날(한국 날짜) 쌓인 기록을 세서 JSON 한 줄로 출력한다: {"day","visits","actions","bySrc"}
import { readFileSync } from 'node:fs';
import { list } from '@vercel/blob';

const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
for (const line of env.split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const day = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) { console.error('날짜를 YYYY-MM-DD로 주세요'); process.exit(1); }
let visits = 0, actions = 0, cursor;
const bySrc = {};
do {
  const r = await list({ prefix: `hits/${day}/`, limit: 1000, cursor });
  for (const b of r.blobs) {
    const parts = b.pathname.split('/');
    const src = parts[2] || 'direct';
    const bits = (parts[3] || '0-1').split('-');
    const n = parseInt(bits[0], 10) || 0;
    const v = bits[1] === '0' ? 0 : 1;
    visits += v; actions += n;
    bySrc[src] = bySrc[src] || { visits: 0, actions: 0 };
    bySrc[src].visits += v; bySrc[src].actions += n;
  }
  cursor = r.hasMore ? r.cursor : undefined;
} while (cursor);
console.log(JSON.stringify({ day, visits, actions, bySrc }));
