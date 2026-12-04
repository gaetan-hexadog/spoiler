-- Fermeture du service : étend le verrou à public.paired_devices.
--
-- Cette table existe en production mais n'a jamais été créée par une
-- migration de ce dépôt (colonnes constatées : id, user_id, kind, label,
-- created_at, last_seen_at, revoked ; policies owner-only en insert/update).
-- Un client authentifié peut donc y écrire : elle doit suivre la même règle
-- que les autres tables utilisateur (20261204100000_service_closure.sql).
--
-- Le bloc est conditionnel pour rester applicable sur une base construite
-- uniquement à partir des migrations du dépôt, où la table n'existe pas.
do $$
begin
  if to_regclass('public.paired_devices') is null then
    raise notice 'public.paired_devices absente : verrou non posé.';
    return;
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.paired_devices'::regclass
      and tgname = 'paired_devices_service_closure'
  ) then
    create trigger paired_devices_service_closure
      before insert or update on public.paired_devices
      for each row execute function public.enforce_service_closure('user_id');
  end if;
end;
$$;
