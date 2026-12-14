-- ============================================================
-- Carolyne Alves - Bem Estar: banco completo (Netlify + Supabase)
--
-- Rode este arquivo inteiro no SQL Editor do Supabase para criar
-- o banco do zero. Ele ja inclui: tabelas (com uma linha por
-- sessao do pacote em booking_sessions), seguranca (RLS),
-- permissoes (grants), funcoes do site e do painel e os dados
-- iniciais (massagens, precos, links da Ton, horarios).
-- Pode rodar de novo sem apagar agendamentos nem duplicar dados.
-- Para atualizar um banco que ja esta no ar, prefira o arquivo
-- migracao-pacote-todos-os-dias.sql, que e menor.
-- ============================================================

begin;
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id int primary key check (id = 1),
  business_name text not null default 'Carolyne Alves - Bem Estar',
  address text not null default '',
  professional_whatsapp text not null default '',
  ton_link_single text not null default '',
  ton_link_package text not null default '',
  weekend_alert_threshold int not null default 3 check (weekend_alert_threshold > 0),
  hold_minutes int not null default 30 check (hold_minutes between 5 and 180),
  space_percent numeric(5,2) not null default 30 check (space_percent between 0 and 100),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  duration_minutes int not null default 60 check (duration_minutes > 0),
  price numeric(10,2) not null check (price >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.weekly_rules (
  weekday int primary key check (weekday between 0 and 6),
  is_open boolean not null default false,
  start_time time not null default '08:00',
  end_time time not null default '18:00',
  slot_minutes int not null default 60 check (slot_minutes between 15 and 240)
);

create table if not exists public.date_overrides (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  is_open boolean not null default true,
  start_time time not null default '08:00',
  end_time time not null default '18:00',
  note text not null default ''
);

create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- A compra (avulsa ou pacote inteiro). starts_at/ends_at guardam a
-- sessao ativa mais cedo; cada sessao fica em booking_sessions.
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null unique default gen_random_uuid(),
  client_name text not null,
  client_whatsapp text not null,
  booking_type text not null check (booking_type in ('single', 'package')),
  service_summary text not null,
  sessions_count int not null check (sessions_count > 0),
  subtotal numeric(10,2) not null,
  discount_percent numeric(5,2) not null default 0,
  discount_amount numeric(10,2) not null default 0,
  total_amount numeric(10,2) not null,
  deposit_amount numeric(10,2) not null,
  balance_amount numeric(10,2) not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'hold' check (status in (
    'hold', 'awaiting_confirmation', 'confirmed',
    'rejected', 'cancelled', 'expired', 'completed'
  )),
  symptoms jsonb not null default '{}'::jsonb,
  notes text not null default '',
  whatsapp_confirmed boolean not null default false,
  whatsapp_consent boolean not null default false,
  hold_expires_at timestamptz,
  payment_reported_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  exclude using gist (
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('hold', 'awaiting_confirmation', 'confirmed'))
);

create table if not exists public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  service_name text not null,
  price numeric(10,2) not null
);

create table if not exists public.weekend_alerts (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  client_whatsapp text not null,
  weekend_start date not null,
  preferred_day text not null check (preferred_day in ('sabado', 'domingo', 'qualquer')),
  preferred_period text not null default 'qualquer',
  service_name text not null default '',
  consent boolean not null default false,
  status text not null default 'waiting'
    check (status in ('waiting', 'contacted', 'converted', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (client_whatsapp, weekend_start)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  category text not null default 'geral',
  amount numeric(10,2) not null check (amount >= 0),
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists bookings_starts_at_idx on public.bookings (starts_at);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists booking_items_booking_idx on public.booking_items (booking_id);
create index if not exists weekend_alerts_weekend_idx on public.weekend_alerts (weekend_start);
create index if not exists blocked_slots_range_idx on public.blocked_slots (starts_at, ends_at);
-- Uma linha por sessao agendada (avulsa = 1 sessao; pacote = N sessoes,
-- cada uma com seu dia e horario). O agendamento (bookings) continua
-- sendo a compra: sinal, desconto e financeiro contam uma vez so.
create table if not exists public.booking_sessions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  service_name text not null,
  price numeric(10,2) not null default 0,
  session_number int not null check (session_number > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'hold' check (status in (
    'hold', 'awaiting_confirmation', 'confirmed',
    'rejected', 'cancelled', 'expired', 'completed'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id, session_number)
);

-- Nenhuma sessao ativa pode ocupar o mesmo horario de outra.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'booking_sessions_no_overlap'
      and conrelid = 'public.booking_sessions'::regclass
  ) then
    alter table public.booking_sessions
      add constraint booking_sessions_no_overlap
      exclude using gist (tstzrange(starts_at, ends_at) with &&)
      where (status in ('hold', 'awaiting_confirmation', 'confirmed'));
  end if;
end $$;

create index if not exists booking_sessions_booking_idx
  on public.booking_sessions (booking_id);
create index if not exists booking_sessions_starts_at_idx
  on public.booking_sessions (starts_at);

-- Agendamentos antigos ganham a sessao do horario que ja tinham.
-- Nao apaga nem muda nada que ja existe.
insert into public.booking_sessions (
  booking_id, service_id, service_name, price,
  session_number, starts_at, ends_at, status
)
select b.id, item.service_id,
       coalesce(item.service_name, b.service_summary),
       coalesce(item.price, b.total_amount),
       1, b.starts_at, b.ends_at, b.status
from public.bookings b
left join lateral (
  select service_id, service_name, price
  from public.booking_items
  where booking_id = b.id
  limit 1
) item on true
where not exists (
  select 1 from public.booking_sessions s where s.booking_id = b.id
);
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.admin_users enable row level security;
alter table public.settings enable row level security;
alter table public.services enable row level security;
alter table public.weekly_rules enable row level security;
alter table public.date_overrides enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.booking_sessions enable row level security;
alter table public.weekend_alerts enable row level security;
alter table public.expenses enable row level security;

-- Painel: a profissional logada le a propria linha de autorizacao.
drop policy if exists "admin ve o proprio acesso" on public.admin_users;
drop policy if exists "admin_users_select_own" on public.admin_users;
create policy "admin_users_select_own" on public.admin_users
  for select to authenticated using (auth.uid() = user_id);

-- Leitura publica (site): configuracoes, servicos ativos, regras e datas.
drop policy if exists "publico le configurações" on public.settings;
drop policy if exists "settings_public_select" on public.settings;
create policy "settings_public_select" on public.settings
  for select to anon, authenticated using (true);
drop policy if exists "admin gerencia configurações" on public.settings;
drop policy if exists "settings_admin_all" on public.settings;
create policy "settings_admin_all" on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "publico le serviços ativos" on public.services;
drop policy if exists "services_public_select" on public.services;
create policy "services_public_select" on public.services
  for select to anon, authenticated using (active or public.is_admin());
drop policy if exists "admin gerencia serviços" on public.services;
drop policy if exists "services_admin_all" on public.services;
create policy "services_admin_all" on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "publico le regras semanais" on public.weekly_rules;
drop policy if exists "weekly_rules_public_select" on public.weekly_rules;
create policy "weekly_rules_public_select" on public.weekly_rules
  for select to anon, authenticated using (true);
drop policy if exists "admin gerencia regras semanais" on public.weekly_rules;
drop policy if exists "weekly_rules_admin_all" on public.weekly_rules;
create policy "weekly_rules_admin_all" on public.weekly_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "publico le datas especiais" on public.date_overrides;
drop policy if exists "date_overrides_public_select" on public.date_overrides;
create policy "date_overrides_public_select" on public.date_overrides
  for select to anon, authenticated using (true);
drop policy if exists "admin gerencia datas especiais" on public.date_overrides;
drop policy if exists "date_overrides_admin_all" on public.date_overrides;
create policy "date_overrides_admin_all" on public.date_overrides
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Dados pessoais/financeiros: somente a profissional autorizada.
drop policy if exists "admin gerencia bloqueios" on public.blocked_slots;
drop policy if exists "blocked_slots_admin_all" on public.blocked_slots;
create policy "blocked_slots_admin_all" on public.blocked_slots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin gerencia agendamentos" on public.bookings;
drop policy if exists "bookings_admin_all" on public.bookings;
create policy "bookings_admin_all" on public.bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin gerencia itens" on public.booking_items;
drop policy if exists "booking_items_admin_all" on public.booking_items;
create policy "booking_items_admin_all" on public.booking_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking_sessions_admin_all" on public.booking_sessions;
create policy "booking_sessions_admin_all" on public.booking_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin gerencia alertas" on public.weekend_alerts;
drop policy if exists "weekend_alerts_admin_all" on public.weekend_alerts;
create policy "weekend_alerts_admin_all" on public.weekend_alerts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin gerencia despesas" on public.expenses;
drop policy if exists "expenses_admin_all" on public.expenses;
create policy "expenses_admin_all" on public.expenses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Permissoes de tabela (sem isto a API responde "permission denied").
-- anon = visitante: le so o que e publico. Agendar, avisar pagamento,
-- confirmar WhatsApp e alerta de fim de semana acontecem pelas funcoes
-- (RPC), que validam os dados antes de gravar.
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select on public.settings, public.services,
  public.weekly_rules, public.date_overrides to anon;

-- authenticated = profissional logada: o RLS limita tudo a quem esta
-- em admin_users. Em admin_users ela so le a propria linha.
revoke all on all tables in schema public from authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on
  public.settings, public.services, public.weekly_rules,
  public.date_overrides, public.blocked_slots, public.bookings,
  public.booking_items, public.booking_sessions,
  public.weekend_alerts, public.expenses
  to authenticated;
-- Funcoes internas: so as outras funcoes, que rodam como dona do
-- banco, chamam expire_holds e day_schedule.
create or replace function public.expire_holds()
returns void
language sql
security definer
set search_path = public
as $$
  update public.bookings
  set status = 'expired', updated_at = now()
  where status = 'hold' and hold_expires_at is not null and hold_expires_at < now();
$$;
revoke all on function public.expire_holds() from public, anon, authenticated;

create or replace function public.day_schedule(p_date date)
returns table (is_open boolean, start_time time, end_time time, slot_minutes int)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(o.is_open, w.is_open, false),
    coalesce(o.start_time, w.start_time, '08:00'::time),
    coalesce(o.end_time, w.end_time, '18:00'::time),
    coalesce(w.slot_minutes, 60)
  from (select 1) as base
  left join public.weekly_rules w
    on w.weekday = extract(dow from p_date)::int
  left join public.date_overrides o on o.date = p_date;
$$;
revoke all on function public.day_schedule(date) from public, anon, authenticated;
create or replace function public.sync_booking_session_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    update public.booking_sessions
    set status = new.status, updated_at = now()
    where booking_id = new.id
      and status is distinct from new.status
      and status <> 'completed'
      and (new.status <> 'completed' or status = 'confirmed');
  end if;
  return new;
end;
$$;
revoke all on function public.sync_booking_session_status()
  from public, anon, authenticated;

drop trigger if exists bookings_sync_session_status on public.bookings;
create trigger bookings_sync_session_status
  after update of status on public.bookings
  for each row execute function public.sync_booking_session_status();
create or replace function public.get_availability(p_date date)
returns table (slot_start timestamptz, slot_end timestamptz, is_available boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  sched record;
  slot_start_local timestamp;
  slot_end_local timestamp;
begin
  perform public.expire_holds();
  select * into sched from public.day_schedule(p_date);
  if not sched.is_open then
    return;
  end if;

  slot_start_local := p_date + sched.start_time;
  while slot_start_local + make_interval(mins => sched.slot_minutes)
        <= p_date + sched.end_time loop
    slot_end_local := slot_start_local + make_interval(mins => sched.slot_minutes);
    slot_start := slot_start_local at time zone 'America/Sao_Paulo';
    slot_end := slot_end_local at time zone 'America/Sao_Paulo';
    is_available :=
      slot_start > now()
      and not exists (
        select 1 from public.booking_sessions bs
        where bs.status in ('hold', 'awaiting_confirmation', 'confirmed')
          and tstzrange(bs.starts_at, bs.ends_at) && tstzrange(slot_start, slot_end)
      )
      and not exists (
        -- Agendamento antigo, ainda sem linha de sessao.
        select 1 from public.bookings b
        where b.status in ('hold', 'awaiting_confirmation', 'confirmed')
          and not exists (
            select 1 from public.booking_sessions s where s.booking_id = b.id
          )
          and tstzrange(b.starts_at, b.ends_at) && tstzrange(slot_start, slot_end)
      )
      and not exists (
        select 1 from public.blocked_slots bl
        where tstzrange(bl.starts_at, bl.ends_at) && tstzrange(slot_start, slot_end)
      );
    return next;
    slot_start_local := slot_end_local;
  end loop;
end;
$$;
revoke all on function public.get_availability(date) from public, anon, authenticated;
grant execute on function public.get_availability(date) to anon, authenticated;
create or replace function public.create_booking(
  p_client_name text,
  p_client_whatsapp text,
  p_booking_type text,
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_symptoms jsonb default '{}'::jsonb,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg record;
  sched record;
  phone text := regexp_replace(coalesce(p_client_whatsapp, ''), '\D', '', 'g');
  sessions int;
  subtotal_value numeric(10,2);
  discount_pct numeric(5,2);
  discount_value numeric(10,2);
  total_value numeric(10,2);
  deposit_value numeric(10,2);
  summary text;
  local_date date;
  local_time time;
  new_booking public.bookings%rowtype;
begin
  perform public.expire_holds();
  select * into cfg from public.settings where id = 1;

  if length(trim(coalesce(p_client_name, ''))) < 2 then
    raise exception 'Informe seu nome.';
  end if;
  if length(phone) < 10 or length(phone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD.';
  end if;
  if p_booking_type not in ('single', 'package') then
    raise exception 'Tipo de agendamento inválido.';
  end if;

  sessions := coalesce(array_length(p_service_ids, 1), 0);
  if p_booking_type = 'single' and sessions <> 1 then
    raise exception 'Escolha uma massagem.';
  end if;
  if p_booking_type = 'package' and (sessions < 2 or sessions > 12) then
    raise exception 'O pacote precisa ter de 2 a 12 sessões.';
  end if;
  if p_starts_at <= now() then
    raise exception 'Escolha um horário futuro.';
  end if;

  local_date := (p_starts_at at time zone 'America/Sao_Paulo')::date;
  local_time := (p_starts_at at time zone 'America/Sao_Paulo')::time;
  select * into sched from public.day_schedule(local_date);
  if not sched.is_open
     or local_time < sched.start_time
     or local_time + make_interval(mins => sched.slot_minutes) > sched.end_time
     or extract(epoch from (local_time - sched.start_time))::int
        % (sched.slot_minutes * 60) <> 0 then
    raise exception 'Este horário não está disponível.';
  end if;
  if exists (
    select 1 from public.blocked_slots bs
    where tstzrange(bs.starts_at, bs.ends_at) &&
      tstzrange(p_starts_at, p_starts_at + make_interval(mins => sched.slot_minutes))
  ) then
    raise exception 'Este horário não está disponível.';
  end if;
  if exists (
    select 1 from public.booking_sessions bs
    where bs.status in ('hold', 'awaiting_confirmation', 'confirmed')
      and tstzrange(bs.starts_at, bs.ends_at) &&
        tstzrange(p_starts_at, p_starts_at + make_interval(mins => sched.slot_minutes))
  ) then
    raise exception 'Este horário acabou de ser reservado. Escolha outro.';
  end if;

  select coalesce(sum(s.price), 0),
         string_agg(s.name, ' + ' order by x.ord)
    into subtotal_value, summary
  from unnest(p_service_ids) with ordinality as x(service_id, ord)
  join public.services s on s.id = x.service_id and s.active;

  if summary is null or (
    select count(*) from unnest(p_service_ids) as x(service_id)
    join public.services s on s.id = x.service_id and s.active
  ) <> sessions then
    raise exception 'Uma das massagens escolhidas não está disponível.';
  end if;

  discount_pct := case
    when sessions >= 4 then 10
    when sessions = 3 then 7.5
    when sessions = 2 then 5
    else 0
  end;
  discount_value := round(subtotal_value * discount_pct / 100, 2);
  total_value := subtotal_value - discount_value;
  deposit_value := case when p_booking_type = 'package' then 100 else 50 end;
  if deposit_value > total_value then
    deposit_value := total_value;
  end if;

  begin
    insert into public.bookings (
      client_name, client_whatsapp, booking_type, service_summary,
      sessions_count, subtotal, discount_percent, discount_amount,
      total_amount, deposit_amount, balance_amount, starts_at, ends_at,
      status, symptoms, notes, hold_expires_at
    ) values (
      trim(p_client_name), phone, p_booking_type, summary,
      sessions, subtotal_value, discount_pct, discount_value,
      total_value, deposit_value, total_value - deposit_value,
      p_starts_at, p_starts_at + make_interval(mins => sched.slot_minutes),
      'hold', coalesce(p_symptoms, '{}'::jsonb), coalesce(p_notes, ''),
      now() + make_interval(mins => coalesce(cfg.hold_minutes, 30))
    )
    returning * into new_booking;
  exception when exclusion_violation then
    raise exception 'Este horário acabou de ser reservado. Escolha outro.';
  end;

  insert into public.booking_items (booking_id, service_id, service_name, price)
  select new_booking.id, s.id, s.name, s.price
  from unnest(p_service_ids) as x(service_id)
  join public.services s on s.id = x.service_id;

  insert into public.booking_sessions (
    booking_id, service_id, service_name, price,
    session_number, starts_at, ends_at, status
  )
  select new_booking.id, s.id, s.name, s.price, 1,
         new_booking.starts_at, new_booking.ends_at, 'hold'
  from unnest(p_service_ids) with ordinality as x(service_id, ord)
  join public.services s on s.id = x.service_id
  order by x.ord
  limit 1;

  return jsonb_build_object(
    'id', new_booking.id,
    'public_token', new_booking.public_token,
    'status', new_booking.status,
    'starts_at', new_booking.starts_at,
    'hold_expires_at', new_booking.hold_expires_at,
    'service_summary', new_booking.service_summary,
    'subtotal', new_booking.subtotal,
    'discount_percent', new_booking.discount_percent,
    'discount_amount', new_booking.discount_amount,
    'total_amount', new_booking.total_amount,
    'deposit_amount', new_booking.deposit_amount,
    'balance_amount', new_booking.balance_amount
  );
end;
$$;
revoke all on function public.create_booking(
  text, text, text, uuid[], timestamptz, jsonb, text
) from public, anon, authenticated;
grant execute on function public.create_booking(
  text, text, text, uuid[], timestamptz, jsonb, text
) to anon, authenticated;
-- Reserva com um dia/horario para CADA sessao (avulsa ou pacote).
-- p_service_ids e p_starts_at tem o mesmo tamanho e a mesma ordem:
-- a sessao i e a massagem i no horario i. Todos os horarios ficam
-- segurados juntos pelo prazo do sinal; se um conflitar, nada grava.
create or replace function public.create_booking_with_sessions(
  p_client_name text,
  p_client_whatsapp text,
  p_booking_type text,
  p_service_ids uuid[],
  p_starts_at timestamptz[],
  p_symptoms jsonb default '{}'::jsonb,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg record;
  sched record;
  pair record;
  phone text := regexp_replace(coalesce(p_client_whatsapp, ''), '\D', '', 'g');
  sessions int;
  subtotal_value numeric(10,2);
  discount_pct numeric(5,2);
  discount_value numeric(10,2);
  total_value numeric(10,2);
  deposit_value numeric(10,2);
  summary text;
  local_date date;
  local_time time;
  slot_end timestamptz;
  prev_end timestamptz;
  first_start timestamptz;
  first_end timestamptz;
  new_booking public.bookings%rowtype;
  sessions_json jsonb;
begin
  perform public.expire_holds();
  select * into cfg from public.settings where id = 1;

  if length(trim(coalesce(p_client_name, ''))) < 2 then
    raise exception 'Informe seu nome.';
  end if;
  if length(phone) < 10 or length(phone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD.';
  end if;
  if p_booking_type not in ('single', 'package') then
    raise exception 'Tipo de agendamento inválido.';
  end if;

  sessions := coalesce(array_length(p_service_ids, 1), 0);
  if p_booking_type = 'single' and sessions <> 1 then
    raise exception 'Escolha uma massagem.';
  end if;
  if p_booking_type = 'package' and (sessions < 2 or sessions > 12) then
    raise exception 'O pacote precisa ter de 2 a 12 sessões.';
  end if;
  if coalesce(array_length(p_starts_at, 1), 0) <> sessions then
    raise exception 'Escolha o dia e o horário de cada sessão.';
  end if;
  if (
    select count(*) from unnest(p_service_ids) as x(service_id)
    join public.services s on s.id = x.service_id and s.active
  ) <> sessions then
    raise exception 'Uma das massagens escolhidas não está disponível.';
  end if;

  -- Valida cada horario escolhido, em ordem cronologica.
  for pair in
    select x.service_id, y.starts_at
    from unnest(p_service_ids) with ordinality as x(service_id, ord)
    join unnest(p_starts_at) with ordinality as y(starts_at, ord)
      on y.ord = x.ord
    order by y.starts_at
  loop
    if pair.starts_at is null or pair.starts_at <= now() then
      raise exception 'Escolha horários futuros para todas as sessões.';
    end if;
    local_date := (pair.starts_at at time zone 'America/Sao_Paulo')::date;
    local_time := (pair.starts_at at time zone 'America/Sao_Paulo')::time;
    select * into sched from public.day_schedule(local_date);
    slot_end := pair.starts_at + make_interval(mins => sched.slot_minutes);
    if not sched.is_open
       or local_time < sched.start_time
       or local_time + make_interval(mins => sched.slot_minutes) > sched.end_time
       or extract(epoch from (local_time - sched.start_time))::int
          % (sched.slot_minutes * 60) <> 0 then
      raise exception 'Um dos horários escolhidos não está disponível.';
    end if;
    if prev_end is not null and pair.starts_at < prev_end then
      raise exception 'Você escolheu o mesmo horário em duas sessões. Troque um deles.';
    end if;
    if exists (
      select 1 from public.blocked_slots bl
      where tstzrange(bl.starts_at, bl.ends_at) &&
        tstzrange(pair.starts_at, slot_end)
    ) or exists (
      select 1 from public.booking_sessions bs
      where bs.status in ('hold', 'awaiting_confirmation', 'confirmed')
        and tstzrange(bs.starts_at, bs.ends_at) &&
          tstzrange(pair.starts_at, slot_end)
    ) or exists (
      select 1 from public.bookings b
      where b.status in ('hold', 'awaiting_confirmation', 'confirmed')
        and not exists (
          select 1 from public.booking_sessions s where s.booking_id = b.id
        )
        and tstzrange(b.starts_at, b.ends_at) &&
          tstzrange(pair.starts_at, slot_end)
    ) then
      raise exception 'Um dos horários escolhidos acabou de ser reservado. Escolha outro.';
    end if;
    if first_start is null then
      first_start := pair.starts_at;
      first_end := slot_end;
    end if;
    prev_end := slot_end;
  end loop;

  select coalesce(sum(s.price), 0),
         string_agg(s.name, ' + ' order by y.starts_at)
    into subtotal_value, summary
  from unnest(p_service_ids) with ordinality as x(service_id, ord)
  join unnest(p_starts_at) with ordinality as y(starts_at, ord)
    on y.ord = x.ord
  join public.services s on s.id = x.service_id and s.active;

  discount_pct := case
    when sessions >= 4 then 10
    when sessions = 3 then 7.5
    when sessions = 2 then 5
    else 0
  end;
  discount_value := round(subtotal_value * discount_pct / 100, 2);
  total_value := subtotal_value - discount_value;
  deposit_value := case when p_booking_type = 'package' then 100 else 50 end;
  if deposit_value > total_value then
    deposit_value := total_value;
  end if;

  begin
    insert into public.bookings (
      client_name, client_whatsapp, booking_type, service_summary,
      sessions_count, subtotal, discount_percent, discount_amount,
      total_amount, deposit_amount, balance_amount, starts_at, ends_at,
      status, symptoms, notes, hold_expires_at
    ) values (
      trim(p_client_name), phone, p_booking_type, summary,
      sessions, subtotal_value, discount_pct, discount_value,
      total_value, deposit_value, total_value - deposit_value,
      first_start, first_end,
      'hold', coalesce(p_symptoms, '{}'::jsonb), coalesce(p_notes, ''),
      now() + make_interval(mins => coalesce(cfg.hold_minutes, 30))
    )
    returning * into new_booking;

    insert into public.booking_items (booking_id, service_id, service_name, price)
    select new_booking.id, s.id, s.name, s.price
    from unnest(p_service_ids) with ordinality as x(service_id, ord)
    join unnest(p_starts_at) with ordinality as y(starts_at, ord)
      on y.ord = x.ord
    join public.services s on s.id = x.service_id
    order by y.starts_at;

    insert into public.booking_sessions (
      booking_id, service_id, service_name, price,
      session_number, starts_at, ends_at, status
    )
    select new_booking.id, s.id, s.name, s.price,
           (row_number() over (order by y.starts_at))::int,
           y.starts_at,
           y.starts_at + make_interval(mins => ds.slot_minutes),
           'hold'
    from unnest(p_service_ids) with ordinality as x(service_id, ord)
    join unnest(p_starts_at) with ordinality as y(starts_at, ord)
      on y.ord = x.ord
    join public.services s on s.id = x.service_id
    join lateral public.day_schedule(
      (y.starts_at at time zone 'America/Sao_Paulo')::date
    ) ds on true;
  exception when exclusion_violation then
    raise exception 'Um dos horários escolhidos acabou de ser reservado. Escolha outro.';
  end;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'session_number', session_number,
             'service_name', service_name,
             'starts_at', starts_at,
             'ends_at', ends_at,
             'status', status
           ) order by session_number
         ), '[]'::jsonb)
    into sessions_json
  from public.booking_sessions
  where booking_id = new_booking.id;

  return jsonb_build_object(
    'id', new_booking.id,
    'public_token', new_booking.public_token,
    'status', new_booking.status,
    'starts_at', new_booking.starts_at,
    'hold_expires_at', new_booking.hold_expires_at,
    'service_summary', new_booking.service_summary,
    'sessions', sessions_json,
    'subtotal', new_booking.subtotal,
    'discount_percent', new_booking.discount_percent,
    'discount_amount', new_booking.discount_amount,
    'total_amount', new_booking.total_amount,
    'deposit_amount', new_booking.deposit_amount,
    'balance_amount', new_booking.balance_amount
  );
end;
$$;
revoke all on function public.create_booking_with_sessions(
  text, text, text, uuid[], timestamptz[], jsonb, text
) from public, anon, authenticated;
grant execute on function public.create_booking_with_sessions(
  text, text, text, uuid[], timestamptz[], jsonb, text
) to anon, authenticated;
-- A cliente avisar que pagou NAO confirma a reserva nem envia
-- WhatsApp. So muda para aguardando a profissional conferir na Ton.
create or replace function public.report_payment(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
begin
  perform public.expire_holds();
  update public.bookings
  set status = 'awaiting_confirmation',
      payment_reported_at = coalesce(payment_reported_at, now()),
      updated_at = now()
  where public_token = p_token and status in ('hold', 'awaiting_confirmation')
  returning * into b;

  if b.id is null then
    select * into b from public.bookings where public_token = p_token;
    if b.id is null then
      raise exception 'Agendamento não encontrado.';
    end if;
    if b.status = 'expired' then
      raise exception 'O prazo do sinal acabou. Faça um novo agendamento.';
    end if;
  end if;
  return jsonb_build_object('status', b.status, 'starts_at', b.starts_at);
end;
$$;
revoke all on function public.report_payment(uuid) from public, anon, authenticated;
grant execute on function public.report_payment(uuid) to anon, authenticated;

create or replace function public.confirm_client_whatsapp(
  p_token uuid,
  p_whatsapp text,
  p_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  phone text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  b public.bookings%rowtype;
begin
  if length(phone) < 10 or length(phone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD.';
  end if;
  if not coalesce(p_consent, false) then
    raise exception 'Autorize o envio da confirmação e dos lembretes.';
  end if;
  update public.bookings
  set client_whatsapp = phone,
      whatsapp_confirmed = true,
      whatsapp_consent = true,
      updated_at = now()
  where public_token = p_token
    and status in ('hold', 'awaiting_confirmation', 'confirmed')
  returning * into b;
  if b.id is null then
    raise exception 'Agendamento não encontrado ou já encerrado.';
  end if;
  return jsonb_build_object('status', b.status, 'whatsapp_confirmed', true);
end;
$$;
revoke all on function public.confirm_client_whatsapp(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.confirm_client_whatsapp(uuid, text, boolean)
  to anon, authenticated;

create or replace function public.create_weekend_alert(
  p_client_name text,
  p_client_whatsapp text,
  p_weekend_start date,
  p_preferred_day text,
  p_preferred_period text default 'qualquer',
  p_service_name text default '',
  p_consent boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  phone text := regexp_replace(coalesce(p_client_whatsapp, ''), '\D', '', 'g');
  total int;
  threshold int;
begin
  if length(trim(coalesce(p_client_name, ''))) < 2 then
    raise exception 'Informe seu nome.';
  end if;
  if length(phone) < 10 or length(phone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD.';
  end if;
  if extract(dow from p_weekend_start) <> 6 then
    raise exception 'Escolha um fim de semana válido.';
  end if;
  if p_preferred_day not in ('sabado', 'domingo', 'qualquer') then
    raise exception 'Escolha sábado, domingo ou qualquer um.';
  end if;
  if not coalesce(p_consent, false) then
    raise exception 'Autorize o contato pelo WhatsApp.';
  end if;

  insert into public.weekend_alerts (
    client_name, client_whatsapp, weekend_start, preferred_day,
    preferred_period, service_name, consent, status
  ) values (
    trim(p_client_name), phone, p_weekend_start, p_preferred_day,
    coalesce(nullif(p_preferred_period, ''), 'qualquer'),
    coalesce(p_service_name, ''), true, 'waiting'
  )
  on conflict (client_whatsapp, weekend_start) do update
  set client_name = excluded.client_name,
      preferred_day = excluded.preferred_day,
      preferred_period = excluded.preferred_period,
      service_name = excluded.service_name,
      consent = true,
      status = 'waiting';

  select count(*) into total from public.weekend_alerts
  where weekend_start = p_weekend_start and status = 'waiting';
  select weekend_alert_threshold into threshold from public.settings where id = 1;

  return jsonb_build_object(
    'ok', true,
    'interested_count', total,
    'threshold', coalesce(threshold, 3),
    'threshold_reached', total >= coalesce(threshold, 3)
  );
end;
$$;
revoke all on function public.create_weekend_alert(
  text, text, date, text, text, text, boolean
) from public, anon, authenticated;
grant execute on function public.create_weekend_alert(
  text, text, date, text, text, text, boolean
) to anon, authenticated;
create or replace function public.get_booking_status(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
  sessions_json jsonb;
begin
  perform public.expire_holds();
  select * into b from public.bookings where public_token = p_token;
  if b.id is null then
    raise exception 'Agendamento não encontrado.';
  end if;
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'session_number', session_number,
             'service_name', service_name,
             'starts_at', starts_at,
             'ends_at', ends_at,
             'status', status
           ) order by session_number
         ), '[]'::jsonb)
    into sessions_json
  from public.booking_sessions
  where booking_id = b.id;
  return jsonb_build_object(
    'status', b.status,
    'starts_at', b.starts_at,
    'service_summary', b.service_summary,
    'sessions', sessions_json,
    'deposit_amount', b.deposit_amount,
    'balance_amount', b.balance_amount
  );
end;
$$;
revoke all on function public.get_booking_status(uuid) from public, anon, authenticated;
grant execute on function public.get_booking_status(uuid) to anon, authenticated;
-- Confirmar o sinal confirma o agendamento inteiro, com todas as
-- sessoes (o gatilho sincroniza booking_sessions). So depois disso o
-- painel mostra as mensagens prontas de WhatsApp com todas as datas.
create or replace function public.admin_confirm_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;
  update public.bookings
  set status = 'confirmed', confirmed_at = now(),
      hold_expires_at = null, updated_at = now()
  where id = p_booking_id and status in ('hold', 'awaiting_confirmation')
  returning * into b;
  if b.id is null then
    raise exception 'Agendamento não está aguardando confirmação.';
  end if;
  return jsonb_build_object('status', b.status, 'confirmed_at', b.confirmed_at);
end;
$$;
revoke all on function public.admin_confirm_booking(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_confirm_booking(uuid) to authenticated;

-- Recusar/cancelar vale para o agendamento inteiro e libera todos
-- os horarios das sessoes.
create or replace function public.admin_set_booking_status(
  p_booking_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;
  if p_status not in ('rejected', 'cancelled', 'completed') then
    raise exception 'Status inválido.';
  end if;
  update public.bookings
  set status = p_status, updated_at = now()
  where id = p_booking_id
    and status not in ('expired', 'rejected', 'cancelled', 'completed')
  returning * into b;
  if b.id is null then
    raise exception 'Agendamento não encontrado ou já encerrado.';
  end if;
  return jsonb_build_object('status', b.status);
end;
$$;
revoke all on function public.admin_set_booking_status(uuid, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_booking_status(uuid, text)
  to authenticated;
-- Remarca UMA sessao do pacote (ou a sessao unica da avulsa).
create or replace function public.admin_reschedule_session(
  p_session_id uuid,
  p_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sess public.booking_sessions%rowtype;
  duration interval;
  earliest record;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;
  select * into sess from public.booking_sessions where id = p_session_id;
  if sess.id is null then
    raise exception 'Sessão não encontrada.';
  end if;
  if sess.status not in ('hold', 'awaiting_confirmation', 'confirmed') then
    raise exception 'Esta sessão não pode ser remarcada.';
  end if;
  duration := sess.ends_at - sess.starts_at;
  if exists (
    select 1 from public.bookings b
    where b.id <> sess.booking_id
      and b.status in ('hold', 'awaiting_confirmation', 'confirmed')
      and not exists (
        select 1 from public.booking_sessions s where s.booking_id = b.id
      )
      and tstzrange(b.starts_at, b.ends_at) &&
        tstzrange(p_starts_at, p_starts_at + duration)
  ) then
    raise exception 'Já existe agendamento neste horário.';
  end if;
  begin
    update public.booking_sessions
    set starts_at = p_starts_at, ends_at = p_starts_at + duration,
        updated_at = now()
    where id = p_session_id
    returning * into sess;

    -- O horario principal do agendamento acompanha a sessao ativa
    -- mais cedo (e ele que ordena a agenda e o financeiro).
    select starts_at, ends_at into earliest
    from public.booking_sessions
    where booking_id = sess.booking_id
      and status in ('hold', 'awaiting_confirmation', 'confirmed')
    order by starts_at
    limit 1;
    if earliest.starts_at is not null then
      update public.bookings
      set starts_at = earliest.starts_at, ends_at = earliest.ends_at,
          updated_at = now()
      where id = sess.booking_id;
    end if;
  exception when exclusion_violation then
    raise exception 'Já existe agendamento neste horário.';
  end;
  return jsonb_build_object(
    'status', sess.status, 'starts_at', sess.starts_at,
    'booking_id', sess.booking_id
  );
end;
$$;
revoke all on function public.admin_reschedule_session(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.admin_reschedule_session(uuid, timestamptz)
  to authenticated;

-- Marca UMA sessao como atendida. O agendamento so vira "atendido"
-- quando nao resta sessao confirmada; o financeiro conta uma vez so.
create or replace function public.admin_complete_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sess public.booking_sessions%rowtype;
  booking_status text;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;
  update public.booking_sessions
  set status = 'completed', updated_at = now()
  where id = p_session_id and status = 'confirmed'
  returning * into sess;
  if sess.id is null then
    raise exception 'Esta sessão não está confirmada.';
  end if;
  if not exists (
    select 1 from public.booking_sessions
    where booking_id = sess.booking_id and status = 'confirmed'
  ) then
    update public.bookings
    set status = 'completed', updated_at = now()
    where id = sess.booking_id and status = 'confirmed';
  end if;
  select status into booking_status
  from public.bookings where id = sess.booking_id;
  return jsonb_build_object(
    'status', sess.status, 'booking_status', booking_status
  );
end;
$$;
revoke all on function public.admin_complete_session(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_complete_session(uuid) to authenticated;

-- Compatibilidade: remarcar pelo agendamento remarca a sessao ativa
-- mais cedo; agendamento antigo sem sessoes remarca o horario dele.
create or replace function public.admin_reschedule_booking(
  p_booking_id uuid,
  p_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
  first_session_id uuid;
  duration interval;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;
  select id into first_session_id
  from public.booking_sessions
  where booking_id = p_booking_id
    and status in ('hold', 'awaiting_confirmation', 'confirmed')
  order by starts_at
  limit 1;
  if first_session_id is not null then
    perform public.admin_reschedule_session(first_session_id, p_starts_at);
    select * into b from public.bookings where id = p_booking_id;
    return jsonb_build_object('status', b.status, 'starts_at', b.starts_at);
  end if;
  select ends_at - starts_at into duration
  from public.bookings where id = p_booking_id;
  if duration is null then
    raise exception 'Agendamento não encontrado.';
  end if;
  begin
    update public.bookings
    set starts_at = p_starts_at, ends_at = p_starts_at + duration,
        updated_at = now()
    where id = p_booking_id
      and status in ('hold', 'awaiting_confirmation', 'confirmed')
    returning * into b;
  exception when exclusion_violation then
    raise exception 'Já existe agendamento neste horário.';
  end;
  if b.id is null then
    raise exception 'Este agendamento não pode ser remarcado.';
  end if;
  return jsonb_build_object('status', b.status, 'starts_at', b.starts_at);
end;
$$;
revoke all on function public.admin_reschedule_booking(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.admin_reschedule_booking(uuid, timestamptz)
  to authenticated;
-- Dados iniciais. "on conflict do nothing": nao sobrescreve nada que
-- ja exista nem alteracoes feitas no painel.
insert into public.settings (
  id, business_name, address, professional_whatsapp,
  ton_link_single, ton_link_package, weekend_alert_threshold,
  hold_minutes, space_percent
) values (
  1,
  'Carolyne Alves - Bem Estar',
  'Avenida Barão Homem de Melo, 1911 - Jardim América',
  '31991053594',
  'https://payment-link-v3.ton.com.br/pl_egO1GjLqoRPaZDGUW1UgAYdvz8MmNVE5',
  'https://payment-link-v3.ton.com.br/pl_L0j4Dk7NzpwOBJGiMYTqPOKXQGbJR28l',
  3, 30, 30
)
on conflict (id) do nothing;

insert into public.services (slug, name, description, duration_minutes, price, sort_order)
values
  ('drenagem-linfatica', 'Drenagem Linfática',
   'Movimentos leves que ajudam na sensação de inchaço e peso, principalmente nas pernas.', 60, 200, 1),
  ('pedras-quentes', 'Pedras Quentes',
   'Calor das pedras para relaxamento profundo e alívio da sensação de tensão.', 60, 180, 2),
  ('massagem-relaxante', 'Massagem Relaxante',
   'Massagem no corpo todo para relaxar, aliviar a tensão e desacelerar.', 60, 180, 3),
  ('ventosaterapia', 'Ventosaterapia',
   'Ventosas em pontos de tensão. Podem ficar marcas temporárias na pele.', 60, 180, 4),
  ('bambuterapia', 'Bambuterapia',
   'Bambus com pressão firme para trabalhar tensões musculares.', 60, 180, 5)
on conflict (slug) do nothing;

insert into public.weekly_rules (weekday, is_open, start_time, end_time, slot_minutes)
values
  (0, false, '08:00', '18:00', 60),
  (1, true,  '08:00', '18:00', 60),
  (2, true,  '08:00', '18:00', 60),
  (3, true,  '08:00', '18:00', 60),
  (4, true,  '08:00', '18:00', 60),
  (5, true,  '08:00', '18:00', 60),
  (6, false, '08:00', '18:00', 60)
on conflict (weekday) do nothing;
-- Faz a API do Supabase enxergar tabelas e funcoes na hora.
notify pgrst, 'reload schema';

commit;
