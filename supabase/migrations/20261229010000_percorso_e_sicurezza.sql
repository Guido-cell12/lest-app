-- LEST: sicurezza dei dati e nuovo percorso della richiesta.
-- Regola generale: l'app non scrive mai direttamente nelle tabelle, passa da funzioni
-- che controllano chi sta agendo. Nessun dato esistente viene cancellato.

create schema if not exists private;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------- tabelle
alter table public.users
  add column if not exists phone text,
  add column if not exists base_address text,
  add column if not exists call_out_fee numeric(8,2),
  add column if not exists hourly_rate numeric(8,2),
  add column if not exists vat_number text,
  add column if not exists verification_note text;

update public.users set verification_status = 'non_verificato'
  where verification_status is null
     or verification_status not in ('non_verificato','in_attesa','verificato','rifiutato');
-- "Verificato" ora vuol dire partita IVA e documenti controllati: chi non l'ha mai inviata deve farlo.
update public.users set verification_status = 'non_verificato', verification_note = 'Aggiungi la partita IVA per completare la verifica.'
  where verification_status = 'verificato' and vat_number is null;
alter table public.users alter column verification_status set not null;
alter table public.users add constraint users_verification_check
  check (verification_status in ('non_verificato','in_attesa','verificato','rifiutato'));

alter table public.requests
  add column if not exists client_phone text,
  add column if not exists zone text,
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists expires_at timestamptz,
  add column if not exists accepted_at timestamptz,
  add column if not exists arrival_at timestamptz,
  add column if not exists call_out_fee numeric(8,2),
  add column if not exists hourly_rate numeric(8,2),
  add column if not exists final_amount numeric(9,2),
  add column if not exists finished_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists closed_reason text,
  add column if not exists closed_by text,
  add column if not exists updated_at timestamptz not null default now();
alter table public.requests add constraint requests_status_check check (status in
  ('in_attesa','accettata','in_viaggio','arrivato','in_corso','finito','completata','annullata','scaduta','contestata'));
create index if not exists requests_client_idx on public.requests (client_id);
create index if not exists requests_pro_idx on public.requests (accepted_by);
create index if not exists requests_status_idx on public.requests (status);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  pro_id uuid not null,
  amount numeric(9,2) not null check (amount > 0 and amount <= 50000),
  note text not null,
  status text not null default 'in_attesa' check (status in ('in_attesa','approvato','rifiutato','sostituito')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index quotes_request_idx on public.quotes (request_id);
create unique index quotes_one_pending on public.quotes (request_id) where status = 'in_attesa';

create table public.reviews (
  request_id uuid primary key references public.requests(id) on delete cascade,
  pro_id uuid not null,
  client_id uuid,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index reviews_pro_idx on public.reviews (pro_id);

create table public.request_declines (
  request_id uuid not null references public.requests(id) on delete cascade,
  pro_id uuid not null,
  primary key (request_id, pro_id)
);

create table public.admins (user_id uuid primary key);
insert into public.admins
  select id from auth.users
  where email = 'guido.olimpo007@gmail.com' and email_confirmed_at is not null;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  body text not null,
  tag text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.messages add column if not exists sender_id uuid, add column if not exists pro_id uuid;
update public.messages m set pro_id = r.accepted_by from public.requests r where r.id = m.request_id and m.pro_id is null;
update public.messages m set sender_id = r.client_id
  from public.requests r where r.id = m.request_id and m.sender_id is null and m.sender_name = r.client_name;
create index if not exists messages_request_idx on public.messages (request_id);

-- ---------------------------------------------------------------- permessi
alter table public.quotes enable row level security;
alter table public.reviews enable row level security;
alter table public.request_declines enable row level security;
alter table public.admins enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Tutti possono creare users" on public.users;
drop policy if exists "Tutti possono leggere users" on public.users;
drop policy if exists "Users can update own profile" on public.users;
drop policy if exists "Creazione richieste proprie" on public.requests;
drop policy if exists "Enable delete for users based on user_id" on public.requests;
drop policy if exists "Lettura richieste proprie o disponibili" on public.requests;
drop policy if exists "Scrittura messaggi propri" on public.messages;
drop policy if exists "Lettura messaggi propri" on public.messages;
create policy "Messaggi tra cliente e professionista incaricato" on public.messages
  for select to authenticated using (exists (select 1 from public.requests r
    where r.id = messages.request_id and messages.pro_id = r.accepted_by
      and (select auth.uid()) in (r.client_id, r.accepted_by)));

create policy "Ognuno legge solo il proprio profilo" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "Solo cliente e professionista incaricato" on public.requests
  for select to authenticated using ((select auth.uid()) in (client_id, accepted_by));

revoke all on public.users, public.requests, public.messages, public.quotes, public.reviews,
  public.request_declines, public.admins, public.notifications, public.push_config, public.push_subscriptions
  from anon, authenticated;
-- La lettura serve solo agli aggiornamenti in tempo reale, filtrata dalle regole qui sopra.
grant select on public.users, public.requests, public.messages to authenticated;
grant select, delete on public.push_subscriptions to authenticated;

do $$ begin
  alter publication supabase_realtime drop table public.users;
exception when others then null; end $$;

-- ---------------------------------------------------------------- funzioni interne
create function private.cat_key(v text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(coalesce(v,'')),
    'àáâäèéêëìíîïòóôöùúûü','aaaaeeeeiiiioooouuuu'), '\s+', ' ', 'g'))
$$;

create function private.km(lat1 float8, lon1 float8, lat2 float8, lon2 float8) returns float8
language sql immutable set search_path = '' as $$
  select 6371 * 2 * asin(least(1, sqrt(
    power(sin(radians(lat2-lat1)/2),2) +
    cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lon2-lon1)/2),2))))
$$;

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Un professionista riceve lavori solo se verificato, con telefono e tariffe dichiarate.
create function private.pro_ready(u public.users) returns boolean language sql immutable set search_path = '' as $$
  select u.type = 'pro' and u.verification_status = 'verificato' and u.phone is not null
     and u.call_out_fee is not null and u.hourly_rate is not null
     and u.latitude is not null and u.longitude is not null and u.category is not null
$$;

create function private.pro_covers(u public.users, cat text, lat float8, lng float8, urg text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(private.pro_ready(u)
     and private.cat_key(u.category) = private.cat_key(cat)
     and case when urg = 'domani' then coalesce(u.available_tomorrow, true) else coalesce(u.available_now, true) end
     and private.km(u.latitude, u.longitude, lat, lng) <= coalesce(u.service_radius_km, 20), false)
$$;

create function private.can_take(pro uuid, r public.requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select r.status = 'in_attesa' and coalesce(r.expires_at > now(), false) and r.client_id is distinct from pro
     and exists (select 1 from public.users u where u.id = pro
                 and private.pro_covers(u, r.category, r.latitude, r.longitude, r.urgency))
     and not exists (select 1 from public.request_declines d where d.request_id = r.id and d.pro_id = pro)
$$;

create function private.can_see_photo(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.requests r where path = any(r.photo_paths)
    and (auth.uid() in (r.client_id, r.accepted_by) or private.can_take(auth.uid(), r) or private.is_admin()))
$$;

create function private.notify(who uuid, t text, b text, tg text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, tag)
  select who, t, left(b, 180), tg
  where exists (select 1 from public.push_subscriptions s where s.user_id = who)
$$;

create function private.notify_pros(r public.requests) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, tag)
  select u.id, 'Nuova richiesta: ' || r.category,
    (case when r.urgency = 'domani' then 'Per domani' else 'Intervento immediato' end) || ', a '
      || replace(round(private.km(u.latitude, u.longitude, r.latitude, r.longitude)::numeric, 1)::text, '.', ',')
      || ' km da te', 'richiesta-' || r.id
  from public.users u
  where private.can_take(u.id, r)
    and exists (select 1 from public.push_subscriptions s where s.user_id = u.id)
$$;

create function private.send_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://viiciiamtdckxsnlcyne.supabase.co/functions/v1/send-notification',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('id', new.id));
  return null;
exception when others then
  return null; -- un avviso non partito non deve mai bloccare il lavoro
end $$;
create trigger notifications_send after insert on public.notifications
  for each row execute function private.send_notification();

drop trigger if exists on_request_created_notify on public.requests;
drop function if exists public.notify_new_request();

-- Ogni preventivo o recensione aggiorna la richiesta, così le due app lo vedono subito.
create function private.touch_request() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.requests set updated_at = clock_timestamp() where id = new.request_id;
  return null;
end $$;
create trigger quotes_touch after insert or update on public.quotes for each row execute function private.touch_request();
create trigger reviews_touch after insert on public.reviews for each row execute function private.touch_request();

create function private.lock_request(p_id uuid) returns public.requests
language plpgsql security definer set search_path = '' as $$
declare r public.requests;
begin
  select * into r from public.requests where id = p_id and auth.uid() in (client_id, accepted_by) for update;
  if r.id is null then raise exception 'Richiesta non trovata.'; end if;
  return r;
end $$;

create function private.request_code(r public.requests) returns text language sql immutable set search_path = '' as $$
  select 'lavoro-' || r.id
$$;

create function private.pro_card(p uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id, 'name', u.name, 'category', u.category, 'phone', u.phone,
    'verified', u.verification_status = 'verificato',
    'jobs', (select count(*) from public.requests r where r.accepted_by = u.id and r.status = 'completata' and r.call_out_fee is not null),
    'reviews', (select count(*) from public.reviews v where v.pro_id = u.id),
    'rating', (select round(avg(v.rating), 1) from public.reviews v where v.pro_id = u.id),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('rating', c.rating, 'comment', c.comment))
       from (select v.rating, v.comment from public.reviews v where v.pro_id = u.id and v.comment is not null
             order by v.created_at desc limit 3) c), '[]'::jsonb))
  from public.users u where u.id = p
$$;

create function private.request_json(r public.requests) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'category', r.category, 'description', r.description, 'address', r.address, 'zone', r.zone,
    'latitude', r.latitude, 'longitude', r.longitude, 'urgency', r.urgency, 'status', r.status,
    'photos', to_jsonb(r.photo_paths), 'created_at', r.created_at at time zone 'utc',
    'expires_at', r.expires_at, 'accepted_at', r.accepted_at, 'arrival_at', r.arrival_at,
    'call_out_fee', r.call_out_fee, 'hourly_rate', r.hourly_rate, 'final_amount', r.final_amount,
    'finished_at', r.finished_at, 'completed_at', r.completed_at,
    'closed_reason', r.closed_reason, 'closed_by', r.closed_by,
    'client', jsonb_build_object('name', r.client_name, 'phone', r.client_phone),
    'pro', case when r.accepted_by is not null then private.pro_card(r.accepted_by) end,
    'quotes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'amount', q.amount, 'note', q.note,
        'status', q.status, 'created_at', q.created_at) order by q.created_at desc)
        from public.quotes q where q.request_id = r.id), '[]'::jsonb),
    'review', (select jsonb_build_object('rating', v.rating, 'comment', v.comment) from public.reviews v where v.request_id = r.id),
    'last_message', (select jsonb_build_object('content', m.content, 'mine', m.sender_id = auth.uid(),
        'created_at', m.created_at at time zone 'utc')
        from public.messages m where m.request_id = r.id and m.pro_id = r.accepted_by order by m.created_at desc limit 1))
$$;

create function private.check_phone(v text) returns text language plpgsql immutable set search_path = '' as $$
declare c text := regexp_replace(coalesce(v,''), '[\s./()-]', '', 'g');
begin
  if c !~ '^\+?[0-9]{8,15}$' then raise exception 'Il numero di telefono non sembra valido.'; end if;
  return c;
end $$;

create function private.check_coords(lat float8, lng float8) returns void language plpgsql immutable set search_path = '' as $$
begin
  if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 then
    raise exception 'Non ho trovato l''indirizzo. Controllalo e riprova.';
  end if;
end $$;

-- ---------------------------------------------------------------- profilo
create function public.known_categories() returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct btrim(category) from public.users where type = 'pro' and btrim(coalesce(category,'')) <> ''
$$;

create function public.my_profile() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id, 'type', u.type, 'name', u.name, 'phone', u.phone,
    'email', case when u.email like 'guest-%@lest.local' then null else u.email end,
    'category', u.category, 'base_address', u.base_address, 'latitude', u.latitude, 'longitude', u.longitude,
    'service_radius_km', coalesce(u.service_radius_km, 20),
    'available_now', coalesce(u.available_now, true), 'available_tomorrow', coalesce(u.available_tomorrow, true),
    'call_out_fee', u.call_out_fee, 'hourly_rate', u.hourly_rate, 'vat_number', u.vat_number,
    'verification_status', u.verification_status, 'verification_note', u.verification_note,
    'ready', private.pro_ready(u), 'is_admin', private.is_admin(),
    'card', case when u.type = 'pro' then private.pro_card(u.id) end)
  from public.users u where u.id = auth.uid()
$$;

create function public.create_profile(p_type text, p_name text, p_phone text default null, p_category text default null,
  p_base_address text default null, p_lat float8 default null, p_lng float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a auth.users;
begin
  select * into a from auth.users where id = auth.uid();
  if a.id is null then raise exception 'Devi prima accedere.'; end if;
  if p_type not in ('client','pro') then raise exception 'Tipo di profilo non valido.'; end if;
  if length(btrim(coalesce(p_name,''))) < 2 then raise exception 'Scrivi il tuo nome.'; end if;
  if p_type = 'pro' then
    if coalesce(a.is_anonymous, false) then raise exception 'I professionisti devono registrarsi.'; end if;
    if length(btrim(coalesce(p_category,''))) < 3 then raise exception 'Scrivi che lavoro fai.'; end if;
    perform private.check_phone(p_phone);
    perform private.check_coords(p_lat, p_lng);
  end if;
  insert into public.users (id, type, name, email, phone, category, base_address, latitude, longitude, service_radius_km)
  values (a.id, p_type, left(btrim(p_name), 80),
    coalesce(nullif(a.email,''), 'guest-' || a.id || '@lest.local'),
    case when btrim(coalesce(p_phone,'')) <> '' then private.check_phone(p_phone) end,
    case when p_type = 'pro' then left(btrim(p_category), 60) end,
    case when p_type = 'pro' then left(p_base_address, 200) end,
    case when p_type = 'pro' then p_lat end, case when p_type = 'pro' then p_lng end,
    case when p_type = 'pro' then 20 end)
  on conflict (id) do nothing;
  return public.my_profile();
end $$;

create function public.save_client_profile(p_name text, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if length(btrim(coalesce(p_name,''))) < 2 then raise exception 'Scrivi il tuo nome.'; end if;
  update public.users set name = left(btrim(p_name), 80),
    phone = case when btrim(coalesce(p_phone,'')) <> '' then private.check_phone(p_phone) end
  where id = auth.uid() and type = 'client';
  return public.my_profile();
end $$;

create function public.save_pro_profile(p_name text, p_phone text, p_category text, p_base_address text,
  p_lat float8, p_lng float8, p_radius int, p_call_out numeric, p_hourly numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.users; identity_changed boolean;
begin
  select * into u from public.users where id = auth.uid() and type = 'pro' for update;
  if u.id is null then raise exception 'Profilo professionista non trovato.'; end if;
  if length(btrim(coalesce(p_name,''))) < 2 then raise exception 'Scrivi il tuo nome.'; end if;
  if length(btrim(coalesce(p_category,''))) < 3 then raise exception 'Scrivi che lavoro fai.'; end if;
  perform private.check_coords(p_lat, p_lng);
  if coalesce(p_radius, 0) not between 1 and 200 then raise exception 'Il raggio deve essere tra 1 e 200 km.'; end if;
  if p_call_out is null or p_call_out not between 0 and 500 then raise exception 'L''uscita deve essere tra 0 e 500 euro.'; end if;
  if p_hourly is null or p_hourly not between 1 and 500 then raise exception 'La tariffa oraria deve essere tra 1 e 500 euro.'; end if;
  -- Il controllo vale per quel nome e quel mestiere: se cambiano, va rifatto.
  identity_changed := btrim(p_name) <> u.name or private.cat_key(p_category) <> private.cat_key(u.category);
  update public.users set name = left(btrim(p_name), 80), phone = private.check_phone(p_phone),
    category = left(btrim(p_category), 60), base_address = left(p_base_address, 200), latitude = p_lat, longitude = p_lng,
    service_radius_km = p_radius, call_out_fee = p_call_out, hourly_rate = p_hourly,
    verification_status = case when identity_changed and u.verification_status = 'verificato' then 'in_attesa' else u.verification_status end,
    verification_note = case when identity_changed and u.verification_status = 'verificato'
      then 'Hai cambiato nome o mestiere: ricontrolliamo i documenti.' else u.verification_note end
  where id = u.id;
  return public.my_profile();
end $$;

create function public.set_availability(p_now boolean, p_tomorrow boolean) returns void
language sql security definer set search_path = '' as $$
  update public.users set available_now = p_now, available_tomorrow = p_tomorrow where id = auth.uid() and type = 'pro'
$$;

create function public.submit_verification(p_vat text, p_doc_path text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := regexp_replace(coalesce(p_vat,''), '\D', '', 'g'); n text; ad uuid;
begin
  if length(v) <> 11 then raise exception 'La partita IVA ha 11 cifre.'; end if;
  if p_doc_path is null or split_part(p_doc_path, '/', 1) <> auth.uid()::text then raise exception 'Documento non valido.'; end if;
  update public.users set vat_number = v, verification_doc_path = p_doc_path,
    verification_status = 'in_attesa', verification_note = null
  where id = auth.uid() and type = 'pro' returning name into n;
  if n is null then raise exception 'Profilo professionista non trovato.'; end if;
  for ad in select user_id from public.admins loop
    perform private.notify(ad, 'Documenti da controllare', n || ' ha inviato i documenti.', 'controllo');
  end loop;
  return public.my_profile();
end $$;

create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_endpoint !~ '^https://' then raise exception 'Iscrizione non valida.'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Devi prima accedere.'; end if;
  if exists (select 1 from public.requests where me in (client_id, accepted_by)
     and status in ('in_attesa','accettata','in_viaggio','arrivato','in_corso','finito','contestata')) then
    raise exception 'Hai ancora lavori aperti: chiudili prima di eliminare l''account.';
  end if;
  update public.requests set client_name = 'Utente eliminato', client_phone = null, address = 'Rimosso',
    description = 'Rimossa', zone = null, latitude = null, longitude = null, photo_paths = '{}', client_id = null
  where client_id = me;
  update public.messages set content = 'Messaggio rimosso', sender_name = 'Utente eliminato' where sender_id = me;
  update public.reviews set client_id = null where client_id = me;
  delete from public.push_subscriptions where user_id = me;
  delete from public.notifications where user_id = me;
  delete from auth.users where id = me;
end $$;

-- ---------------------------------------------------------------- percorso della richiesta
create function public.home_categories(p_urgency text) returns table (category text, pros bigint)
language sql stable security definer set search_path = '' as $$
  select min(btrim(u.category)), count(*) from public.users u
  where private.pro_ready(u)
    and case when p_urgency = 'domani' then coalesce(u.available_tomorrow, true) else coalesce(u.available_now, true) end
  group by private.cat_key(u.category) order by 2 desc, 1
$$;

create function public.coverage(p_category text, p_lat float8, p_lng float8, p_urgency text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('pros', count(*), 'call_out_min', min(u.call_out_fee), 'call_out_max', max(u.call_out_fee),
    'hourly_min', min(u.hourly_rate), 'hourly_max', max(u.hourly_rate))
  from public.users u where u.id is distinct from auth.uid()
    and private.pro_covers(u, p_category, p_lat, p_lng, p_urgency)
$$;

create function public.create_request(p_category text, p_description text, p_address text, p_zone text,
  p_lat float8, p_lng float8, p_urgency text, p_phone text, p_photos text[] default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare u public.users; r public.requests;
begin
  select * into u from public.users where id = auth.uid() and type = 'client' for update;
  if u.id is null then raise exception 'Per chiedere un intervento serve un profilo cliente.'; end if;
  if p_urgency not in ('immediato','domani') then raise exception 'Scegli quando ti serve.'; end if;
  if length(btrim(coalesce(p_category,''))) < 3 then raise exception 'Scegli chi ti serve.'; end if;
  if length(btrim(coalesce(p_description,''))) < 5 then raise exception 'Descrivi il problema in poche parole.'; end if;
  if length(btrim(coalesce(p_address,''))) < 5 then raise exception 'Scrivi l''indirizzo.'; end if;
  perform private.check_coords(p_lat, p_lng);
  if coalesce(array_length(p_photos, 1), 0) > 4 then raise exception 'Puoi aggiungere al massimo 4 foto.'; end if;
  if exists (select 1 from unnest(p_photos) x where split_part(x, '/', 1) <> u.id::text) then raise exception 'Foto non valida.'; end if;
  if (select count(*) from public.requests where client_id = u.id and status = 'in_attesa') >= 3 then
    raise exception 'Hai già 3 richieste in attesa.';
  end if;
  insert into public.requests (client_id, client_name, client_phone, category, description, address, zone,
    latitude, longitude, urgency, status, photo_paths, expires_at)
  values (u.id, u.name, private.check_phone(p_phone), left(btrim(p_category), 60), left(btrim(p_description), 1000),
    left(btrim(p_address), 200), left(nullif(btrim(p_zone),''), 80), p_lat, p_lng, p_urgency, 'in_attesa', coalesce(p_photos,'{}'),
    now() + case when p_urgency = 'domani' then interval '12 hours' else interval '20 minutes' end)
  returning * into r;
  update public.users set phone = r.client_phone where id = u.id;
  perform private.notify_pros(r);
  return r.id;
end $$;

create function public.my_requests() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.request_json(r) order by r.created_at desc), '[]'::jsonb)
  from (select * from public.requests where auth.uid() in (client_id, accepted_by) order by created_at desc limit 200) r
$$;

-- Prima dell'accettazione il professionista vede il lavoro, non chi è il cliente né dove abita.
create function public.open_requests() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'category', r.category, 'description', r.description,
    'urgency', r.urgency, 'zone', r.zone, 'photos', to_jsonb(r.photo_paths),
    'km', round(private.km(u.latitude, u.longitude, r.latitude, r.longitude)::numeric, 1),
    'created_at', r.created_at at time zone 'utc', 'expires_at', r.expires_at) order by r.created_at desc), '[]'::jsonb)
  from public.requests r join public.users u on u.id = auth.uid()
  where r.status = 'in_attesa' and private.can_take(auth.uid(), r)
$$;

create function public.decline_request(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.request_declines select r.id, auth.uid() from public.requests r
    where r.id = p_id and private.can_take(auth.uid(), r) on conflict do nothing;
end $$;

create function public.accept_request(p_id uuid, p_arrival timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests; u public.users;
begin
  select * into u from public.users where id = auth.uid() and type = 'pro' for update;
  if u.id is null or not private.pro_ready(u) then
    raise exception 'Completa profilo, tariffe e verifica prima di accettare lavori.';
  end if;
  select * into r from public.requests where id = p_id for update;
  if r.id is null or r.status <> 'in_attesa' then raise exception 'Questa richiesta non è più disponibile.'; end if;
  if not private.can_take(u.id, r) then raise exception 'Questa richiesta non è più disponibile.'; end if;
  if p_arrival is null or p_arrival < now() - interval '1 minute'
     or p_arrival > (now() + (case when r.urgency = 'domani' then interval '48 hours' else interval '3 hours 5 minutes' end)) then
    raise exception 'Scegli un orario di arrivo valido.';
  end if;
  if (select count(*) from public.requests where accepted_by = u.id and call_out_fee is not null
      and status in ('accettata','in_viaggio','arrivato','in_corso')) >= 3 then
    raise exception 'Hai già 3 lavori aperti: chiudine uno prima di accettarne altri.';
  end if;
  -- Le tariffe si fissano adesso: se il professionista le cambia dopo, per questo lavoro restano queste.
  update public.requests set status = 'accettata', accepted_by = u.id, accepted_at = now(), arrival_at = p_arrival,
    call_out_fee = u.call_out_fee, hourly_rate = u.hourly_rate, expires_at = null where id = r.id;
  perform private.notify(r.client_id, u.name || ' ha accettato', 'Arrivo previsto alle '
    || to_char(p_arrival at time zone 'Europe/Rome', 'HH24:MI') || '.', private.request_code(r));
end $$;

create function public.pro_update_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.accepted_by is distinct from auth.uid() then raise exception 'Non puoi farlo.'; end if;
  if not ((r.status = 'accettata' and p_status in ('in_viaggio','arrivato')) or (r.status = 'in_viaggio' and p_status = 'arrivato')) then
    raise exception 'Passaggio non valido: aggiorna la pagina.';
  end if;
  update public.requests set status = p_status where id = r.id;
  perform private.notify(r.client_id, case p_status when 'in_viaggio' then 'Il professionista è in viaggio' else 'Il professionista è arrivato' end,
    case p_status when 'in_viaggio' then 'Sta venendo da te.' else 'Il lavoro inizia solo dopo che approvi il preventivo.' end, private.request_code(r));
end $$;

create function public.pro_release(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.accepted_by is distinct from auth.uid() or r.status not in ('accettata','in_viaggio') then
    raise exception 'A questo punto non puoi più rinunciare.';
  end if;
  insert into public.request_declines values (r.id, r.accepted_by) on conflict do nothing;
  update public.requests set status = 'in_attesa', accepted_by = null, accepted_at = null, arrival_at = null,
    call_out_fee = null, hourly_rate = null,
    expires_at = now() + case when r.urgency = 'domani' then interval '12 hours' else interval '20 minutes' end
  where id = r.id returning * into r;
  perform private.notify(r.client_id, 'Il professionista ha rinunciato', 'Stiamo già avvisando gli altri vicino a te.', private.request_code(r));
  perform private.notify_pros(r);
end $$;

create function public.send_quote(p_id uuid, p_amount numeric, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.accepted_by is distinct from auth.uid() or r.status not in ('arrivato','in_corso') then
    raise exception 'Puoi mandare il preventivo quando sei arrivato.';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 50000 then raise exception 'Scrivi un importo valido.'; end if;
  if length(btrim(coalesce(p_note,''))) < 5 then raise exception 'Scrivi cosa comprende il preventivo.'; end if;
  update public.quotes set status = 'sostituito', answered_at = now() where request_id = r.id and status = 'in_attesa';
  insert into public.quotes (request_id, pro_id, amount, note) values (r.id, r.accepted_by, round(p_amount, 2), left(btrim(p_note), 600));
  perform private.notify(r.client_id, 'Preventivo: ' || replace(round(p_amount,2)::text, '.', ',') || ' euro',
    'Leggilo e decidi se approvarlo.', private.request_code(r));
end $$;

create function public.answer_quote(p_quote uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.quotes; r public.requests;
begin
  select * into q from public.quotes where id = p_quote;
  if q.id is null then raise exception 'Preventivo non trovato.'; end if;
  r := private.lock_request(q.request_id);
  if r.client_id is distinct from auth.uid() then raise exception 'Solo il cliente può rispondere al preventivo.'; end if;
  if r.status not in ('arrivato','in_corso') then raise exception 'Questo lavoro è già chiuso.'; end if;
  update public.quotes set status = case when p_approve then 'approvato' else 'rifiutato' end, answered_at = now()
    where id = q.id and status = 'in_attesa';
  if not found then raise exception 'Questo preventivo non è più valido: aggiorna la pagina.'; end if;
  if p_approve then
    update public.quotes set status = 'sostituito' where request_id = r.id and status = 'approvato' and id <> q.id;
    update public.requests set status = 'in_corso' where id = r.id;
  end if;
  perform private.notify(r.accepted_by, case when p_approve then 'Preventivo approvato' else 'Preventivo rifiutato' end,
    case when p_approve then 'Puoi iniziare il lavoro.' else 'Puoi mandarne un altro o chiudere.' end, private.request_code(r));
end $$;

create function public.finish_job(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id); tot numeric;
begin
  if r.accepted_by is distinct from auth.uid() then raise exception 'Non puoi farlo.'; end if;
  if r.call_out_fee is not null and r.status not in ('arrivato','in_corso') then raise exception 'Non puoi ancora chiudere questo lavoro.'; end if;
  if r.call_out_fee is null and r.status not in ('accettata','arrivato','in_corso') then raise exception 'Questo lavoro è già chiuso.'; end if;
  if exists (select 1 from public.quotes where request_id = r.id and status = 'in_attesa') then
    raise exception 'C''è un preventivo ancora senza risposta.';
  end if;
  -- Mai più di quanto approvato. Senza preventivo approvato si paga solo l'uscita dichiarata.
  select amount into tot from public.quotes where request_id = r.id and status = 'approvato';
  update public.requests set status = 'finito', finished_at = now(), final_amount = coalesce(tot, r.call_out_fee) where id = r.id;
  perform private.notify(r.client_id, 'Lavoro finito', 'Conferma che è tutto a posto.', private.request_code(r));
end $$;

create function public.confirm_job(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.client_id is distinct from auth.uid() or r.status <> 'finito' then raise exception 'Non c''è niente da confermare.'; end if;
  update public.requests set status = 'completata', completed_at = now() where id = r.id;
  perform private.notify(r.accepted_by, 'Lavoro confermato', 'Il cliente ha confermato che è tutto a posto.', private.request_code(r));
end $$;

create function public.leave_review(p_id uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.client_id is distinct from auth.uid() or r.status <> 'completata' or r.accepted_by is null then
    raise exception 'Puoi lasciare una recensione solo dopo un lavoro concluso.';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Scegli da 1 a 5 stelle.'; end if;
  insert into public.reviews (request_id, pro_id, client_id, rating, comment)
  values (r.id, r.accepted_by, r.client_id, p_rating, left(nullif(btrim(p_comment),''), 500)) on conflict do nothing;
  if not found then raise exception 'Hai già lasciato una recensione per questo lavoro.'; end if;
  perform private.notify(r.accepted_by, 'Nuova recensione', p_rating || ' stelle su 5.', private.request_code(r));
end $$;

create function public.cancel_request(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.client_id is distinct from auth.uid() then raise exception 'Non puoi farlo.'; end if;
  if r.status not in ('in_attesa','scaduta','accettata','in_viaggio') then
    raise exception 'Il professionista è già arrivato: rifiuta il preventivo oppure segnala un problema.';
  end if;
  update public.requests set status = 'annullata', closed_by = 'cliente', closed_reason = left(nullif(btrim(p_reason),''), 300),
    completed_at = now(), expires_at = null where id = r.id;
  if r.accepted_by is not null then
    perform private.notify(r.accepted_by, 'Richiesta annullata', 'Il cliente ha annullato. Non partire.', private.request_code(r));
  end if;
end $$;

create function public.retry_request(p_id uuid, p_urgency text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id);
begin
  if r.client_id is distinct from auth.uid() or r.status <> 'scaduta' then raise exception 'Questa richiesta non si può ripetere.'; end if;
  if p_urgency not in ('immediato','domani') then raise exception 'Scegli quando ti serve.'; end if;
  update public.requests set status = 'in_attesa', urgency = p_urgency,
    expires_at = now() + case when p_urgency = 'domani' then interval '12 hours' else interval '20 minutes' end
  where id = r.id returning * into r;
  perform private.notify_pros(r);
end $$;

create function public.report_problem(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id); ad uuid;
begin
  if r.status not in ('accettata','in_viaggio','arrivato','in_corso','finito') then raise exception 'Questo lavoro è già chiuso.'; end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Scrivi cosa è successo.'; end if;
  update public.requests set status = 'contestata', closed_reason = left(btrim(p_reason), 600),
    closed_by = case when auth.uid() = r.client_id then 'cliente' else 'professionista' end where id = r.id;
  for ad in select user_id from public.admins loop
    perform private.notify(ad, 'Problema segnalato', left(btrim(p_reason), 120), 'controllo');
  end loop;
end $$;

-- ---------------------------------------------------------------- chat
create function public.get_messages(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'content', m.content, 'mine', coalesce(m.sender_id = auth.uid(), false),
    'created_at', m.created_at at time zone 'utc') order by m.created_at), '[]'::jsonb)
  from public.messages m join public.requests r on r.id = m.request_id
  where r.id = p_id and m.pro_id = r.accepted_by and auth.uid() in (r.client_id, r.accepted_by)
$$;

create function public.send_message(p_id uuid, p_content text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests := private.lock_request(p_id); n text;
begin
  if r.accepted_by is null or r.status in ('completata','annullata','scaduta') then raise exception 'Questa chat è chiusa.'; end if;
  if btrim(coalesce(p_content,'')) = '' then raise exception 'Il messaggio è vuoto.'; end if;
  select name into n from public.users where id = auth.uid();
  insert into public.messages (request_id, sender_id, pro_id, sender_name, content) values (r.id, auth.uid(), r.accepted_by, n, left(btrim(p_content), 1000));
  perform private.notify(case when auth.uid() = r.client_id then r.accepted_by else r.client_id end,
    'Messaggio da ' || n, left(btrim(p_content), 120), 'chat-' || r.id);
end $$;

-- ---------------------------------------------------------------- pagina di controllo
create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Pagina riservata.'; end if;
  return jsonb_build_object(
    'pros', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email, 'phone', u.phone,
        'category', u.category, 'base_address', u.base_address, 'vat_number', u.vat_number, 'doc', u.verification_doc_path,
        'status', u.verification_status, 'note', u.verification_note, 'ready', private.pro_ready(u),
        'call_out_fee', u.call_out_fee, 'hourly_rate', u.hourly_rate, 'card', private.pro_card(u.id))
        order by (u.verification_status = 'in_attesa') desc, u.created_at desc) from public.users u where u.type = 'pro'), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(private.request_json(r) order by (r.status = 'contestata') desc, r.created_at desc)
        from (select * from public.requests order by (status = 'contestata') desc, created_at desc limit 100) r), '[]'::jsonb));
end $$;

create function public.admin_verify(p_user uuid, p_ok boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Pagina riservata.'; end if;
  if not p_ok and length(btrim(coalesce(p_note,''))) < 3 then raise exception 'Scrivi il motivo del rifiuto.'; end if;
  if p_ok and not exists (select 1 from public.users where id = p_user and vat_number is not null and verification_doc_path is not null) then
    raise exception 'Mancano partita IVA o documento.';
  end if;
  update public.users set verification_status = case when p_ok then 'verificato' else 'rifiutato' end,
    verification_note = nullif(btrim(p_note),'') where id = p_user and type = 'pro';
  perform private.notify(p_user, case when p_ok then 'Profilo verificato' else 'Documenti da rivedere' end,
    case when p_ok then 'Ora puoi ricevere lavori.' else p_note end, 'verifica');
end $$;

create function public.admin_close_dispute(p_id uuid, p_outcome text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.requests;
begin
  if not private.is_admin() then raise exception 'Pagina riservata.'; end if;
  if p_outcome not in ('completata','annullata') then raise exception 'Esito non valido.'; end if;
  update public.requests set status = p_outcome, completed_at = now() where id = p_id and status = 'contestata' returning * into r;
  if r.id is null then raise exception 'Segnalazione non trovata.'; end if;
  perform private.notify(r.client_id, 'Segnalazione chiusa', 'LEST ha chiuso la segnalazione.', private.request_code(r));
  perform private.notify(r.accepted_by, 'Segnalazione chiusa', 'LEST ha chiuso la segnalazione.', private.request_code(r));
end $$;

-- ---------------------------------------------------------------- ogni minuto: scadenze e conferme automatiche
create function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare r public.requests;
begin
  for r in update public.requests set status = 'scaduta' where status = 'in_attesa' and (expires_at is null or expires_at <= now()) returning * loop
    perform private.notify(r.client_id, 'Nessuno ha ancora accettato', 'Apri LEST per riprovare o spostare a domani.', private.request_code(r));
  end loop;
  update public.requests set status = 'completata', completed_at = now(), closed_by = 'automatico'
    where status = 'finito' and finished_at < now() - interval '72 hours';
end $$;
select cron.schedule('lest-ogni-minuto', '* * * * *', 'select private.tick()');

-- ---------------------------------------------------------------- chi può chiamare cosa
revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.can_see_photo(text), private.is_admin() to authenticated;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.proname in ('known_categories','my_profile','create_profile','save_client_profile',
      'save_pro_profile','set_availability','submit_verification','save_push','delete_my_account','home_categories','coverage',
      'create_request','my_requests','open_requests','decline_request','accept_request','pro_update_status','pro_release','send_quote',
      'answer_quote','finish_job','confirm_job','leave_review','cancel_request','retry_request','report_problem','get_messages',
      'send_message','admin_overview','admin_verify','admin_close_dispute') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant execute on function public.known_categories() to anon;

-- ---------------------------------------------------------------- foto e documenti
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'] where id = 'verification-docs';

create policy "Foto: carico nella mia cartella" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Foto: le vede chi segue la richiesta" on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.can_see_photo(name)));
create policy "Documenti: li vede chi controlla" on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs' and private.is_admin());
create policy "File: cancello i miei" on storage.objects for delete to authenticated
  using (bucket_id in ('request-photos','verification-docs') and (storage.foldername(name))[1] = (select auth.uid())::text);
