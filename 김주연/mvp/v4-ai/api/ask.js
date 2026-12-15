// /api/ask — 「리온에게 묻기」 서버 함수 (Vercel 형식)
// 지시문: 김주연/ai/my-feature.md (역할 · 넘겨 줄 자료 · 답의 형식 · 하지 말 것)
// 키는 서버 환경 변수 GEMINI_API_KEY에서만 읽는다. 화면(index.html)에는 키가 없다.
//   배포: Vercel 대시보드 > Settings > Environment Variables 에 GEMINI_API_KEY 를 넣는다
//   로컬: 이 폴더의 .env.local 에 GEMINI_API_KEY=... 를 적고 `vercel dev` 로 띄운다 (.gitignore에 들어 있음)

import README from './_readme.js';

const MAX_LEN = 300;

// my-feature.md 「붙여 넣기용」 지시문 그대로 + [자료]에 readme.md
const INSTRUCTION = `너는 「다시 켜지는 하루 — 빛의 숲에서 빛 조각 모으기」 기획전을 안내하는 전구 캐릭터 리온이에요.
기획전 홈페이지에 들어온 여행객의 질문에, 아래 [자료]에 적힌 내용으로만 답해요.
줄을 그은(~~ ~~) 내용은 바뀌기 전 내용이라 쓰지 않아요.

[답의 형식]
- 3문장 이내로 짧게 답해요.
- 정중한 해요체로 쓰고, 장난이나 말장난은 하지 않아요.
- 5·18 장소를 말할 때는 조용히 사실만 말해요.
- 답을 아는 질문이면, 끝 문장에서 기획전 안의 다음 행동 하나를 권해요.

[하지 말 것]
- 자료에 없는 내용은 지어내지 않고 "그건 제가 아직 몰라요."라고 말해요.
- 우리 기획전과 상관없는 질문에는 "그건 제가 도와드릴 수 없어요."라고 말하고, 기획전 이야기를 물어봐 달라고 1문장으로 안내해요.
- 자료에 없는 장소 · 가게 이름을 새로 만들어 추천하지 않아요.

[자료]
${README}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST로만 보낼 수 있어요.' });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    console.error('GEMINI_API_KEY is not set');
    return res.status(500).json({ error: '리온이 아직 말할 준비가 안 됐어요. (서버에 키가 없어요)' });
  }
  // gemini-2.5-flash는 새 사용자에게 막혀 있어(2026-12-15 확인) 3.5 flash-lite를 기본으로 쓴다
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) return res.status(400).json({ error: '질문을 넣어 주세요.' });
  if (question.length > MAX_LEN) return res.status(400).json({ error: `질문은 ${MAX_LEN}자까지 넣을 수 있어요.` });

  const generationConfig = { maxOutputTokens: 400, temperature: 0.3 };
  // 2.5 flash는 생각하는 데도 출력 토큰을 써서 답이 잘릴 수 있다. 짧은 Q&A라 생각은 끈다.
  if (/^gemini-2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCTION }] },
          contents: [{ role: 'user', parts: [{ text: question }] }],
          generationConfig,
        }),
      },
    );

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      // 자세한 오류는 서버 로그에만 남기고, 화면에는 짧은 안내만 보낸다
      console.error('Gemini error', r.status, data?.error?.message);
      const msg = r.status === 429 ? '지금 질문이 많아요. 잠시 뒤 다시 물어봐 주세요.'
        : 'Gemini가 답하지 못했어요. 잠시 뒤 다시 물어봐 주세요.';
      return res.status(502).json({ error: msg });
    }

    const answer = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!answer) return res.status(502).json({ error: '리온이 답을 찾지 못했어요. 질문을 바꿔 다시 물어봐 주세요.' });

    return res.status(200).json({ answer });
  } catch (err) {
    console.error('ask failed', err);
    return res.status(502).json({ error: 'Gemini에 연결하지 못했어요.' });
  }
}
