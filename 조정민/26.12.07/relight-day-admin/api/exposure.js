import { put, list, del } from '@vercel/blob';

// 팀원이 인스타·블로그 통계에서 본 노출 수를 날짜·채널별로 저장한다. 팀 코드를 아는 사람만 저장할 수 있다.
const ALLOWED = new Set(['https://relight-day-admin.vercel.app']);
export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (origin && !ALLOWED.has(origin)) return res.status(403).end();
  if (req.method !== 'POST') return res.status(405).end();
  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  if (!process.env.EXPOSURE_CODE || String(body.code || '') !== process.env.EXPOSURE_CODE) return res.status(401).json({ error: 'bad_code' });
  const day = String(body.day || '');
  const value = Math.floor(Number(body.value));
  const ch = String(body.channel || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  if (!ch || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(value) || value < 0 || value > 100000000) return res.status(400).json({ error: 'bad_input' });
  try {
    const old = await list({ prefix: `exposure/${day}/${ch}/`, limit: 100 });
    await put(`exposure/${day}/${ch}/${value}-${Date.now()}`, '1', { access: 'private', addRandomSuffix: false, contentType: 'text/plain' });
    if (old.blobs.length) await del(old.blobs.map((b) => b.url));
    return res.status(200).json({ day, channel: ch, value });
  } catch (e) {
    return res.status(500).json({ error: 'save_failed' });
  }
}
