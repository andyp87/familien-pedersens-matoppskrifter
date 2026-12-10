-- ============================================================
-- Migrasjon 07: besøkslogg for regi-porteføljen (nineofive.no/regi)
-- Kjøres i Supabase → SQL Editor. Additiv og trygg: rører ingen
-- eksisterende tabeller.
--
-- Lagrer bare hva som ble åpnet og når. Ingen IP-adresse, ingen
-- nettleserinfo, ingen cookies.
-- ============================================================

create table if not exists public.regi_logg (
  id    bigint generated always as identity primary key,
  tid   timestamptz not null default now(),
  film  text not null check (char_length(film) <= 20),
  lenke text not null default '' check (char_length(lenke) <= 24)
);

-- Hvem som får LESE loggen. Tom til eieren er lagt inn nederst.
create table if not exists public.regi_logg_lesere (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.regi_logg enable row level security;
alter table public.regi_logg_lesere enable row level security;

-- Alle kan SKRIVE en linje (siden er åpen), men ingen kan endre eller slette.
create policy "regi_logg insert for alle"
  on public.regi_logg for insert to anon, authenticated with check (true);

-- Bare brukere i regi_logg_lesere kan LESE loggen.
create policy "regi_logg lesbar for lesere"
  on public.regi_logg for select to authenticated
  using (exists (select 1 from public.regi_logg_lesere l where l.user_id = auth.uid()));

-- En bruker kan bare se sin egen rad i leserlista (trengs av regelen over).
create policy "regi_logg_lesere ser seg selv"
  on public.regi_logg_lesere for select to authenticated using (user_id = auth.uid());

-- Eieren: den først opprettede brukeren i prosjektet.
-- Er det feil konto, bytt linjen under med: where email = 'din@epost'
insert into public.regi_logg_lesere (user_id)
  select id from auth.users order by created_at asc limit 1
  on conflict do nothing;
