import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'Login',
};

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" />
      <Stack.Screen name="index" />
      <Stack.Screen name="Client" />
      <Stack.Screen name="Admin" />
    </Stack>
  );
}