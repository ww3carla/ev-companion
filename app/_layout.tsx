import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Appearance, Text, View } from 'react-native';
import { AppProvider, useApp } from '../src/state/AppContext';
import { Button, Loading } from '../src/ui/components';
import { colors, styles } from '../src/ui/theme';
// The app is dark only. Without this, native calendars and alerts follow the
// phone's light theme when running in Expo Go.
Appearance.setColorScheme('dark');

function Navigation() {
  const { vehicle, loading, error, retry } = useApp();
  if (loading) return <Loading />;
  if (error)
    return (
      <View
        style={[
          styles.screen,
          { padding: 32, justifyContent: 'center', gap: 20 },
        ]}
      >
        <Text style={styles.error}>{error}</Text>
        <Button title="Retry" onPress={retry} />
      </View>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="profile" />
      <Stack.Protected guard={vehicle !== null}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="battery" />
        <Stack.Screen name="calculator" />
        <Stack.Screen name="planner" />
        <Stack.Screen name="session" />
      </Stack.Protected>
    </Stack>
  );
}
export default function Layout() {
  return (
    <AppProvider>
      <StatusBar style="light" />
      <Navigation />
    </AppProvider>
  );
}
