// POST /api/ask { mood }  — 리온 맞춤 코스
//   mood: emo(감성 충전) · learn(광주 배우기) · food(맛있는 하루) · rest(느긋하게 쉬기)
//   장소마다 Gemini에게 김민솔/ai/my-feature.md 지시문대로 리온의 한마디를 받아 돌려준다.
//
// 환경 변수 (Vercel > Settings > Environment Variables)
//   GEMINI_API_KEY  Gemini API 키. 코드와 화면에는 키를 넣지 않는다
//   GEMINI_MODEL    (선택) 모델 이름. 없으면 gemini-3.5-flash-lite
//
// 비용 아끼기
//   - 사용자는 글을 입력하지 않고 분위기 4개 중 하나만 고른다 → 정해진 장소만 AI에게 보낸다
//   - 같은 분위기 · 장소의 답은 Upstash Redis에 7일 저장해 두고 다시 쓴다 (Redis가 없으면 저장 안 함)
//   - 키가 없거나 AI가 실패하면 미리 써 둔 한마디를 보여 준다 → 페이지는 멈추지 않는다
const { PLACES, MOODS, INSTRUCTION, material, mapLinks } = require('./_rion');
const { config, redis, readBody, send } = require('./_store');

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const CACHE_SECONDS = 7 * 24 * 60 * 60;
const AI_TIMEOUT_MS = 8000;

async function askGemini(key, model, text) {
  const stop = new AbortController();
  const timer = setTimeout(function () { stop.abort(); }, AI_TIMEOUT_MS);
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: text }] }],
        generationConfig: { maxOutputTokens: 512 }
      }),
      signal: stop.signal
    });
    if (!r.ok) {
      // 왜 실패했는지 Gemini가 보낸 이유를 함께 남긴다 (키는 이 글에 들어 있지 않다)
      let why = '';
      try { const e = (await r.json()).error || {}; why = [e.status, e.message].filter(Boolean).join(': '); } catch (x) {}
      throw new Error('Gemini 응답 ' + r.status + (why ? ' — ' + why.slice(0, 300) : '') + ' (모델: ' + model + ')');
    }
    const data = await r.json();
    const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
    return parts.map(function (p) { return p.text || ''; }).join('');
  } finally {
    clearTimeout(timer);
  }
}

// 지시문을 어긴 답은 쓰지 않는다: 비었거나 · 너무 길거나 · 장소 이름을 말했으면 미리 쓴 한마디로 바꾼다
function tidy(raw, place) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  s = s.replace(/!/g, '.').replace(/\.{2,}/g, '.');
  if (!s || s.length > 90) return null;
  if (s.indexOf(place.name) !== -1) return null;
  return s;
}

async function lineFor(moodKey, mood, id, fallback, key, model, cacheOn) {
  const place = PLACES[id];
  const cacheKey = 'rion:ask:' + moodKey + ':' + id;
  if (cacheOn) {
    try {
      const [hit] = await redis([['GET', cacheKey]]);
      if (hit) return { line: hit, src: 'cache' };
    } catch (e) { console.error(e); }
  }
  if (!key) return { line: fallback, src: 'fallback' };
  try {
    const line = tidy(await askGemini(key, model, material(mood.label, place)), place);
    if (!line) return { line: fallback, src: 'fallback' };
    if (cacheOn) {
      try { await redis([['SET', cacheKey, line, 'EX', CACHE_SECONDS]]); } catch (e) { console.error(e); }
    }
    return { line: line, src: 'ai' };
  } catch (e) {
    console.error(e);
    return { line: fallback, src: 'fallback' };
  }
}

module.exports = async function (req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST만 받아요' });
  const moodKey = readBody(req).mood;
  if (typeof moodKey !== 'string' || !Object.prototype.hasOwnProperty.call(MOODS, moodKey)) {
    return send(res, 400, { ok: false, error: '없는 분위기예요' });
  }
  const mood = MOODS[moodKey];
  const key = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const cacheOn = !!config();

  const lines = await Promise.all(mood.places.map(function (pair) {
    return lineFor(moodKey, mood, pair[0], pair[1], key, model, cacheOn);
  }));

  const steps = { B: [], R: [], G: [] };
  mood.places.forEach(function (pair, i) {
    const p = PLACES[pair[0]];
    const links = mapLinks(p);
    steps[p.step].push({
      id: pair[0], name: p.name, area: p.area, notice: p.notice || null,
      line: lines[i].line, src: lines[i].src, naver: links.naver, kakao: links.kakao
    });
  });
  return send(res, 200, { ok: true, mood: moodKey, label: mood.label, rion: mood.rion, ai: !!key, steps: steps });
};
