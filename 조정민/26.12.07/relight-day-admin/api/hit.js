// 원래 사이트(relight-day.vercel.app)에서 방문 한 번마다 한 번 보내는 신호를 받아 저장한다.
// 저장하는 것: 날짜, 어디서 왔는지(blog·insta 등), 그 방문에서 누른 횟수. 이름·IP 같은 개인정보는 저장하지 않는다.
import { put } from '@vercel/blob';

const ALLOWED = new Set(['https://relight-day.vercel.app']);
const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40) || 'direct';
const part = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || '-';

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED.has(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).end();
  if (origin && !ALLOWED.has(origin)) return res.status(403).end();

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const src = clean(body.src);
  const actions = Math.max(0, Math.min(500, Math.floor(Number(body.actions) || 0)));
  const visit = body.visit === 0 ? 0 : 1; // 0이면 같은 방문에서 추가로 누른 것만 보냄
  const u = body.utm || {};
  const tag = [part(u.m), part(u.c), part(u.t)].join('~'); // 매체~캠페인~콘텐츠, 없으면 -
  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); // 한국 날짜
  const rand = Math.random().toString(36).slice(2, 8);
  try {
    await put(`hits/${day}/${src}/${tag}/${actions}-${visit}-${Date.now()}-${rand}`, '1', { access: 'private', addRandomSuffix: false, contentType: 'text/plain' });
    return res.status(204).end();
  } catch (e) {
    return res.status(500).end();
  }
}
