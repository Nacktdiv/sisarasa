import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useAuth } from '@/hooks/use-auth';

export default function TabsLayout() {
  const { user, loading } = useAuth();

  if (!loading && user?.role === 'driver') {
    return <Redirect href="/(driver)" />;
  }

  return <AppTabs />;
}
