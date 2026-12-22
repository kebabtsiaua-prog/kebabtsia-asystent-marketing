-- «Оплати» → finance sheet: Claude writes paid rows into the month tab and marks them here, so nothing goes in twice.
alter table as_oplaty add column if not exists written_at timestamptz;
alter table as_oplaty add column if not exists sheet_ref text;  -- e.g. «Грудень!I14»
create index if not exists as_oplaty_unwritten on as_oplaty (status, written_at);
