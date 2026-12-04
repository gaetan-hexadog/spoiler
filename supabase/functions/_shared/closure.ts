// Fermeture du service au 1er janvier 2027 — garde commun aux Edge Functions.
//
// Source de vérité : la fonction SQL public.service_open_for() (migration
// 20261204100000_service_closure.sql), qui connaît les comptes exemptés.
// Le verrou d'écriture est posé en base par trigger ; ce garde sert à couper
// proprement ce que la base ne voit pas (proxy TMDB, association d'appareil)
// et à répondre 410 plutôt qu'une erreur SQL.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

// Même instant que dans la migration : minuit du 1er janvier dans le dernier
// fuseau (UTC-12), pour ne jamais couper avant la modale de l'app.
const CLOSURE_AT = Date.parse('2027-01-01T12:00:00Z');

export const SERVICE_CLOSED_STATUS = 410;
export const SERVICE_CLOSED_BODY = {
  error: 'PopcornLog a fermé le 1er janvier 2027.',
  code: 'service_closed',
};

// Cache par isolat : évite un aller-retour base à chaque requête proxifiée.
const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { open: boolean; at: number }>();

export async function isServiceOpenFor(
  admin: SupabaseClient,
  userId: string
): Promise<boolean> {
  // Avant la fermeture : ouvert pour tous, sans toucher la base.
  if (Date.now() < CLOSURE_AT) return true;

  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.open;

  const { data, error } = await admin.rpc('service_open_for', {
    p_user: userId,
  });
  if (error) {
    // Migration absente ou base injoignable : on laisse passer plutôt que de
    // couper aussi le compte exempté. Les écritures restent bloquées par le
    // trigger en base, qui est le vrai verrou.
    console.error('service_open_for a échoué :', error.message);
    return true;
  }
  const open = data === true;
  cache.set(userId, { open, at: Date.now() });
  return open;
}
