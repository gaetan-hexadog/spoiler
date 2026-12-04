import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Fermeture du service : 1er janvier 2027 à 00h00, heure locale de l'appareil.
 *
 * Côté client, ce n'est qu'un affichage (modale bloquante, textes). Le vrai
 * verrou est en base : supabase/migrations/20261204100000_service_closure.sql
 * refuse les écritures à partir du 1er janvier 12:00 UTC (minuit dans le
 * dernier fuseau), donc jamais avant cette modale.
 */
export const CLOSURE_AT = new Date(2027, 0, 1, 0, 0, 0).getTime();

/** Compte propriétaire, exempté de la fermeture (voir README). */
export const OWNER_USER_ID = process.env.EXPO_PUBLIC_OWNER_USER_ID ?? '';

export function isOwnerUser(userId: string | undefined): boolean {
  return OWNER_USER_ID.length > 0 && userId === OWNER_USER_ID;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Vrai dès que la date de fermeture est passée ; se met à jour tout seul. */
export function useServiceClosed(): boolean {
  const [closed, setClosed] = useState(() => Date.now() >= CLOSURE_AT);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const remaining = CLOSURE_AT - Date.now();
      if (remaining <= 0) {
        setClosed(true);
        return;
      }
      // Plafonné à 24 h : setTimeout déborde au-delà de ~24,8 jours.
      timeout = setTimeout(check, Math.min(remaining, DAY_MS));
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setClosed(Date.now() >= CLOSURE_AT);
    });
    return () => {
      if (timeout) clearTimeout(timeout);
      subscription.remove();
    };
  }, []);

  return closed;
}

/**
 * Rappel avant fermeture : une fois l'annonce fermée, elle revient au bout
 * d'une semaine, puis chaque jour pendant la dernière semaine.
 */
export function closureReminderDue(
  dismissedAt: number | null,
  now: number = Date.now()
): boolean {
  if (dismissedAt == null) return true;
  const interval = CLOSURE_AT - now <= 7 * DAY_MS ? DAY_MS : 7 * DAY_MS;
  return now - dismissedAt >= interval;
}
