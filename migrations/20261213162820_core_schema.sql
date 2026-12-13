-- core schema
-- Gam3eyti: rotating savings circles with a verifiable commit-reveal draw.
-- Every table: grants + RLS + policies here. All state changes that must keep
-- invariants (create, join, draw, payment transitions, ledger) go through
-- functions below with explicit auth.uid() checks; the ledger is append-only and
-- hash-chained. Spec: docs/PLAN.md sections 5 and 6.

create extension if not exists "pgcrypto" with schema extensions cascade;

create schema if not exists private;
grant usage on schema private to authenticated;

------------------------------------------------------------------------------
-- Tables
------------------------------------------------------------------------------

create table public.profiles (
  id           text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  phone        text check (phone is null or phone ~ '^[0-9]{8,15}$'),  -- international digits, no "+", for wa.me links
  created_at   timestamptz not null default now()
);

create table public.circles (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(btrim(name)) between 2 and 80),
  monthly_amount   numeric(12,2) not null check (monthly_amount > 0 and monthly_amount <= 1000000),
  member_count     int not null check (member_count between 2 and 30),
  start_date       date not null,
  frequency        text not null default 'monthly' check (frequency in ('monthly')),
  status           text not null default 'forming' check (status in ('forming', 'active', 'completed')),
  organizer_id     text not null references public.profiles(id),
  invite_code      text not null unique,
  draw_commitment  text not null check (draw_commitment ~ '^[0-9a-f]{64}$'),
  draw_server_seed text check (draw_server_seed ~ '^[0-9a-f]{64}$'),
  draw_final_seed  text check (draw_final_seed ~ '^[0-9a-f]{64}$'),
  draw_at          timestamptz,
  created_at       timestamptz not null default now()
);
create index circles_organizer_idx on public.circles (organizer_id);

-- The server seed stays here, unreadable by every API role, until the draw reveals it.
create table public.circle_secrets (
  circle_id   uuid primary key references public.circles(id) on delete cascade,
  server_seed text not null check (server_seed ~ '^[0-9a-f]{64}$')
);

create table public.memberships (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references public.circles(id) on delete cascade,
  user_id      text not null references public.profiles(id),
  role         text not null check (role in ('organizer', 'member')),
  payout_order int check (payout_order >= 1),
  join_nonce   text not null check (join_nonce ~ '^[0-9a-f]{32}$'),
  joined_at    timestamptz not null default now(),
  unique (circle_id, user_id),
  unique (circle_id, payout_order)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.cycles (
  id                      uuid primary key default gen_random_uuid(),
  circle_id               uuid not null references public.circles(id) on delete cascade,
  cycle_number            int not null check (cycle_number >= 1),
  due_date                date not null,
  recipient_membership_id uuid not null references public.memberships(id),
  unique (circle_id, cycle_number)
);

create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  circle_id     uuid not null references public.circles(id) on delete cascade,
  cycle_id      uuid not null references public.cycles(id) on delete cascade,
  membership_id uuid not null references public.memberships(id),
  status        text not null default 'pending' check (status in ('pending', 'claimed', 'confirmed')),
  receipt_key   text check (receipt_key ~ '^(db|s3):.+$'),  -- 'db:<receipt id>' today; 's3:<key>' reserved
  claimed_at    timestamptz,
  confirmed_at  timestamptz,
  confirmed_by  text references public.profiles(id),
  unique (cycle_id, membership_id)
);
create index payments_circle_idx on public.payments (circle_id);
create index payments_membership_idx on public.payments (membership_id);

-- Receipt images, compressed in the browser. Kept in Postgres so the same RLS that
-- guards payments guards the images (see docs/PLAN.md, "receipts").
create table public.receipts (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references public.circles(id) on delete cascade,
  payment_id   uuid not null references public.payments(id) on delete cascade,
  uploaded_by  text not null default auth.uid() references public.profiles(id),
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  data_base64  text not null check (char_length(data_base64) <= 700000),
  created_at   timestamptz not null default now()
);
create index receipts_payment_idx on public.receipts (payment_id);

create table public.ledger_events (
  id         bigint generated always as identity primary key,
  circle_id  uuid not null references public.circles(id),
  actor_id   text,
  event_type text not null,
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  prev_hash  text not null,
  hash       text not null unique,
  canonical  text not null   -- the exact string hashed; the browser re-hashes it to verify the chain
);
create index ledger_events_circle_idx on public.ledger_events (circle_id, id);

------------------------------------------------------------------------------
-- Helpers for policies (definer, private schema: not served by /rest/rpc)
------------------------------------------------------------------------------

create function private.my_circle_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select m.circle_id from public.memberships m where m.user_id = (select auth.uid()) $$;

create function private.co_member_user_ids() returns setof text
language sql stable security definer set search_path = ''
as $$
  select distinct m2.user_id
  from public.memberships m1
  join public.memberships m2 on m2.circle_id = m1.circle_id
  where m1.user_id = (select auth.uid())
$$;

create function private.my_organized_circle_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select c.id from public.circles c where c.organizer_id = (select auth.uid()) $$;

create function private.my_membership_ids() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select m.id from public.memberships m where m.user_id = (select auth.uid()) $$;

revoke execute on all functions in schema private from public;
grant execute on function private.my_circle_ids() to authenticated;
grant execute on function private.co_member_user_ids() to authenticated;
grant execute on function private.my_organized_circle_ids() to authenticated;
grant execute on function private.my_membership_ids() to authenticated;

------------------------------------------------------------------------------
-- Ledger: append-only, hash-chained
------------------------------------------------------------------------------

create function private.append_ledger(p_circle_id uuid, p_actor_id text, p_event_type text, p_payload jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_prev text;
  v_ts timestamptz := clock_timestamp();
  v_canonical text;
begin
  -- Serialize appends per circle so the chain never forks.
  perform 1 from public.circles where id = p_circle_id for update;

  select e.hash into v_prev
  from public.ledger_events e
  where e.circle_id = p_circle_id
  order by e.id desc
  limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));

  v_canonical := concat_ws(E'\n',
    'gam3eyti:ledger:v1',
    v_prev,
    p_circle_id::text,
    p_event_type,
    coalesce(p_actor_id, ''),
    to_char(v_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    p_payload::text);

  insert into public.ledger_events (circle_id, actor_id, event_type, payload, created_at, prev_hash, hash, canonical)
  values (p_circle_id, p_actor_id, p_event_type, p_payload, v_ts, v_prev,
          encode(sha256(convert_to(v_canonical, 'UTF8')), 'hex'), v_canonical);
end;
$$;

create function private.ledger_is_append_only() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'ledger_append_only' using errcode = '42501',
    detail = 'ledger_events rows can never be updated or deleted';
end;
$$;

create trigger ledger_events_no_update before update or delete on public.ledger_events
  for each row execute function private.ledger_is_append_only();
create trigger ledger_events_no_truncate before truncate on public.ledger_events
  for each statement execute function private.ledger_is_append_only();

------------------------------------------------------------------------------
-- RPCs: create, preview, join, draw
------------------------------------------------------------------------------

create function public.create_circle(
  p_name text, p_monthly_amount numeric, p_member_count int, p_start_date date, p_join_nonce text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_circle_id uuid := gen_random_uuid();
  v_seed text := encode(extensions.gen_random_bytes(32), 'hex');
  v_commitment text;
  v_membership_id uuid;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'profile_required' using errcode = 'P0001';
  end if;
  if p_join_nonce is null or p_join_nonce !~ '^[0-9a-f]{32}$' then
    raise exception 'invalid_nonce' using errcode = 'P0001';
  end if;

  v_commitment := encode(sha256(convert_to(
    'gam3eyti:commit:v1:' || v_circle_id::text || ':' || v_seed, 'UTF8')), 'hex');

  insert into public.circles (id, name, monthly_amount, member_count, start_date, organizer_id, invite_code, draw_commitment)
  values (v_circle_id, btrim(p_name), p_monthly_amount, p_member_count, p_start_date, v_uid,
          encode(extensions.gen_random_bytes(6), 'hex'), v_commitment);
  insert into public.circle_secrets (circle_id, server_seed) values (v_circle_id, v_seed);
  insert into public.memberships (circle_id, user_id, role, join_nonce)
  values (v_circle_id, v_uid, 'organizer', p_join_nonce)
  returning id into v_membership_id;

  perform private.append_ledger(v_circle_id, v_uid, 'circle_created', jsonb_build_object(
    'name', btrim(p_name), 'monthly_amount', p_monthly_amount, 'member_count', p_member_count,
    'start_date', p_start_date, 'draw_commitment', v_commitment));
  perform private.append_ledger(v_circle_id, v_uid, 'joined', jsonb_build_object(
    'membership_id', v_membership_id, 'role', 'organizer', 'join_nonce', p_join_nonce));
  return v_circle_id;
end;
$$;

create function public.circle_invite_preview(p_invite_code text)
returns table (circle_id uuid, name text, monthly_amount numeric, member_count int, joined_count int,
               organizer_name text, status text, start_date date, already_member boolean)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.name, c.monthly_amount, c.member_count,
         (select count(*)::int from public.memberships m where m.circle_id = c.id),
         p.display_name, c.status, c.start_date,
         exists (select 1 from public.memberships m where m.circle_id = c.id and m.user_id = (select auth.uid()))
  from public.circles c
  join public.profiles p on p.id = c.organizer_id
  where c.invite_code = p_invite_code
$$;

create function public.join_circle(p_invite_code text, p_join_nonce text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_circle public.circles%rowtype;
  v_count int;
  v_membership_id uuid;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'profile_required' using errcode = 'P0001';
  end if;
  if p_join_nonce is null or p_join_nonce !~ '^[0-9a-f]{32}$' then
    raise exception 'invalid_nonce' using errcode = 'P0001';
  end if;

  select * into v_circle from public.circles where invite_code = p_invite_code for update;
  if not found then raise exception 'invite_not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from public.memberships where circle_id = v_circle.id and user_id = v_uid) then
    return v_circle.id;  -- idempotent
  end if;
  if v_circle.status <> 'forming' then raise exception 'circle_not_forming' using errcode = 'P0001'; end if;
  select count(*) into v_count from public.memberships where circle_id = v_circle.id;
  if v_count >= v_circle.member_count then raise exception 'circle_full' using errcode = 'P0001'; end if;

  insert into public.memberships (circle_id, user_id, role, join_nonce)
  values (v_circle.id, v_uid, 'member', p_join_nonce)
  returning id into v_membership_id;
  perform private.append_ledger(v_circle.id, v_uid, 'joined', jsonb_build_object(
    'membership_id', v_membership_id, 'role', 'member', 'join_nonce', p_join_nonce));
  return v_circle.id;
end;
$$;

-- Must match lib/draw/draw.ts exactly (tested in scripts/check-rls.ts).
create function public.run_draw(p_circle_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_circle public.circles%rowtype;
  v_seed text;
  v_final text;
  v_count int;
  v_order jsonb;
  r record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select * into v_circle from public.circles where id = p_circle_id for update;
  if not found or v_circle.organizer_id <> v_uid then
    raise exception 'only_organizer' using errcode = '42501';
  end if;
  if v_circle.status <> 'forming' then raise exception 'already_drawn' using errcode = 'P0001'; end if;
  select count(*) into v_count from public.memberships where circle_id = p_circle_id;
  if v_count <> v_circle.member_count then raise exception 'circle_not_full' using errcode = 'P0001'; end if;

  select server_seed into v_seed from public.circle_secrets where circle_id = p_circle_id;

  select encode(sha256(convert_to(
           'gam3eyti:draw:v1' || E'\n' || v_seed || E'\n' ||
           string_agg(m.id::text || ':' || m.join_nonce, E'\n' order by m.id::text collate "C"),
         'UTF8')), 'hex')
    into v_final
  from public.memberships m where m.circle_id = p_circle_id;

  -- payout_order is null for everyone before the draw, so assigning one by one never collides.
  for r in
    select m.id,
           row_number() over (order by encode(sha256(convert_to(v_final || ':' || m.id::text, 'UTF8')), 'hex') collate "C",
                                       m.id::text collate "C") as pos
    from public.memberships m where m.circle_id = p_circle_id
  loop
    update public.memberships set payout_order = r.pos where id = r.id;
  end loop;

  insert into public.cycles (circle_id, cycle_number, due_date, recipient_membership_id)
  select p_circle_id, m.payout_order, (v_circle.start_date + make_interval(months => m.payout_order - 1))::date, m.id
  from public.memberships m where m.circle_id = p_circle_id;

  insert into public.payments (circle_id, cycle_id, membership_id)
  select p_circle_id, cy.id, m.id
  from public.cycles cy cross join public.memberships m
  where cy.circle_id = p_circle_id and m.circle_id = p_circle_id;

  update public.circles
  set status = 'active', draw_server_seed = v_seed, draw_final_seed = v_final, draw_at = now()
  where id = p_circle_id;

  select jsonb_agg(m.id order by m.payout_order) into v_order
  from public.memberships m where m.circle_id = p_circle_id;
  perform private.append_ledger(p_circle_id, v_uid, 'draw', jsonb_build_object(
    'server_seed', v_seed, 'final_seed', v_final, 'order', v_order));
end;
$$;

revoke execute on function public.create_circle(text, numeric, int, date, text) from public, anon;
revoke execute on function public.circle_invite_preview(text) from public;
revoke execute on function public.join_circle(text, text) from public, anon;
revoke execute on function public.run_draw(uuid) from public, anon;
grant execute on function public.create_circle(text, numeric, int, date, text) to authenticated;
grant execute on function public.circle_invite_preview(text) to anon, authenticated;
grant execute on function public.join_circle(text, text) to authenticated;
grant execute on function public.run_draw(uuid) to authenticated;

------------------------------------------------------------------------------
-- Payment state machine (enforced on every update, whoever sends it)
------------------------------------------------------------------------------

create function private.payments_guard() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_is_org boolean;
  v_is_payer boolean;
  v_status text;
begin
  if new.id <> old.id or new.circle_id <> old.circle_id or new.cycle_id <> old.cycle_id
     or new.membership_id <> old.membership_id then
    raise exception 'payment_identity_immutable' using errcode = '42501';
  end if;

  select c.status, (c.organizer_id = v_uid) into v_status, v_is_org
  from public.circles c where c.id = old.circle_id;
  select (m.user_id = v_uid) into v_is_payer from public.memberships m where m.id = old.membership_id;
  v_is_org := coalesce(v_is_org, false);
  v_is_payer := coalesce(v_is_payer, false);

  if v_status <> 'active' then raise exception 'circle_not_active' using errcode = 'P0001'; end if;
  if old.status = 'confirmed' then raise exception 'payment_already_confirmed' using errcode = '42501'; end if;

  if new.receipt_key is distinct from old.receipt_key then
    if not v_is_payer then raise exception 'only_payer_sets_receipt' using errcode = '42501'; end if;
    if new.receipt_key is not null and not exists (
      select 1 from public.receipts r
      where 'db:' || r.id::text = new.receipt_key and r.payment_id = old.id
    ) then
      raise exception 'receipt_not_found' using errcode = 'P0001';
    end if;
  end if;

  if new.status = old.status then
    new.claimed_at := old.claimed_at;
    new.confirmed_at := old.confirmed_at;
    new.confirmed_by := old.confirmed_by;
    return new;
  end if;

  if old.status = 'pending' and new.status = 'claimed' then
    if not v_is_payer then raise exception 'only_payer_claims' using errcode = '42501'; end if;
    new.claimed_at := now();
    new.confirmed_at := null;
    new.confirmed_by := null;
    perform private.append_ledger(old.circle_id, v_uid, 'payment_claimed', jsonb_build_object(
      'payment_id', old.id, 'membership_id', old.membership_id, 'cycle_id', old.cycle_id,
      'receipt_key', new.receipt_key));
  elsif new.status = 'confirmed' and old.status in ('pending', 'claimed') then
    if not v_is_org then raise exception 'only_organizer_confirms' using errcode = '42501'; end if;
    new.confirmed_at := now();
    new.confirmed_by := v_uid;
    perform private.append_ledger(old.circle_id, v_uid, 'payment_confirmed', jsonb_build_object(
      'payment_id', old.id, 'membership_id', old.membership_id, 'cycle_id', old.cycle_id,
      'from_status', old.status));
  elsif old.status = 'claimed' and new.status = 'pending' then
    if not v_is_org then raise exception 'only_organizer_rejects' using errcode = '42501'; end if;
    new.claimed_at := null;
    perform private.append_ledger(old.circle_id, v_uid, 'payment_rejected', jsonb_build_object(
      'payment_id', old.id, 'membership_id', old.membership_id, 'cycle_id', old.cycle_id));
  else
    raise exception 'invalid_transition' using errcode = 'P0001',
      detail = old.status || ' -> ' || new.status;
  end if;
  return new;
end;
$$;

create trigger payments_guard before update on public.payments
  for each row execute function private.payments_guard();

------------------------------------------------------------------------------
-- Row level security
------------------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.circles        enable row level security;
alter table public.circle_secrets enable row level security;
alter table public.memberships    enable row level security;
alter table public.cycles         enable row level security;
alter table public.payments       enable row level security;
alter table public.receipts       enable row level security;
alter table public.ledger_events  enable row level security;

-- profiles: yourself and people you share a circle with.
create policy "profiles_select_self_or_co_member" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select private.co_member_user_ids()));
create policy "profiles_insert_self" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant insert (display_name, phone), update (display_name, phone) on public.profiles to authenticated;

-- circles: members read; the organizer may rename / move the start date while forming.
create policy "circles_select_members" on public.circles for select to authenticated
  using (id in (select private.my_circle_ids()));
create policy "circles_update_organizer_forming" on public.circles for update to authenticated
  using (organizer_id = (select auth.uid()) and status = 'forming')
  with check (organizer_id = (select auth.uid()) and status = 'forming');
grant select on public.circles to authenticated;
grant update (name, start_date) on public.circles to authenticated;

-- circle_secrets: no grant, no policy. Only run_draw reads it.

-- memberships / cycles: members of the circle read; writes only through the RPCs.
create policy "memberships_select_members" on public.memberships for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
grant select on public.memberships to authenticated;

create policy "cycles_select_members" on public.cycles for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
grant select on public.cycles to authenticated;

-- payments: members read; the payer or the organizer may update (the guard trigger decides what).
create policy "payments_select_members" on public.payments for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
create policy "payments_update_payer_or_organizer" on public.payments for update to authenticated
  using (membership_id in (select private.my_membership_ids())
         or circle_id in (select private.my_organized_circle_ids()))
  with check (membership_id in (select private.my_membership_ids())
              or circle_id in (select private.my_organized_circle_ids()));
grant select on public.payments to authenticated;
grant update (status, receipt_key) on public.payments to authenticated;

-- receipts: members read; only the payer uploads, for their own unconfirmed payment.
create policy "receipts_select_members" on public.receipts for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
create policy "receipts_insert_payer" on public.receipts for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and exists (
      select 1 from public.payments p
      where p.id = payment_id and p.circle_id = receipts.circle_id and p.status <> 'confirmed'
        and p.membership_id in (select private.my_membership_ids())
    )
  );
grant select on public.receipts to authenticated;
grant insert (circle_id, payment_id, content_type, data_base64) on public.receipts to authenticated;

-- ledger_events: members read; nobody writes directly (functions append), nobody updates/deletes.
create policy "ledger_select_members" on public.ledger_events for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
grant select on public.ledger_events to authenticated;
