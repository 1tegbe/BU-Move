-- Migrates shared profile data into standalone student and driver records.
begin;

create table if not exists public.students (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text not null default '',
  hall text not null default 'Nelson Mandela Hall',
  verified boolean not null default true,
  preferred_payment text not null default 'Cash',
  saved_places jsonb not null default
    '[{"id":"sp-hall","label":"My hall","locationId":"mandela-hall","locationName":"Nelson Mandela Hall","subtitle":"Main entrance","icon":"home"},{"id":"sp-library","label":"Library","locationId":"university-library","locationName":"Babcock University Library","subtitle":"Main entrance","icon":"book"}]'::jsonb,
  trusted_contacts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.drivers (
  id text primary key,
  email text,
  auth_user_id uuid references auth.users(id) on delete set null,
  name text not null,
  phone text not null default '',
  rating numeric(2, 1) not null default 5.0,
  total_trips integer not null default 0,
  vehicle_model text not null default 'Keke Shared',
  vehicle_color text not null default '',
  plate_number text not null unique,
  status text not null default 'offline'
    check (status in ('online', 'busy', 'offline')),
  verified boolean not null default false,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);

alter table public.students
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists phone text not null default '';

alter table public.drivers
  add column if not exists email text,
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

-- Preserve identity fields and student preferences before unlinking profiles.
do $$
begin
  if to_regclass('public.profiles') is not null then
    execute 'alter table public.profiles
      add column if not exists email text,
      add column if not exists full_name text,
      add column if not exists phone text not null default ''''';

    execute $migration$
      update public.students s
      set email = coalesce(nullif(s.email, ''), p.email),
          full_name = coalesce(nullif(s.full_name, ''), p.full_name),
          phone = coalesce(nullif(s.phone, ''), nullif(p.phone, ''), '')
      from public.profiles p
      where p.id = s.id
    $migration$;

    execute $migration$
      insert into public.students as existing (id, email, full_name, phone)
      select
        p.id,
        coalesce(nullif(p.email, ''), u.email),
        coalesce(
          nullif(p.full_name, ''),
          nullif(u.raw_user_meta_data ->> 'full_name', ''),
          split_part(coalesce(p.email, u.email, ''), '@', 1)
        ),
        coalesce(nullif(p.phone, ''), u.phone, '')
      from public.profiles p
      join auth.users u on u.id = p.id
      where lower(coalesce(p.email, u.email, ''))
        like '%@student.babcock.edu.ng'
      on conflict (id) do update
      set email = coalesce(nullif(existing.email, ''), excluded.email),
          full_name = coalesce(nullif(existing.full_name, ''), excluded.full_name),
          phone = coalesce(nullif(existing.phone, ''), excluded.phone)
    $migration$;

    if exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'drivers'
        and column_name = 'profile_id'
    ) then
      execute 'update public.drivers set auth_user_id = profile_id where auth_user_id is null and profile_id is not null';
    end if;
  end if;
end
$$;

update public.students s
set email = coalesce(nullif(s.email, ''), u.email),
    full_name = coalesce(
      nullif(s.full_name, ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      split_part(coalesce(u.email, ''), '@', 1)
    ),
    phone = coalesce(nullif(s.phone, ''), u.phone, '')
from auth.users u
where u.id = s.id;

alter table public.students
  alter column email set not null,
  alter column full_name set not null;

-- Replace any legacy foreign keys to profiles before dropping that table.
do $$
declare
  legacy_fk record;
begin
  if to_regclass('public.profiles') is not null then
    for legacy_fk in
      select conname, conrelid::regclass as table_name
      from pg_constraint
      where contype = 'f'
        and confrelid = 'public.profiles'::regclass
        and conrelid in ('public.students'::regclass, 'public.drivers'::regclass)
    loop
      execute format(
        'alter table %s drop constraint %I',
        legacy_fk.table_name,
        legacy_fk.conname
      );
    end loop;
  end if;
end
$$;

alter table public.drivers
  drop column if exists profile_id;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.students'::regclass
      and conname = 'students_id_fkey'
  ) then
    alter table public.students
      add constraint students_id_fkey
      foreign key (id) references auth.users(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.drivers'::regclass
      and conname = 'drivers_auth_user_id_fkey'
  ) then
    alter table public.drivers
      add constraint drivers_auth_user_id_fkey
      foreign key (auth_user_id) references auth.users(id) on delete set null;
  end if;
end
$$;

create unique index if not exists drivers_email_unique
  on public.drivers (lower(email))
  where email is not null;

create unique index if not exists drivers_auth_user_unique
  on public.drivers (auth_user_id)
  where auth_user_id is not null;

-- Driver records are read and written only by the authenticated backend
-- service-role client; the service-role key must never be shipped in the app.
insert into public.drivers (
  id, name, phone, rating, total_trips, vehicle_model, vehicle_color,
  plate_number, status, verified, lat, lng
) values
  ('drv-samuel', 'Samuel Adebayo', '+234 803 412 8891', 4.9, 418, 'Keke Shared', 'Black / gray', 'BU K-024', 'online', true, 6.8938, 3.7188),
  ('drv-chinedu', 'Chinedu Okafor', '+234 806 219 4402', 4.8, 312, 'Keke Private', 'Black / charcoal', 'BU K-019', 'online', true, 6.8947, 3.7181),
  ('drv-funke', 'Funke Adeyemi', '+234 809 731 1105', 5.0, 274, 'Keke Shared', 'Black / silver', 'BU K-031', 'online', true, 6.8931, 3.7197)
on conflict (id) do nothing;

-- Deliberately omit CASCADE: unrelated dependencies must be reviewed manually.
drop table if exists public.profiles;

commit;
