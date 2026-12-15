-- 「다시 켜지는 하루」 코스 만들기 MVP · Supabase 표 만들기 (김지민, 2026-12-14 · 2026-12-14 단계 표기 R·G·B, 지도 검색어 칸 추가)
-- 기준: 김지민/db/my-schema.md
--   items = ① 장소 목록 / likes = ② 완성한 코스
-- 값은 넣지 않는다. Supabase 대시보드 > SQL Editor에 붙여 넣고 Run.
-- 여러 번 실행해도 되게 만들었다 (이미 있는 표는 그대로 둠).

-- ─────────────────────────────────────────────
-- ① items : 장소 목록
-- ─────────────────────────────────────────────
create table if not exists public.items (
  name  text primary key,                                        -- 장소 (키)
  stage text not null check (stage in ('R 보고', 'G 먹고', 'B 걷고')), -- 단계
  area  text not null,                                           -- 지역
  map_query text not null                                        -- 지도 검색어 (네이버·카카오 지도 버튼)
);

comment on table  public.items       is '① 장소 목록: 코스에 고를 수 있는 장소';
comment on column public.items.name  is '장소 (기본 키, 겹치면 안 됨)';
comment on column public.items.stage is '단계: R 보고 / G 먹고 / B 걷고';
comment on column public.items.area  is '지역';
comment on column public.items.map_query is '지도 검색어 (화면에는 안 보이고 지도 버튼 주소에 씀)';

-- ─────────────────────────────────────────────
-- ② likes : 완성한 코스 (방문자가 남기는 것)
-- ─────────────────────────────────────────────
create table if not exists public.likes (
  id           bigint generated always as identity primary key, -- 코스 번호 (자동)
  completed_at timestamptz not null default now(),               -- 완성 시각 (자동)
  see_place    text not null references public.items (name),     -- 보고 장소
  eat_place    text not null references public.items (name),     -- 먹고 장소
  walk_place   text not null references public.items (name)      -- 걷고 장소
);

comment on table  public.likes              is '② 완성한 코스: 코스 완성하기를 누를 때마다 1줄';
comment on column public.likes.id           is '코스 번호 (1부터 자동 증가)';
comment on column public.likes.completed_at is '완성 시각 (UTC로 저장, 볼 때 한국 시간으로 바꿈)';
comment on column public.likes.see_place    is '보고 장소 (items 단계 = R 보고)';
comment on column public.likes.eat_place    is '먹고 장소 (items 단계 = G 먹고)';
comment on column public.likes.walk_place   is '걷고 장소 (items 단계 = B 걷고)';

-- 단계 맞추기: 보고 칸엔 R 보고 장소만, 먹고 칸엔 G 먹고, 걷고 칸엔 B 걷고
create or replace function public.check_likes_stage()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from public.items where name = new.see_place and stage = 'R 보고') then
    raise exception '보고 장소는 R 보고 단계여야 해: %', new.see_place;
  end if;
  if not exists (select 1 from public.items where name = new.eat_place and stage = 'G 먹고') then
    raise exception '먹고 장소는 G 먹고 단계여야 해: %', new.eat_place;
  end if;
  if not exists (select 1 from public.items where name = new.walk_place and stage = 'B 걷고') then
    raise exception '걷고 장소는 B 걷고 단계여야 해: %', new.walk_place;
  end if;
  return new;
end;
$$;

drop trigger if exists likes_stage_check on public.likes;
create trigger likes_stage_check
  before insert or update on public.likes
  for each row execute function public.check_likes_stage();

-- ─────────────────────────────────────────────
-- 정책 (RLS)
--   items : 누구나 읽기만
--   likes : 누구나 추가만 (읽기·고치기·지우기 안 됨)
-- ─────────────────────────────────────────────
alter table public.items enable row level security;
alter table public.likes enable row level security;

-- 권한도 필요한 만큼만 남긴다
revoke all on public.items from anon, authenticated;
revoke all on public.likes from anon, authenticated;
grant select on public.items to anon, authenticated;
-- 코스 번호·완성 시각은 자동이라 방문자가 못 넣게, 장소 3칸만 추가 허용
grant insert (see_place, eat_place, walk_place) on public.likes to anon, authenticated;

drop policy if exists "items: 누구나 읽기" on public.items;
create policy "items: 누구나 읽기"
  on public.items
  for select
  to anon, authenticated
  using (true);

drop policy if exists "likes: 누구나 추가" on public.likes;
create policy "likes: 누구나 추가"
  on public.likes
  for insert
  to anon, authenticated
  with check (true);
