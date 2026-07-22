create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron with schema extensions;

create schema if not exists private;

create table if not exists public.word_pool (
  id uuid primary key default gen_random_uuid(),
  word text not null unique,
  length integer generated always as (char_length(word)) stored,
  active boolean not null default true,
  used_at date,
  difficulty integer not null default 1 check (difficulty between 1 and 5),
  created_at timestamptz not null default now(),
  constraint word_pool_uppercase check (word = upper(word)),
  constraint word_pool_five_letters check (char_length(word) = 5)
);

alter table public.word_pool enable row level security;
revoke all on table public.word_pool from anon, authenticated;

create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null unique,
  challenge_number integer not null,
  word_id uuid references public.word_pool(id) on delete restrict,
  solution text not null,
  created_at timestamptz not null default now(),
  constraint daily_challenges_challenge_number_positive check (challenge_number >= 1),
  constraint daily_challenges_solution_uppercase check (solution = upper(solution)),
  constraint daily_challenges_solution_five_letters check (char_length(solution) = 5)
);

alter table public.daily_challenges
  add column if not exists challenge_number integer;

alter table public.daily_challenges
  add column if not exists word_id uuid references public.word_pool(id) on delete restrict;

update public.daily_challenges
set challenge_number = greatest(1, (challenge_date - date '2026-03-14') + 1)
where challenge_number is null;

alter table public.daily_challenges
  alter column challenge_number set not null;

alter table public.daily_challenges
  drop constraint if exists daily_challenges_challenge_number_positive;

alter table public.daily_challenges
  add constraint daily_challenges_challenge_number_positive
  check (challenge_number >= 1);

alter table public.daily_challenges
  alter column id set default gen_random_uuid();

create unique index if not exists daily_challenges_challenge_date_unique_idx
  on public.daily_challenges (challenge_date);

alter table public.daily_challenges enable row level security;
grant select on table public.daily_challenges to authenticated;

drop policy if exists daily_challenges_read_authenticated on public.daily_challenges;
create policy daily_challenges_read_authenticated
on public.daily_challenges
for select
to authenticated
using (challenge_date <= (now() at time zone 'Europe/Madrid')::date);

insert into public.word_pool (word)
values
  ('SALTO'), ('NUBES'), ('FAROL'), ('PLAZA'), ('TRIGO'), ('BRISA'), ('MARCO'), ('VERDE'), ('CANTO'), ('DULCE'),
  ('PLAYA'), ('RUMBO'), ('CLAVE'), ('FUEGO'), ('GRANO'), ('LUNAR'), ('PIANO'), ('SUELO'), ('CAMPO'), ('RUIDO'),
  ('LIBRO'), ('NOCHE'), ('VIAJE'), ('FRESA'), ('PERLA'), ('CALMA'), ('RISAS'), ('TIGRE'), ('HOJAS'), ('CABLE'),
  ('MUNDO'), ('RAYOS'), ('PULSO'), ('ARENA'), ('PUNTO'), ('MAGIA'), ('COLOR'), ('SILLA'), ('PARED'), ('NORTE'),
  ('BAILE'), ('RELOJ'), ('QUESO'), ('GLOBO'), ('SALSA'), ('VUELO'), ('MANGO'), ('FIRME'), ('CIELO'), ('BOLSA'),
  (U&'SUE\00D1O'), (U&'SE\00D1AL'), (U&'SE\00D1OR'), (U&'NI\00D1OS'), (U&'NI\00D1AS'),
  (U&'CA\00D1AS'), (U&'PE\00D1AS'), (U&'BA\00D1OS'), (U&'DA\00D1OS'), (U&'PI\00D1AS'),
  ('ARBOL'), ('AGUAS'), ('ALTAR'), ('AMIGO'), ('ANCHO'), ('ANDAR'), ('ANIMO'), ('ANTES'), ('APODO'), ('APOYO'),
  ('ARCOS'), ('ARMAS'), ('ARROZ'), ('ASTRO'), ('AVION'), ('BAHIA'), ('BANCO'), ('BARCO'), ('BARRA'), ('BASES'),
  ('BELLO'), ('BESOS'), ('BLUSA'), ('BOTON'), ('BRAZO'), ('BURRO'), ('CABRA'), ('CAJAS'), ('CALOR'), ('CARGA'),
  ('CARRO'), ('CARTA'), ('CASAS'), ('CAUSA'), ('CERRO'), ('CHICO'), ('CICLO'), ('CINCO'), ('CLARO'), ('COPAS'),
  ('CORAL'), ('CORTE'), ('COSTA'), ('CRUCE'), ('CURVA'), ('DEDOS'), ('DIETA'), ('DISCO'), ('DOLOR'), ('DONDE'),
  ('DUELO'), ('ENANO'), ('ENERO'), ('ERROR'), ('ESTAR'), ('ETAPA'), ('FERIA'), ('FICHA'), ('FLACO'), ('FLORA'),
  ('FONDO'), ('FORMA'), ('FRASE'), ('FRUTA'), ('GALLO'), ('GANAS'), ('GARZA'), ('GASTO'), ('GENTE'), ('GOLPE'),
  ('GORRA'), ('GRITO'), ('GRUPO'), ('GUAPO'), ('GUIAS'), ('HIELO'), ('HORNO'), ('HUMOR'), ('IDEAL'), ('ISLAS'),
  ('JABON'), ('JARRA'), ('JOVEN'), ('JUEGO'), ('JUSTO'), ('LADOS'), ('LAGOS'), ('LANZA'), ('LARGO'), ('LATIR'),
  ('LEJOS'), ('LENTO'), ('LISTA'), ('LLAVE'), ('LLENO'), ('LUCES'), ('MADRE'), ('MANOS'), ('MARCA'), ('MAREA'),
  ('MESAS'), ('METAL'), ('METER'), ('MIEDO'), ('MIRAR'), ('MITAD'), ('MODOS'), ('MONTE'), ('MORAL'), ('MOTOR'),
  ('MUJER'), ('MURAL'), ('NACER'), ('NADAR'), ('NADIE'), ('NARIZ'), ('NEGRO'), ('NEVAR'), ('NOVIO'), ('NUEVO'),
  ('OASIS'), ('OESTE'), ('OIDOS'), ('OJALA'), ('OJERA'), ('OLIVA'), ('ONDAS'), ('ORDEN'), ('OREJA'), ('OVEJA'),
  ('PADRE'), ('PAGAR'), ('PALAS'), ('PALMA'), ('PANAL'), ('PANES'), ('PAPEL'), ('PARAR'), ('PASEO'), ('PATAS'),
  ('PEDAL'), ('PECHO'), ('PEDIR'), ('PEINE'), ('PELOS'), ('PERRO'), ('PESCA'), ('PISTA'), ('PODER'), ('POETA'),
  ('POLVO'), ('PONER'), ('PORTA'), ('POZOS'), ('PRADO'), ('PRESA'), ('PRIMO'), ('RADIO'), ('RAMAS'), ('RANGO'),
  ('RATON'), ('REDES'), ('REGLA'), ('REINA'), ('REMAR'), ('RENTA'), ('RESTO'), ('RITMO'), ('ROBLE'), ('ROCAS'),
  ('RODEO'), ('ROGAR'), ('ROMPE'), ('ROSAS'), ('RUTAS'), ('SABER'), ('SACAR'), ('SANTO'), ('SECAR'), ('SELVA'),
  ('SERIE'), ('SIETE'), ('SIGNO'), ('SITIO'), ('SOBRA'), ('SOLAR'), ('SONAR'), ('SUBIR'), ('SUAVE'), ('TABLA'),
  ('TACOS'), ('TALLA'), ('TARDE'), ('TECHO'), ('TEMOR'), ('TENIS'), ('TERCO'), ('TINTA'), ('TORRE'), ('TRATO')
on conflict (word) do nothing;

create or replace function private.generate_daily_challenge(p_challenge_date date)
returns uuid
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
declare
  selected_word public.word_pool%rowtype;
  challenge_id uuid;
begin
  if p_challenge_date is null then
    raise exception 'Challenge date is required';
  end if;

  select id
  into challenge_id
  from public.daily_challenges
  where challenge_date = p_challenge_date;

  if challenge_id is not null then
    return challenge_id;
  end if;

  select *
  into selected_word
  from public.word_pool
  where active = true
    and length = 5
    and (used_at is null or used_at < p_challenge_date - 60)
  order by used_at nulls first, md5(p_challenge_date::text || ':' || word)
  limit 1
  for update skip locked;

  if selected_word.id is null then
    select *
    into selected_word
    from public.word_pool
    where active = true
      and length = 5
    order by used_at nulls first, md5(p_challenge_date::text || ':' || word)
    limit 1
    for update skip locked;
  end if;

  if selected_word.id is null then
    raise exception 'No active words available for daily challenge';
  end if;

  insert into public.daily_challenges (challenge_date, challenge_number, word_id, solution)
  values (
    p_challenge_date,
    greatest(1, (p_challenge_date - date '2026-03-14') + 1),
    selected_word.id,
    selected_word.word
  )
  on conflict (challenge_date) do nothing
  returning id into challenge_id;

  if challenge_id is null then
    select id
    into challenge_id
    from public.daily_challenges
    where challenge_date = p_challenge_date;

    return challenge_id;
  end if;

  update public.word_pool
  set used_at = p_challenge_date
  where id = selected_word.id;

  return challenge_id;
end;
$$;

revoke all on function private.generate_daily_challenge(date) from public, anon, authenticated;

create or replace function private.generate_tomorrow_daily_challenge_if_spanish_2359()
returns uuid
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
declare
  madrid_now timestamp;
begin
  madrid_now := now() at time zone 'Europe/Madrid';

  if extract(hour from madrid_now) <> 23 or extract(minute from madrid_now) <> 59 then
    return null;
  end if;

  return private.generate_daily_challenge((madrid_now::date + 1));
end;
$$;

revoke all on function private.generate_tomorrow_daily_challenge_if_spanish_2359() from public, anon, authenticated;

select private.generate_daily_challenge((now() at time zone 'Europe/Madrid')::date);
select private.generate_daily_challenge(((now() at time zone 'Europe/Madrid')::date + 1));

select cron.schedule(
  'generate-daily-challenge-madrid-summer',
  '59 21 * * *',
  $$select private.generate_tomorrow_daily_challenge_if_spanish_2359();$$
);

select cron.schedule(
  'generate-daily-challenge-madrid-winter',
  '59 22 * * *',
  $$select private.generate_tomorrow_daily_challenge_if_spanish_2359();$$
);
