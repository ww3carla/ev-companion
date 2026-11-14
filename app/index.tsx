import { Redirect } from 'expo-router';
import { useApp } from '../src/state/AppContext';
import { Welcome } from '../src/features/profile/Welcome';
export default function Index() {
  const { data } = useApp();
  return data.vehicle ? <Redirect href="/(tabs)" /> : <Welcome />;
}
