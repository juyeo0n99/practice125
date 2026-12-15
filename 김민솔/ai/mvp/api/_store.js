// 클릭 기록 저장소 (Upstash Redis REST). 파일 이름이 _로 시작해서 Vercel이 주소로 내보내지 않는다.
// Vercel 화면에서 Upstash Redis를 프로젝트에 연결하면 아래 환경 변수가 자동으로 생긴다.

const BUTTONS = {
  'naver-acc':  { place: 'B 보고 · ACC',      map: '네이버' },
  'kakao-acc':  { place: 'B 보고 · ACC',      map: '카카오' },
  'naver-food': { place: 'R 먹고 · 맛집 1',   map: '네이버' },
  'kakao-food': { place: 'R 먹고 · 맛집 1',   map: '카카오' },
  'naver-sky':  { place: 'G 걷고 · 하늘마당', map: '네이버' },
  'kakao-sky':  { place: 'G 걷고 · 하늘마당', map: '카카오' }
};
const K = {
  visitors: 'rion:visitors', // 페이지를 연 사람 (방문자 id 모음)
  clickers: 'rion:clickers', // 지도 버튼을 한 번이라도 누른 사람
  views:    'rion:views',    // 페이지가 열린 횟수
  clicks:   'rion:clicks',   // 버튼별 클릭 수
  events:   'rion:events',   // 최근 클릭 50개
  channels: 'rion:channels', // 들어온 채널 이름 모음 (source|medium|campaign|content)
  chVisitors: function (ch) { return 'rion:ch:v:' + ch; }, // 채널별 방문자
  chClickers: function (ch) { return 'rion:ch:c:' + ch; }, // 채널별 지도 누른 사람
  chClicks: 'rion:ch:clicks'  // 채널별 클릭 수
};
const MAX_CHANNELS = 50; // 채널이 이보다 많아지면 새 채널은 'other'로 모은다

// UTM 값 정리: 소문자, 영어·숫자·_·- 만, 32자까지. 비면 '-'
function clean(v) {
  v = String(v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  return v || '-';
}
// 방문자가 보낸 utm으로 채널 이름 만들기. UTM 없이 들어오면 direct
function channelOf(utm) {
  utm = utm && typeof utm === 'object' ? utm : {};
  const parts = [clean(utm.source), clean(utm.medium), clean(utm.campaign), clean(utm.content)];
  if (parts[0] === '-') return 'direct|-|-|-';
  return parts.join('|');
}

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function redis(commands) {
  const c = config();
  if (!c) { const e = new Error('저장소가 연결되지 않았어요'); e.code = 'NO_STORE'; throw e; }
  const r = await fetch(c.url + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands)
  });
  if (!r.ok) throw new Error('저장소 응답 오류 ' + r.status);
  const out = await r.json();
  return out.map(function (x) { if (x.error) throw new Error(x.error); return x.result; });
}

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return b && typeof b === 'object' ? b : {};
}

// 길이가 다르면 바로 false, 같으면 끝까지 비교해서 시간 차이로 비밀번호를 알아내기 어렵게 한다
function samePassword(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

module.exports = { BUTTONS, K, MAX_CHANNELS, channelOf, redis, readBody, samePassword, send, config };
