-- Stocke les genres TMDB (ids) sur les séries suivies et les films, pour
-- alimenter la statistique « temps par genre » (offre Pro). Tableau d'entiers,
-- vide par défaut ; rempli au suivi/import et par le script de backfill.
-- RLS inchangée (colonnes ajoutées à des tables déjà protégées owner-only).

alter table public.tracked_shows
  add column if not exists genre_ids int[] not null default '{}';
alter table public.user_movies
  add column if not exists genre_ids int[] not null default '{}';
