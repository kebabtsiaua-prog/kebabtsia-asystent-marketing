-- «Оплати»: payment requests in the team's payments group chat (one row = one request = one bot card).
-- Switched on only by as_kv 'oplaty' = {"chat_id": …, "enabled": true}; until then the bot is silent in groups.
create table if not exists as_oplaty (
  id          bigint generated always as identity primary key,
  chat_id     bigint not null,
  msg_id      bigint not null,            -- the request message (file or card text)
  card_msg_id bigint,                     -- the bot's card, edited in place
  kind        text not null,              -- fop | card
  status      text not null default 'open', -- open | paid | cancelled
  author      text not null default '',
  file_name   text,
  sum         numeric,
  recipient   text,
  purpose     text,
  edrpou      text,
  location    text,
  paid_by     text,
  paid_at     timestamptz,
  proof       text,                       -- message id of the payment screenshot
  created_at  timestamptz not null default now()
);
create index if not exists as_oplaty_open on as_oplaty (chat_id, status);
create index if not exists as_oplaty_msg on as_oplaty (chat_id, msg_id);
create index if not exists as_oplaty_card on as_oplaty (chat_id, card_msg_id);
alter table as_oplaty enable row level security;
grant select, insert, update, delete on as_oplaty to service_role;
