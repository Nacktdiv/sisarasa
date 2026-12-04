import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';

import { FloatingTabBar } from '@/components/floating-tab-bar';
import { useAuth } from '@/hooks/use-auth';

export default function DriverTabsLayout() {
  const { user, loading } = useAuth();

  if (!loading && (!user || user.role !== 'driver')) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Order',
          tabBarIcon: ({ size, color }) => (
            <Ionicons
              name="bicycle-outline"
              size={size}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="active"
        options={{
          title: 'Antar',
          tabBarIcon: ({ size, color }) => (
            <Ionicons
              name="navigate-outline"
              size={size}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ size, color }) => (
            <Ionicons
              name="person-outline"
              size={size}
              color={typeof color === 'string' ? color : undefined}
            />
          ),
        }}
      />
    </Tabs>
  );
}
