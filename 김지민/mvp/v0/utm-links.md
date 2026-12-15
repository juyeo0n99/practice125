# 다시 켜지는 하루 v0 · 채널별 UTM 공유 링크

- 작성: 2026-12-09 김지민
- 사이트: https://relight-v0.vercel.app/
- 분석 페이지: https://relight-v0.vercel.app/admin.html (맨 아래에 같은 링크 + 복사 버튼 있음)
- 홍보할 때 아래 주소를 **그대로** 붙여 넣어야 admin.html에 채널별로 잡힌다. UTM 없이 들어오면 '직접 유입'.

## 공유 링크

| 채널 | 쓰는 곳 | 링크 id | 공유 링크 |
|---|---|---|---|
| 인스타그램 | 프로필 링크 | igprofile | https://relight-v0.vercel.app/?utm_source=instagram&utm_medium=social&utm_campaign=relight_v0&utm_content=profile |
| 인스타그램 | 스토리 링크 스티커 | igstory | https://relight-v0.vercel.app/?utm_source=instagram&utm_medium=social&utm_campaign=relight_v0&utm_content=story |
| 인스타그램 | DM으로 보내기 | igdm | https://relight-v0.vercel.app/?utm_source=instagram&utm_medium=social&utm_campaign=relight_v0&utm_content=dm |
| 네이버 블로그 | 홍보글 본문 | blog | https://relight-v0.vercel.app/?utm_source=naver_blog&utm_medium=blog&utm_campaign=relight_v0&utm_content=post |
| 에브리타임 | 게시글 본문 | everytime | https://relight-v0.vercel.app/?utm_source=everytime&utm_medium=community&utm_campaign=relight_v0&utm_content=post |
| 기타 커뮤니티 | 게시글 본문 | community | https://relight-v0.vercel.app/?utm_source=community&utm_medium=community&utm_campaign=relight_v0&utm_content=post |

- 기타 커뮤니티는 `utm_content=post`를 사이트 이름으로 바꿔 써도 된다(집계는 '기타 커뮤니티' 한 줄로 묶임).
- 인스타 게시물 캡션은 링크가 안 눌려서 "프로필 링크 확인" 문구 + 프로필 링크로 보낸다.

## UTM 값 규칙

| 파라미터 | 뜻 | 값 |
|---|---|---|
| utm_source | 어디서 | instagram · naver_blog · everytime · community |
| utm_medium | 어떤 종류 | social · blog · community |
| utm_campaign | 어떤 홍보 | relight_v0 (고정) |
| utm_content | 같은 채널 안 위치 | profile · story · dm · post |

- 링크를 새로 늘리려면 `index.html`의 `bucket()`과 `admin.html`의 `LINKS`에 같은 id로 한 줄씩 추가.

## 퍼널 단계 (admin.html)

| 단계 | 세는 방법 |
|---|---|
| 노출 | 각 채널 통계를 보고 admin.html `EXPOSURE`에 날짜·링크 id별로 직접 입력 |
| 방문 | 사이트를 연 브라우저 (하루 1번) |
| 살펴봄 | 코스를 펼치거나 닫음, 또는 지도 링크 클릭 (하루 1번) |
| 지도 클릭 | 네이버·카카오 지도 링크 클릭 (하루 1번) |

- 한 사람의 채널은 **그날 처음 들어온 링크**로 정해진다.
- 퍼널·UTM 집계는 이 버전이 배포된 날(2026-12-09 기준으로 설정)부터. 12-07~08은 전체 방문·지도 클릭만 있다.
