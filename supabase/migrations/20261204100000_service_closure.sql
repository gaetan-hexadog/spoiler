-- Fermeture du service au 1er janvier 2027 — verrou côté serveur.
--
-- La modale de l'app (components/ClosureNotice.tsx) ne protège que les
-- clients à jour. Ici, la base refuse elle-même toute écriture après la
-- fermeture, quel que soit le chemin : API REST, anciennes versions de l'app,
-- addon Kodi, webhooks de scrobbling (service role), fonctions RPC.
--
-- Après la fermeture, pour un compte non exempté :
--   - lecture  : toujours autorisée (export des données) ;
--   - suppression : toujours autorisée (droit à l'effacement, delete-account) ;
--   - insertion / modification : refusées.
--
-- Instant de fermeture : l'app ferme à minuit HEURE LOCALE de l'appareil. Le
-- serveur coupe à 12:00 UTC le 1er janvier, soit minuit dans le dernier fuseau
-- (UTC-12) : il ne coupe donc jamais avant la modale, où que soit l'appareil.
-- Même constante dans supabase/functions/_shared/closure.ts.

-- Comptes exemptés de la fermeture (le compte propriétaire). Jamais exposée
-- aux clients : aucune policy, lecture uniquement via service_open_for().
create table public.closure_exemptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

alter table public.closure_exemptions enable row level security;
revoke all on table public.closure_exemptions from anon, authenticated;

-- Le service est-il encore ouvert pour cet utilisateur ?
create function public.service_open_for(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select now() < timestamptz '2027-01-01 12:00:00+00'
      or exists (
        select 1 from public.closure_exemptions e where e.user_id = p_user
      );
$$;

-- Réservée au serveur (Edge Functions en service role) : un client ne peut
-- pas sonder quels comptes sont exemptés.
revoke execute on function public.service_open_for(uuid) from public, anon, authenticated;
grant execute on function public.service_open_for(uuid) to service_role;

-- Trigger commun : TG_ARGV[0] = colonne qui porte l'utilisateur de la ligne.
-- On se base sur la LIGNE et non sur auth.uid() pour couvrir aussi les
-- écritures faites en service role pour le compte d'un utilisateur (scrobble).
create function public.enforce_service_closure()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_user uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if not public.service_open_for(row_user) then
    raise exception 'PopcornLog a fermé le 1er janvier 2027 : les données sont en lecture seule.'
      using errcode = 'P0001', hint = 'service_closed';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_service_closure() from public, anon, authenticated;

create trigger profiles_service_closure
  before insert or update on public.profiles
  for each row execute function public.enforce_service_closure('id');

create trigger tracked_shows_service_closure
  before insert or update on public.tracked_shows
  for each row execute function public.enforce_service_closure('user_id');

create trigger watched_episodes_service_closure
  before insert or update on public.watched_episodes
  for each row execute function public.enforce_service_closure('user_id');

create trigger user_movies_service_closure
  before insert or update on public.user_movies
  for each row execute function public.enforce_service_closure('user_id');

create trigger user_lists_service_closure
  before insert or update on public.user_lists
  for each row execute function public.enforce_service_closure('user_id');

create trigger list_items_service_closure
  before insert or update on public.list_items
  for each row execute function public.enforce_service_closure('user_id');

create trigger scrobble_tokens_service_closure
  before insert or update on public.scrobble_tokens
  for each row execute function public.enforce_service_closure('user_id');

-- À faire UNE fois après application, avec l'UUID du compte propriétaire
-- (le même que EXPO_PUBLIC_OWNER_USER_ID) — sans quoi il sera bloqué lui aussi :
--
--   insert into public.closure_exemptions (user_id, note)
--   values ('<uuid du compte propriétaire>', 'propriétaire');
