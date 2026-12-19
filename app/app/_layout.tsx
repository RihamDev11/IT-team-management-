import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

/**
 * Root navigation layout shared across Web, iOS, and Android.
 */
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#F8FAFC' },
        }}
      />
    </>
  );
}
