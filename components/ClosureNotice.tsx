import { useRouter, useSegments } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { AppState, Modal, Pressable, Text, View } from 'react-native';
import { exportBackup } from '@/lib/backup';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

const CLOSURE_AT = new Date(2027, 0, 1, 0, 0, 0).getTime();

export function ClosureNotice() {
  const router = useRouter();
  const segments = useSegments();
  const { session, loading } = useAuth();
  const [closed, setClosed] = useState(() => Date.now() >= CLOSURE_AT);
  const [dismissed, setDismissed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const inAuth = segments[0] === '(auth)';
  const ownerUserId = process.env.EXPO_PUBLIC_OWNER_USER_ID ?? '';
  const isOwner = ownerUserId.length > 0 && session?.user.id === ownerUserId;

  useEffect(() => {
    const refreshClosureState = () => setClosed(Date.now() >= CLOSURE_AT);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const scheduleClosureCheck = () => {
      const timeUntilClosure = CLOSURE_AT - Date.now();
      if (timeUntilClosure <= 0) {
        setClosed(true);
        return;
      }
      timeout = setTimeout(
        scheduleClosureCheck,
        Math.min(timeUntilClosure, 24 * 60 * 60 * 1000)
      );
    };
    scheduleClosureCheck();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshClosureState();
    });

    return () => {
      if (timeout) clearTimeout(timeout);
      subscription.remove();
    };
  }, []);

  const visible =
    !loading &&
    !isOwner &&
    (closed ? !(inAuth && !session) : !dismissed);

  const exportData = async () => {
    if (loading || exporting) return;
    setErrorMessage('');

    if (!session) {
      if (!closed) setDismissed(true);
      router.push('/(auth)/login');
      return;
    }

    if (!closed) {
      setDismissed(true);
      router.push('/settings');
      return;
    }

    setExporting(true);
    try {
      await exportBackup();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Une erreur est survenue.'
      );
    } finally {
      setExporting(false);
    }
  };

  const dismiss = () => setDismissed(true);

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
              ? 'L’application est fermée. Tu peux encore exporter tes données ici.'
              : 'PopcornLog fermera le 31 décembre 2026 à minuit (heure locale). Pense à exporter tes données depuis Paramètres avant cette date pour ne rien perdre.'}
          </Text>

          {errorMessage ? (
            <Text className="text-danger text-sm mb-3">{errorMessage}</Text>
          ) : null}

          <Pressable
            disabled={loading || exporting}
            onPress={exportData}
            className="rounded-xl items-center py-3.5 mb-3"
            style={({ pressed }) => [
              { backgroundColor: colors.accent },
              pressed ? { opacity: 0.75 } : undefined,
              loading || exporting ? { opacity: 0.6 } : undefined,
            ]}
          >
            <Text
              className="text-[15px] font-bold"
              style={{ color: colors.accentText }}
            >
              {loading
                ? 'Chargement…'
                : exporting
                  ? 'Export en cours…'
                  : closed && !session
                    ? 'Se connecter pour exporter'
                    : closed
                      ? 'Exporter mes données'
                      : 'Aller aux réglages'}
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
        </View>
      </View>
    </Modal>
  );
}
