
import { useEffect, useState } from 'react';
import { Stack, router, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { getToken, getUser } from '../services/tokenStorage';

export const unstable_settings = {
  initialRouteName: 'Login',
};

export default function RootLayout() {
  const [loading, setLoading] = useState(true);
  const segments = useSegments();

  useEffect(() => {
    async function checkSession() {
      try {
        const token = await getToken();
        const user = await getUser();

        if (token && user) {
          if (user.role === 'ADMIN') {
            router.replace('/Admin');
          } else if (user.role === 'CLIENT') {
            router.replace('/Client');
          } else {
            router.replace('/Login');
          }
        } else {
          router.replace('/Login');
        }
      } catch (error) {
        console.error('Session error:', error);
        router.replace('/Login');
      } finally {
        setLoading(false);
      }
    }

    checkSession();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" />
      <Stack.Screen name="index" />
      <Stack.Screen name="Client" />
      <Stack.Screen name="Admin" />
    </Stack>
  );
}
