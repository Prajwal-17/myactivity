import { Redirect } from 'expo-router';
import { useAuth } from '@/features/auth/auth-context';

export default function Index() {
  const auth = useAuth();
  return (
    <Redirect
      href={auth.status === 'ready' && auth.user ? '/(tabs)/today' : '/sign-in'}
    />
  );
}
