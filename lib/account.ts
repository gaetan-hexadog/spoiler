import { supabase } from '@/lib/supabase';

/**
 * Supprime définitivement le compte (Edge Function delete-account : la
 * suppression du user d'auth cascade sur toutes ses données) puis déconnecte.
 * Reste disponible après la fermeture du service.
 */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });
  if (error) throw new Error(error.message ?? 'Réessaie plus tard.');
  await supabase.auth.signOut();
}
