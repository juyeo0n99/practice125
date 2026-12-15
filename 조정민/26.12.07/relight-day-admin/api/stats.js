import { list } from '@vercel/blob';

// 관리자 페이지가 부르는 집계: 쌓인 기록을 날짜·채널(utm_source)·UTM 조합별로 센다.
// 같은 결과를 1시간 동안 재사용해서 Vercel 무료 사용량을 아낀다(?fresh= 를 붙이면 바로 다시 셈).
const each = async (prefix, fn) => {
  let cursor;
  do {
    const r = await list({ prefix, limit: 1000, cursor });
    r.blobs.forEach((b) => fn(b.pathname.split('/')));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
};
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const days = {};
    const dayOf = (d) => (days[d] = days[d] || { visits: 0, actions: 0, oldActions: 0, bySrc: {}, byUtm: {}, exposure: {} });
    const addVisitOnly = (d, src, tag, v) => {
      const s = (d.bySrc[src] = d.bySrc[src] || { visits: 0, actions: 0 }); s.visits += v;
      const k = `${src}~${tag}`; const u = (d.byUtm[k] = d.byUtm[k] || { visits: 0, actions: 0 }); u.visits += v;
    };
    await each('hits/', (p) => {
      // 새 형식: hits/날짜/소스/매체~캠페인~콘텐츠/행동-방문-시각-난수, 옛 형식: 매체 칸 없음
      const [, day, src0] = p;
      if (!isDay(day)) return;
      const src = src0 || 'direct';
      const tag = p.length >= 5 ? p[3] : '-~-~-';
      const bits = (p[p.length - 1] || '0-1').split('-');
      const n = parseInt(bits[0], 10) || 0;
      const v = bits[1] === '0' ? 0 : 1;
      const d = dayOf(day);
      d.visits += v;
      // 옛 형식 기록은 행동 기준(모든 누름)이 달라서 따로 둔다. 새 형식부터 행동 = 지도 버튼 누른 사람 수
      const isOld = p.length < 5;
      if (isOld) { d.oldActions += n; return addVisitOnly(d, src, tag, v); }
      d.actions += n;
      const s = (d.bySrc[src] = d.bySrc[src] || { visits: 0, actions: 0 });
      s.visits += v; s.actions += n;
      const k = `${src}~${tag}`;
      const u = (d.byUtm[k] = d.byUtm[k] || { visits: 0, actions: 0 });
      u.visits += v; u.actions += n;
    });
    const latest = {};
    await each('exposure/', (p) => {
      // exposure/날짜/채널/값-시각
      const [, day, ch, name] = p;
      if (!isDay(day) || !name) return;
      const [v, ts] = name.split('-').map((x) => parseInt(x, 10));
      if (!Number.isFinite(v)) return;
      const k = `${day}/${ch}`;
      if (!latest[k] || ts > latest[k].ts) latest[k] = { day, ch, v, ts };
    });
    Object.values(latest).forEach(({ day, ch, v }) => { dayOf(day).exposure[ch] = v; });
    const kst = new Date(Date.now() + 9 * 3600 * 1000).toISOString();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    return res.status(200).json({ counted: `${kst.slice(0, 10)} ${kst.slice(11, 16)}`, days });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'count_failed' });
  }
}
