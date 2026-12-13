-- swap requests
-- Two members trade payout turns. Needs: the requester, the other member, and the organizer
-- (an organizer who is one of the two approves by taking part). Only future turns can move.
-- The draw's original order stays in the ledger ('draw' event); every swap is its own event.

create table public.swap_requests (
  id                 uuid primary key default gen_random_uuid(),
  circle_id          uuid not null references public.circles(id) on delete cascade,
  from_membership_id uuid not null references public.memberships(id),
  to_membership_id   uuid not null references public.memberships(id),
  status             text not null default 'awaiting_peer'
                     check (status in ('awaiting_peer', 'awaiting_organizer', 'approved', 'rejected', 'cancelled')),
  created_at         timestamptz not null default now(),
  decided_at         timestamptz,
  check (from_membership_id <> to_membership_id)
);
create index swap_requests_circle_idx on public.swap_requests (circle_id);
create index swap_requests_from_idx on public.swap_requests (from_membership_id);
create index swap_requests_to_idx on public.swap_requests (to_membership_id);
-- One open request per member at a time, on either side.
create unique index swap_requests_one_open_from on public.swap_requests (from_membership_id)
  where status in ('awaiting_peer', 'awaiting_organizer');
create unique index swap_requests_one_open_to on public.swap_requests (to_membership_id)
  where status in ('awaiting_peer', 'awaiting_organizer');

alter table public.swap_requests enable row level security;
create policy "swap_requests_select_members" on public.swap_requests for select to authenticated
  using (circle_id in (select private.my_circle_ids()));
grant select on public.swap_requests to authenticated;
-- No write grants: the functions below are the only way in.

-- A member's turn can still move only while its month hasn't come (Cairo time).
create function private.turn_is_future(p_membership_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.cycles cy
    where cy.recipient_membership_id = p_membership_id
      and cy.due_date > (now() at time zone 'Africa/Cairo')::date
  )
$$;

create function private.apply_swap(p_request public.swap_requests, p_actor text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_a public.memberships%rowtype;
  v_b public.memberships%rowtype;
begin
  if not private.turn_is_future(p_request.from_membership_id) or not private.turn_is_future(p_request.to_membership_id) then
    raise exception 'turn_already_due' using errcode = 'P0001';
  end if;
  select * into v_a from public.memberships where id = p_request.from_membership_id for update;
  select * into v_b from public.memberships where id = p_request.to_membership_id for update;

  update public.memberships set payout_order = null where id = v_a.id;
  update public.memberships set payout_order = v_a.payout_order where id = v_b.id;
  update public.memberships set payout_order = v_b.payout_order where id = v_a.id;
  update public.cycles set recipient_membership_id = case recipient_membership_id when v_a.id then v_b.id else v_a.id end
  where circle_id = p_request.circle_id and recipient_membership_id in (v_a.id, v_b.id);

  update public.swap_requests set status = 'approved', decided_at = now() where id = p_request.id;
  perform private.append_ledger(p_request.circle_id, p_actor, 'swap_approved', jsonb_build_object(
    'request_id', p_request.id,
    'from_membership_id', v_a.id, 'from_new_order', v_b.payout_order,
    'to_membership_id', v_b.id, 'to_new_order', v_a.payout_order));
end;
$$;

create function public.request_swap(p_circle_id uuid, p_to_membership_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_from uuid;
  v_id uuid;
begin
  select m.id into v_from from public.memberships m where m.circle_id = p_circle_id and m.user_id = v_uid;
  if v_from is null then raise exception 'not_a_member' using errcode = '42501'; end if;
  if not exists (select 1 from public.circles where id = p_circle_id and status = 'active') then
    raise exception 'circle_not_active' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.memberships where id = p_to_membership_id and circle_id = p_circle_id) or p_to_membership_id = v_from then
    raise exception 'invalid_swap_target' using errcode = 'P0001';
  end if;
  if not private.turn_is_future(v_from) or not private.turn_is_future(p_to_membership_id) then
    raise exception 'turn_already_due' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.swap_requests s where s.status in ('awaiting_peer', 'awaiting_organizer')
             and (s.from_membership_id in (v_from, p_to_membership_id) or s.to_membership_id in (v_from, p_to_membership_id))) then
    raise exception 'swap_already_open' using errcode = 'P0001';
  end if;

  insert into public.swap_requests (circle_id, from_membership_id, to_membership_id)
  values (p_circle_id, v_from, p_to_membership_id) returning id into v_id;
  perform private.append_ledger(p_circle_id, v_uid, 'swap_requested', jsonb_build_object(
    'request_id', v_id, 'from_membership_id', v_from, 'to_membership_id', p_to_membership_id));
  return v_id;
end;
$$;

create function public.respond_swap(p_request_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_req public.swap_requests%rowtype;
  v_organizer text;
  v_from_user text;
begin
  select * into v_req from public.swap_requests where id = p_request_id for update;
  if not found or not exists (select 1 from public.memberships where id = v_req.to_membership_id and user_id = v_uid) then
    raise exception 'only_swap_peer' using errcode = '42501';
  end if;
  if v_req.status <> 'awaiting_peer' then raise exception 'swap_not_open' using errcode = 'P0001'; end if;

  if not p_accept then
    update public.swap_requests set status = 'rejected', decided_at = now() where id = v_req.id;
    perform private.append_ledger(v_req.circle_id, v_uid, 'swap_rejected', jsonb_build_object('request_id', v_req.id, 'by', 'peer'));
    return;
  end if;

  perform private.append_ledger(v_req.circle_id, v_uid, 'swap_accepted', jsonb_build_object('request_id', v_req.id));
  select organizer_id into v_organizer from public.circles where id = v_req.circle_id;
  select user_id into v_from_user from public.memberships where id = v_req.from_membership_id;
  if v_organizer in (v_uid, v_from_user) then
    perform private.apply_swap(v_req, v_uid);   -- the organizer is one of the two: all three have agreed
  else
    update public.swap_requests set status = 'awaiting_organizer' where id = v_req.id;
  end if;
end;
$$;

create function public.decide_swap(p_request_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_req public.swap_requests%rowtype;
begin
  select * into v_req from public.swap_requests where id = p_request_id for update;
  if not found or not exists (select 1 from public.circles where id = v_req.circle_id and organizer_id = v_uid) then
    raise exception 'only_organizer' using errcode = '42501';
  end if;
  if v_req.status <> 'awaiting_organizer' then raise exception 'swap_not_open' using errcode = 'P0001'; end if;
  if p_approve then
    perform private.apply_swap(v_req, v_uid);
  else
    update public.swap_requests set status = 'rejected', decided_at = now() where id = v_req.id;
    perform private.append_ledger(v_req.circle_id, v_uid, 'swap_rejected', jsonb_build_object('request_id', v_req.id, 'by', 'organizer'));
  end if;
end;
$$;

create function public.cancel_swap(p_request_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
  v_req public.swap_requests%rowtype;
begin
  select * into v_req from public.swap_requests where id = p_request_id for update;
  if not found or not exists (select 1 from public.memberships where id = v_req.from_membership_id and user_id = v_uid) then
    raise exception 'only_swap_requester' using errcode = '42501';
  end if;
  if v_req.status not in ('awaiting_peer', 'awaiting_organizer') then raise exception 'swap_not_open' using errcode = 'P0001'; end if;
  update public.swap_requests set status = 'cancelled', decided_at = now() where id = v_req.id;
  perform private.append_ledger(v_req.circle_id, v_uid, 'swap_cancelled', jsonb_build_object('request_id', v_req.id));
end;
$$;

revoke execute on function private.turn_is_future(uuid) from public;
revoke execute on function private.apply_swap(public.swap_requests, text) from public;
revoke execute on function public.request_swap(uuid, uuid) from public, anon;
revoke execute on function public.respond_swap(uuid, boolean) from public, anon;
revoke execute on function public.decide_swap(uuid, boolean) from public, anon;
revoke execute on function public.cancel_swap(uuid) from public, anon;
grant execute on function public.request_swap(uuid, uuid) to authenticated;
grant execute on function public.respond_swap(uuid, boolean) to authenticated;
grant execute on function public.decide_swap(uuid, boolean) to authenticated;
grant execute on function public.cancel_swap(uuid) to authenticated;
