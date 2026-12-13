create index cycles_recipient_idx on public.cycles (recipient_membership_id);
create index payments_confirmed_by_idx on public.payments (confirmed_by);
create index receipts_circle_idx on public.receipts (circle_id);
create index receipts_uploaded_by_idx on public.receipts (uploaded_by);