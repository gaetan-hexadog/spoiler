import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, useSegments } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { deleteAccount } from '@/lib/account';
import { exportBackup } from '@/lib/backup';
import {
  closureReminderDue,
  isOwnerUser,
  useServiceClosed,
} from '@/lib/closure';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

const DISMISSED_KEY = 'pref:closure_notice_dismissed_at';

/**
 * Annonce de fermeture (voir lib/closure.ts).
 * - Avant la fermeture : rappel que l'on peut fermer, mémorisé pour ne pas
 *   revenir à chaque lancement.
 * - Après : modale bloquante. Connecté, on peut encore exporter ses données,
 *   se déconnecter ou supprimer son compte ; déconnecté, l'écran de connexion
 *   reste accessible.
 * Le compte propriétaire n'est jamais concerné.
 */
export function ClosureNotice() {
  const router = useRouter();
  const segments = useSegments();
  const { session, loading } = useAuth();
  const closed = useServiceClosed();
  // undefined = pas encore lu depuis le stockage (on n'affiche rien d'ici là).
  const [dismissedAt, setDismissedAt] = useState<number | null | undefined>(
    undefined
  );
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const inAuth = segments[0] === '(auth)';
  const isOwner = isOwnerUser(session?.user.id);

  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((raw) => {
        const value = raw == null ? NaN : Number(raw);
        setDismissedAt(Number.isFinite(value) ? value : null);
      })
      .catch(() => setDismissedAt(null));
  }, []);

  const visible =
    !loading &&
    !isOwner &&
    (closed
      ? !(inAuth && !session)
      : dismissedAt !== undefined && closureReminderDue(dismissedAt));

  const dismiss = () => {
    const now = Date.now();
    setDismissedAt(now);
    AsyncStorage.setItem(DISMISSED_KEY, String(now)).catch(() => {});
  };

  const primaryAction = async () => {
    if (loading || busy) return;
    setErrorMessage('');

    if (!session) {
      if (!closed) dismiss();
      router.push('/(auth)/login');
      return;
    }

    if (!closed) {
      dismiss();
      router.push('/settings');
      return;
    }

    setBusy('export');
    try {
      await exportBackup();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Une erreur est survenue.'
      );
    } finally {
      setBusy(null);
    }
  };

  const signOut = async () => {
    if (busy) return;
    setConfirmingDelete(false);
    setErrorMessage('');
    // Hors ligne, signOut échoue sans vider la session : on le dit.
    const { error } = await supabase.auth.signOut();
    if (error) setErrorMessage(`Déconnexion impossible : ${error.message}`);
  };

  const removeAccount = async () => {
    if (busy) return;
    setErrorMessage('');
    setBusy('delete');
    try {
      await deleteAccount();
      setConfirmingDelete(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Suppression impossible.'
      );
    } finally {
      setBusy(null);
    }
  };

  const primaryLabel = loading
    ? 'Chargement…'
    : busy === 'export'
      ? 'Export en cours…'
      : !session
        ? closed
          ? 'Se connecter pour exporter'
          : 'Se connecter'
        : closed
          ? 'Exporter mes données'
          : 'Aller aux réglages';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={closed ? () => {} : dismiss}
    >
      <View
        className="flex-1 items-center justify-center px-5"
        style={{ backgroundColor: 'rgba(0,0,0,0.78)' }}
      >
        <View
          accessibilityViewIsModal
          className="w-full max-w-[440px] rounded-3xl p-6"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
          }}
        >
          <Text className="text-fg text-xl font-extrabold mb-3">
            {closed ? 'PopcornLog a fermé' : 'Fermeture de PopcornLog'}
          </Text>
          <Text className="text-muted text-[15px] leading-6 mb-5">
            {closed
              ? session
                ? 'L’application est fermée. Tu peux encore exporter tes données ici, ou supprimer ton compte.'
                : 'L’application est fermée. Connecte-toi pour exporter tes données ou supprimer ton compte.'
              : 'PopcornLog fermera le 1er janvier 2027 à 00h00 (heure locale). Pense à exporter tes données depuis Paramètres avant cette date pour ne rien perdre.'}
          </Text>

          {errorMessage ? (
            <Text className="text-danger text-sm mb-3">{errorMessage}</Text>
          ) : null}

          <Pressable
            disabled={loading || !!busy}
            onPress={primaryAction}
            className="rounded-xl items-center py-3.5 mb-3"
            style={({ pressed }) => [
              { backgroundColor: colors.accent },
              pressed ? { opacity: 0.75 } : undefined,
              loading || busy ? { opacity: 0.6 } : undefined,
            ]}
          >
            <Text
              className="text-[15px] font-bold"
              style={{ color: colors.accentText }}
            >
              {primaryLabel}
            </Text>
          </Pressable>

          {!closed ? (
            <Pressable
              onPress={dismiss}
              className="rounded-xl items-center py-3"
              style={({ pressed }) => (pressed ? { opacity: 0.7 } : undefined)}
            >
              <Text className="text-fg text-[14px] font-semibold">
                Continuer à utiliser l’app
              </Text>
            </Pressable>
          ) : null}

          {closed && session ? (
            confirmingDelete ? (
              <View className="mt-1">
                <Text className="text-muted text-[13px] leading-5 mb-3">
                  Toutes tes données (séries, films, historique, notes) seront
                  définitivement effacées. Cette action est irréversible.
                </Text>
                <Pressable
                  disabled={!!busy}
                  onPress={removeAccount}
                  className="rounded-xl items-center py-3 mb-1"
                  style={({ pressed }) => [
                    { backgroundColor: colors.danger },
                    pressed || busy ? { opacity: 0.7 } : undefined,
                  ]}
                >
                  <Text className="text-[14px] font-bold text-white">
                    {busy === 'delete' ? 'Suppression…' : 'Tout supprimer'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!!busy}
                  onPress={() => {
                    setErrorMessage('');
                    setConfirmingDelete(false);
                  }}
                  className="rounded-xl items-center py-3"
                  style={({ pressed }) =>
                    pressed ? { opacity: 0.7 } : undefined
                  }
                >
                  <Text className="text-fg text-[14px] font-semibold">
                    Annuler
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <Pressable
                  disabled={!!busy}
                  onPress={signOut}
                  className="rounded-xl items-center py-3"
                  style={({ pressed }) =>
                    pressed ? { opacity: 0.7 } : undefined
                  }
                >
                  <Text className="text-fg text-[14px] font-semibold">
                    Se déconnecter
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!!busy}
                  onPress={() => {
                    setErrorMessage('');
                    setConfirmingDelete(true);
                  }}
                  className="rounded-xl items-center py-3"
                  style={({ pressed }) =>
                    pressed ? { opacity: 0.7 } : undefined
                  }
                >
                  <Text className="text-danger text-[14px] font-semibold">
                    Supprimer mon compte
                  </Text>
                </Pressable>
              </View>
            )
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
