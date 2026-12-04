import React, { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  View,
} from 'react-native';
import { Logo } from '@/components/Logo';
import { Button, Input, Muted, Screen } from '@/components/ui';
import { useServiceClosed } from '@/lib/closure';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const closed = useServiceClosed();

  async function signIn() {
    if (!email || !password || loading) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) Alert.alert('Connexion impossible', error.message);
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-center p-6"
      >
        <View className="w-full max-w-[420px] self-center gap-3">
          <Logo />
          <Muted>
            {closed
              ? 'PopcornLog a fermé. Connecte-toi pour exporter tes données ou supprimer ton compte.'
              : 'Les inscriptions sont fermées. Les comptes existants peuvent toujours se connecter.'}
          </Muted>
          <View className="mt-6 gap-4">
            <Input
              placeholder="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Input
              ref={passwordRef}
              placeholder="Mot de passe"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              returnKeyType="go"
              onSubmitEditing={signIn}
            />
            <Button
              title="Se connecter"
              onPress={signIn}
              loading={loading}
              disabled={!email || !password}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
