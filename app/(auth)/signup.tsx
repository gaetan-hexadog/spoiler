import { Link } from 'expo-router';
import { View } from 'react-native';
import { Logo } from '@/components/Logo';
import { Muted, Screen } from '@/components/ui';

export default function SignupScreen() {
  return (
    <Screen>
      <View className="flex-1 justify-center p-6">
        <View className="w-full max-w-[420px] self-center gap-3">
          <Logo />
          <Muted>
            Les inscriptions sont fermées. Si tu as déjà un compte, tu peux
            toujours te connecter.
          </Muted>
          <Link
            href="/login"
            className="text-accent text-center mt-1 text-sm font-semibold"
          >
            Se connecter
          </Link>
        </View>
      </View>
    </Screen>
  );
}
