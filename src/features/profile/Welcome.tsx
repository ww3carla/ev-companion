import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../state/AppContext';
import {
  Button,
  Card,
  ErrorText,
  Screen,
  useAction,
} from '../../ui/components';
import { colors, styles } from '../../ui/theme';
export function Welcome() {
  const { enterDemo } = useApp();
  const action = useAction();
  return (
    <Screen
      title={'Electric driving.\nA little clearer.'}
      subtitle="Your car, your charging, your everyday costs."
    >
      <View style={{ alignItems: 'center', paddingVertical: 40 }}>
        <Ionicons name="car-sport-outline" size={140} color={colors.accent} />
      </View>
      <Card>
        <Text style={styles.heading}>A calmer view of your EV</Text>
        <Text style={styles.muted}>
          Log every charge. Understand your spending. Plan your next top-up.
        </Text>
        <Text style={styles.eyebrow}>LOCAL DATA · NO ACCOUNT</Text>
      </Card>
      <Button title="Set up my car" onPress={() => router.push('/profile')} />
      <Button
        title="Explore demo"
        secondary
        disabled={action.busy}
        onPress={() =>
          void action.run(async () => {
            await enterDemo();
            router.replace('/(tabs)');
          })
        }
      />
      <ErrorText message={action.error} />
      <Text style={styles.muted}>
        Manual tracking, made simple. Your data stays on this device.
      </Text>
    </Screen>
  );
}
